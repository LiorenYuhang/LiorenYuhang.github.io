import { qqSmtp } from "./qq-smtp.js";

const utf8 = new TextEncoder();
const to64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const from64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

async function key(env) {
  const secret = env.COMMENTS_MAIL_KEY;
  if (!/^[\da-f]{64}$/i.test(secret || "")) throw new Error("config");
  const bytes = Uint8Array.from(secret.match(/../g), pair => parseInt(pair, 16));
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}

// The key lives outside D1, separately for each environment.
async function seal(env, config) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(env),
    utf8.encode(JSON.stringify(config)));
  return to64(iv) + "." + to64(data);
}

async function open(env, value) {
  const [iv, data] = value.split(".");
  const bytes = await crypto.subtle.decrypt({ name: "AES-GCM", iv: from64(iv) }, await key(env), from64(data));
  return JSON.parse(new TextDecoder().decode(bytes));
}

function status(config) {
  return config ? { enabled: true, account: config.account.slice(0, 2) + "***@qq.com" } : { enabled: false };
}

export async function mailSettings({ request, env }, json, error) {
  const db = env.AI_BUDGET_DB;
  const data = request.method === "GET" ? null : await request.json().catch(() => null);
  try {
    if (data?.action === "disable") {
      await db.prepare("DELETE FROM comments_mail WHERE id = 1").run();
      return json(status(null));
    }
    if (data?.action === "enable") {
      const account = typeof data.account === "string" ? data.account.trim().toLowerCase() : "";
      const code = typeof data.code === "string" ? data.code.trim() : "";
      if (!/^[a-z0-9][a-z0-9._-]{0,63}@qq\.com$/.test(account) || !/^[!-~]{8,128}$/.test(code)) {
        return error("请填入个人 QQ 邮箱地址和 SMTP 授权码。");
      }
      const config = { account, code };
      const encrypted = await seal(env, config);
      await qqSmtp(config);
      await db.prepare("INSERT OR REPLACE INTO comments_mail (id, secret) VALUES (1, ?)").bind(encrypted).run();
      return json(status(config));
    }
    if (request.method !== "GET" && data?.action !== "test") return error("无效的邮件操作。");
    const row = await db.prepare("SELECT secret FROM comments_mail WHERE id = 1").first();
    const config = row && await open(env, row.secret);
    if (request.method === "GET") return json(status(config));
    if (!config) return error("请先启用邮件通知。");
    const now = Date.now();
    const sent = await db.prepare("UPDATE comments_mail SET last_test = ? WHERE id = 1 AND last_test <= ?")
      .bind(now, now - 30000).run();
    if (!sent.meta.changes) return error("测试邮件间隔为 30 秒，请稍后再试。", 429);
    await qqSmtp(config, {
      subject: "【个人网站】留言通知测试",
      text: "这是一封测试邮件。新留言和文章评论将发送到这个 QQ 邮箱。"
    });
    return json({ ...status(config), accepted: true });
  } catch (e) {
    if (e.message === "auth") return error("QQ 邮箱未通过验证，请检查 SMTP 服务和授权码。", 422);
    if (e.message === "connect") return error("暂时无法连接 QQ 邮箱，请检查网络后重试。", 502);
    if (e.message === "rejected") return error("QQ 邮箱拒收了测试邮件，请稍后重试。", 502);
    return error("无法读取或保存邮件设置，请检查邮件密钥。", 500);
  }
}

// Use only trusted site paths and published titles, never a visitor-supplied URL.
export async function commentSource(env, thread, origin) {
  if (thread === "guestbook") return { title: "留言板", path: "/guestbook/" };
  const index = await env.ASSETS.fetch(new Request(origin + "/comment-sources.json"));
  if (!index.ok) throw new Error("sources");
  return (await index.json()).find(post => post.slug === thread);
}

export function notification(item, source, origin) {
  const kind = item.thread === "guestbook" ? "留言" : "文章评论";
  const time = new Date(item.created_at).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false });
  return {
    subject: "【个人网站】收到一条新" + kind,
    text: [
      "来源　" + source.title, "访客　" + item.nickname, "时间　" + time + "（北京时间）",
      "", item.body, "", "查看原文　" + origin + source.path + "#comments",
      "管理留言　" + origin + "/admin/",
      ...(origin.startsWith("http://") ? ["", "本地预览链接仅在运行网站的电脑上可用。"] : [])
    ].join("\n")
  };
}

// A delivery failure must never make a visitor resubmit a saved message.
export async function notify(env, item, source, origin) {
  const db = env.AI_BUDGET_DB;
  let state = "failed";
  try {
    const row = await db.prepare("SELECT secret FROM comments_mail WHERE id = 1").first();
    if (row) {
      const config = await open(env, row.secret);
      await qqSmtp(config, notification(item, source, origin));
      state = "sent";
    } else state = null;
  } catch (e) {
    if (e.message === "auth") state = "auth";
  }
  await db.prepare("UPDATE comments SET mail_status = ? WHERE id = ?").bind(state, item.id).run();
}

// Only the authenticated first-reply update supplies this recipient and message.
export async function notifyVisitor(env, item, origin) {
  const db = env.AI_BUDGET_DB;
  let state = "failed";
  try {
    const row = await db.prepare(
      "SELECT published, (SELECT secret FROM comments_mail WHERE id = 1) AS secret " +
      "FROM comments WHERE id = ? AND reply_mail_status = 'pending'"
    ).bind(item.id).first();
    if (!row?.published) state = "skipped";
    else if (!row.secret) state = "disabled";
    else {
      const source = await commentSource(env, item.thread, origin);
      if (!source) throw new Error("sources");
      const kind = item.thread === "guestbook" ? "留言" : "评论";
      const config = await open(env, row.secret);
      await qqSmtp(config, {
        subject: "【刘宇杭个人网站】你的" + kind + "收到了站长回复",
        text: [
          "你好！你在「" + source.title + "」的" + kind + "收到了回复。",
          "", "你的" + kind, item.body, "", "站长回复", item.reply,
          "", "查看原文　" + origin + source.path + "#comments",
          "", "你收到此邮件是因为该" + kind + "填写了这个邮箱。若非本人操作，请忽略。"
        ].join("\n")
      }, item.email);
      state = "sent";
    }
  } catch (e) {
    if (e.message === "auth") state = "auth";
  }
  await db.prepare("UPDATE comments SET reply_mail_status = ? WHERE id = ? AND reply_mail_status = 'pending'")
    .bind(state, item.id).run();
}
