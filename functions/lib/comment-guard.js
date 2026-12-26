const minute = 60_000;
const hour = 60 * minute;
const encoder = new TextEncoder();

function normalize(value) {
  return value.normalize("NFKC").toLowerCase().replace(/[\s\u200b-\u200f\ufeff]/g, "");
}

export function looksLikeSpam(nickname, body) {
  const text = normalize(nickname + "\n" + body);
  return !normalize(body) || /在线博彩|博彩平台|真人赌场|棋牌返利|代开发票|刷单返现|贷款秒批|稳赚不赔|加微(?:信)?领红包|买粉刷量/.test(text) ||
    (text.match(/https?:\/\//g) || []).length > 3;
}

async function verify(request, env, token, ip) {
  const secret = env.COMMENTS_TURNSTILE_SECRET;
  if (!secret?.trim() || !env.COMMENTS_TURNSTILE_SITEKEY?.trim() || !env.COMMENTS_RATE_KEY?.trim() || !ip) {
    return { status: 503, error: "留言暂时无法提交，请稍后再试。" };
  }
  if (typeof token !== "string" || !token.trim() || token.length > 2048) {
    return { status: 403, error: "请先完成人机验证。" };
  }
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(10000),
      // Workers accepts "manual" or "follow". Never forward the secret to a redirect.
      redirect: "manual"
    });
    if (!response.ok) throw new Error("Siteverify unavailable");
    const result = await response.json();
    if (result.success !== true || result.hostname !== new URL(request.url).hostname || result.action !== "comment") {
      return { status: 403, error: "人机验证未通过或已过期，请重新验证。" };
    }
  } catch {
    return { status: 503, error: "人机验证服务暂时不可用，请稍后重试。" };
  }
}

// Keep the rolling windows valid across the hour boundary without retaining a stable IP identifier.
async function receipts(secret, now, ip, data) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sign = async text => {
    const digest = await crypto.subtle.sign("HMAC", key, encoder.encode(text));
    return btoa(String.fromCharCode(...new Uint8Array(digest)));
  };
  const bucket = Math.floor(now / hour);
  return Promise.all([
    sign("ip:" + bucket + ":" + ip),
    sign("ip:" + (bucket - 1) + ":" + ip),
    sign("body:" + data.thread + "\0" + normalize(data.body)),
    sign("token:" + data.turnstileToken)
  ]);
}

const insert = "INSERT INTO comments (thread, nickname, email, body, created_at, published, mail_status) " +
  "SELECT ?, ?, ?, ?, ?, 1, CASE WHEN EXISTS(SELECT 1 FROM comments_mail) THEN 'pending' END ";
const returning = " RETURNING id, thread, nickname, body, created_at, mail_status";

export async function saveComment({ request, env }, data, production) {
  const db = env.AI_BUDGET_DB;
  const ip = request.headers.get("CF-Connecting-IP");
  if (production) {
    const failure = await verify(request, env, data.turnstileToken, ip);
    if (failure) return failure;
  }
  const now = Date.now();
  const values = [data.thread, data.nickname?.trim() || "访客", data.email?.trim() || "", data.body.trim(), now];
  if (!production) {
    const item = await db.prepare(insert + "WHERE (SELECT COUNT(*) FROM comments WHERE created_at > ?) < 5" + returning)
      .bind(...values, now - minute).first();
    return { item };
  }

  const id = crypto.randomUUID();
  const [visitor, previous, fingerprint, challenge] = await receipts(env.COMMENTS_RATE_KEY, now, ip, data);
  // D1 runs a batch in a single transaction. Only this request's newly admitted
  // receipt can authorize its insert, even if multiple valid submissions race.
  const [, , saved] = await db.batch([
    db.prepare("DELETE FROM comment_limits WHERE created_at <= ?").bind(now - hour),
    db.prepare(
      "INSERT INTO comment_limits (request_id, created_at, visitor, fingerprint, challenge) " +
      "SELECT ?, ?, ?, ?, ? WHERE " +
      "(SELECT COUNT(*) FROM comment_limits WHERE created_at > ?) < 15 " +
      "AND (SELECT COUNT(*) FROM comment_limits WHERE visitor IN (?, ?) AND created_at > ?) < 3 " +
      "AND (SELECT COUNT(*) FROM comment_limits WHERE visitor IN (?, ?)) < 10 " +
      "AND NOT EXISTS (SELECT 1 FROM comment_limits WHERE visitor IN (?, ?) AND fingerprint = ? AND created_at > ?) " +
      "ON CONFLICT(challenge) DO NOTHING"
    ).bind(id, now, visitor, fingerprint, challenge, now - minute, visitor, previous, now - minute,
      visitor, previous, visitor, previous, fingerprint, now - 5 * minute),
    db.prepare(insert + "WHERE EXISTS (SELECT 1 FROM comment_limits WHERE request_id = ?)" + returning)
      .bind(...values, id)
  ]);
  return { item: saved.results[0] };
}
