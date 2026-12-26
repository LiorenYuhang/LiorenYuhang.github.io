import { authRequest, isAdmin } from "../lib/comments-auth.js";
import { mailSettings, notify } from "../lib/comment-mail.js";
import { looksLikeSpam, saveComment } from "../lib/comment-guard.js";

const productionOrigin = "https://lyhhub.pages.dev";

function json(data, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

function error(message, status = 400) {
  return json({ error: message }, status);
}

function validThread(value) {
  return typeof value === "string" && value.trim() !== "" && value === value.trim() &&
    value.length <= 180 && !/[\x00-\x1f\x7f]/.test(value);
}

async function list(db, params, admin, siteKey) {
  const thread = params.get("thread");
  const filter = params.get("filter");
  const offset = Number(params.get("offset"));
  if (!Number.isSafeInteger(offset) || offset < 0) return error("分页位置无效。");

  let where, values;
  if (admin && thread === null) {
    if (filter && !["posts", "hidden"].includes(filter)) return error("筛选条件无效。");
    where = filter === "posts" ? "thread <> 'guestbook'" : filter === "hidden" ? "published = 0" : "1";
    values = [];
  } else {
    if (!validThread(thread)) return error("留言页面无效。");
    where = admin ? "thread = ?" : "thread = ? AND published = 1";
    values = [thread];
  }

  const fields = admin ? ", thread, email, published, mail_status AS mailStatus" : "";
  const order = thread ? "pinned DESC, created_at DESC, id DESC" : "created_at DESC, id DESC";
  const count = db.prepare(`SELECT COUNT(*) AS total FROM comments WHERE ${where}`);
  const [summary, page] = await db.batch([
    values.length ? count.bind(...values) : count,
    db.prepare(`SELECT id, nickname, body, created_at AS createdAt, pinned, reply, reply_at AS replyAt${fields}
      FROM comments WHERE ${where} ORDER BY ${order} LIMIT 10 OFFSET ?`).bind(...values, offset)
  ]);
  const items = page.results.map(item => ({
    ...item, pinned: Boolean(item.pinned), ...(admin ? { published: Boolean(item.published) } : {})
  }));
  return json({ items, total: summary.results[0].total, ...(admin ? {} : { siteKey }) });
}

async function add(context, data, origin) {
  const { env } = context;
  const { thread, nickname = "", email = "", body, website = "" } = data;
  if (website !== "") return error("提交失败。");
  if (typeof nickname !== "string" || nickname.length > 20 || /[\r\n]/.test(nickname)) {
    return error("昵称最多 20 个字。");
  }
  if (typeof email !== "string" || email.length > 254 ||
      (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))) {
    return error("请检查邮箱格式。");
  }
  if (typeof body !== "string" || !body.trim() || body.length > 500) {
    return error("请填写 1 至 500 个字的内容。");
  }
  if (looksLikeSpam(nickname, body)) return error("请检查留言内容，避免广告或过多链接。");

  // Only published Hexo pages may supply titles or links for notifications.
  let source = { title: "留言板", path: "/guestbook/" };
  if (thread !== "guestbook") {
    const index = await env.ASSETS.fetch(new Request(origin + "/comment-sources.json"));
    if (!index.ok) return error("无法读取文章列表。", 503);
    source = (await index.json()).find(post => post.slug === thread);
    if (!source) return error("留言页面无效。");
  }
  const saved = await saveComment(context, data, origin === productionOrigin);
  if (saved.error) return error(saved.error, saved.status);
  const { item } = saved;
  if (!item) return error("请勿重复或频繁提交，请稍后再试。", 429);
  if (item.mail_status) context.waitUntil(notify(env, item, source, origin));
  return json({ published: true }, 201);
}

async function moderate(db, method, data) {
  const { id, thread, reply, pinned, published } = data;
  if (!Number.isSafeInteger(id) || id < 1) return error("留言编号无效。");
  let query;
  if (method === "DELETE") {
    query = db.prepare("DELETE FROM comments WHERE thread = ? AND id = ?").bind(thread, id);
  } else if (typeof reply === "string") {
    if (reply.length > 500) return error("回复最多 500 个字。");
    const text = reply.trim() || null;
    query = db.prepare("UPDATE comments SET reply = ?, reply_at = ? WHERE thread = ? AND id = ?")
      .bind(text, text ? Date.now() : null, thread, id);
  } else if (typeof pinned === "boolean") {
    query = db.prepare("UPDATE comments SET pinned = ? WHERE thread = ? AND id = ?")
      .bind(Number(pinned), thread, id);
  } else if (typeof published === "boolean") {
    query = db.prepare("UPDATE comments SET published = ? WHERE thread = ? AND id = ?")
      .bind(Number(published), thread, id);
  } else {
    return error("管理操作无效。");
  }
  const result = await query.run();
  return result.meta.changes ? json({ ok: true }) : error("留言不存在。", 404);
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const db = env.AI_BUDGET_DB;
  const production = url.origin === productionOrigin;
  const local = env.COMMENTS_PREVIEW === "1" && ["127.0.0.1", "localhost"].includes(url.hostname);
  if (!db || (!production && !local)) {
    return error("留言功能暂未开放。", 503);
  }
  const { method, headers } = request;
  const view = url.searchParams.get("view") || "public";
  if (headers.has("X-Comments-Admin")) return error("请使用站长登录。", 401);
  if (headers.has("Sec-Fetch-Site") && headers.get("Sec-Fetch-Site") !== "same-origin") {
    return error("请在本站操作。", 403);
  }

  try {
    if (!["GET", "POST", "PATCH", "DELETE"].includes(method)) return error("不支持此操作。", 405);
    if (method !== "GET") {
      if (headers.get("Origin") !== url.origin) return error("请在本站操作。", 403);
      if (headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
        return error("请求格式无效。", 415);
      }
      if (Number(headers.get("Content-Length")) > 8192) return error("提交内容过长。", 413);
    }
    // Setup is local only, even if a setup key is accidentally configured in production.
    if (view === "session") return authRequest({ request, env: production ? { AI_BUDGET_DB: db } : env });
    const admin = view === "admin";
    if (admin || view === "mail" || method === "PATCH" || method === "DELETE") {
      if (!await isAdmin(db, request)) return error("请先登录站长账号。", 401);
    }
    if (view === "mail" && ["GET", "POST"].includes(method)) return mailSettings(context, json, error);
    if (method === "GET" && (admin || view === "public")) {
      const siteKey = production ? env.COMMENTS_TURNSTILE_SITEKEY?.trim() || "" : "";
      return await list(db, url.searchParams, admin, siteKey);
    }
    if (!(method === "POST" && view === "public") && !(admin && ["PATCH", "DELETE"].includes(method))) {
      return error("不支持此操作。", 405);
    }
    const data = await request.json().catch(() => null);
    if (!validThread(data?.thread)) return error("留言页面无效。");
    return method === "POST" ? await add(context, data, url.origin) : await moderate(db, method, data);
  } catch {
    return error("留言服务暂时不可用，请稍后重试。", 500);
  }
}
