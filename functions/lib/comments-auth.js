const encoder = new TextEncoder();
const iterations = 100000;

function json(data, status = 200, cookie) {
  const headers = { "Cache-Control": "no-store" };
  if (cookie) headers["Set-Cookie"] = cookie;
  return Response.json(data, { status, headers });
}

function error(message, status = 400) {
  return json({ error: message }, status);
}

function hex(bytes) {
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
}

async function digest(value) {
  return hex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}

// All comparisons use fixed-size hashes and workerd's native constant-time comparison.
function equalHash(a, b) {
  return crypto.subtle.timingSafeEqual(encoder.encode(a), encoder.encode(b));
}

async function passwordHash(password, salt, rounds) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({
    name: "PBKDF2", salt: encoder.encode(salt), hash: "SHA-256", iterations: rounds
  }, key, 256));
}

function cookie(request, token, maxAge) {
  let value = "comments_session=" + token + "; Path=/api/; HttpOnly; SameSite=Strict";
  if (request.url.startsWith("https:")) value += "; Secure";
  if (maxAge !== undefined) value += "; Max-Age=" + maxAge;
  return value;
}

async function sessionHash(request) {
  const cookies = request.headers.get("Cookie") || "";
  const match = cookies.match(/(?:^|;\s*)comments_session=([a-f0-9]{64})(?:;|$)/);
  return match ? digest(match[1]) : null;
}

export async function isAdmin(db, request) {
  const hash = await sessionHash(request);
  if (!hash) return false;
  const row = await db.prepare("SELECT session_hash FROM comments_admin WHERE id = 1 AND session_expires_at > ?")
    .bind(Date.now()).first();
  return !!row?.session_hash && equalHash(hash, row.session_hash);
}

async function configured(db) {
  return !!await db.prepare("SELECT id FROM comments_admin WHERE id = 1").first();
}

async function signIn(db, request, setupKey, data) {
  const { action, password, remember } = data;
  const username = typeof data.username === "string" ? data.username.trim() : "";
  if (username.length < 3 || username.length > 40 || /[\x00-\x1f\x7f]/.test(username)) {
    return error("账号长度需为 3 至 40 个字符。");
  }
  if (typeof password !== "string" || !password.trim() || password.length < 8 || password.length > 128) {
    return error("密码长度需为 8 至 128 个字符。");
  }

  const now = Date.now();
  const ttl = remember === true ? 30 * 86400 : 12 * 3600;
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const hash = await digest(token);
  const expires = now + ttl * 1000;
  if (action === "setup") {
    if (typeof setupKey !== "string" || !setupKey.trim() || typeof data.setupKey !== "string" ||
        !equalHash(await digest(setupKey), await digest(data.setupKey))) {
      return error("首次设置密钥无效。", 403);
    }
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    const passwordDigest = await passwordHash(password, salt, iterations);
    const result = await db.prepare(
      "INSERT INTO comments_admin (id, username, salt, iterations, password_hash, session_hash, session_expires_at) " +
      "VALUES (1, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING"
    ).bind(username, salt, iterations, passwordDigest, hash, expires).run();
    if (!result.meta.changes) return error("站长账号已设置，请直接登录。", 409);
  } else {
    // Reserve an attempt before deriving the key so concurrent failures share the same limit.
    const row = await db.prepare(
      "UPDATE comments_admin SET attempts = CASE WHEN window_until <= ? THEN 1 ELSE attempts + 1 END, " +
      "window_until = CASE WHEN window_until <= ? THEN ? ELSE window_until END " +
      "WHERE id = 1 AND (window_until <= ? OR attempts < 5) RETURNING username, salt, iterations, password_hash"
    ).bind(now, now, now + 60000, now).first();
    if (!row) return await configured(db)
      ? error("登录尝试过于频繁，请一分钟后再试。", 429)
      : error("请先设置站长账号。", 409);
    const candidate = await passwordHash(password, row.salt, row.iterations);
    const nameMatches = equalHash(await digest(username), await digest(row.username));
    if (!equalHash(candidate, row.password_hash) || !nameMatches) return error("账号或密码不正确。", 401);
    await db.prepare(
      "UPDATE comments_admin SET session_hash = ?, session_expires_at = ?, attempts = 0, window_until = 0 WHERE id = 1"
    ).bind(hash, expires).run();
  }
  return json({ configured: true, authenticated: true }, 200, cookie(request, token, remember === true ? ttl : undefined));
}

export async function authRequest({ request, env }) {
  const db = env.AI_BUDGET_DB;
  try {
    if (request.method === "GET") {
      return json({ configured: await configured(db), authenticated: await isAdmin(db, request) });
    }
    if (request.method !== "POST") return error("不支持此操作。", 405);
    const data = await request.json().catch(() => null);
    if (data?.action === "logout") {
      const hash = await sessionHash(request);
      if (hash) {
        await db.prepare("UPDATE comments_admin SET session_hash = NULL, session_expires_at = 0 WHERE session_hash = ?")
          .bind(hash).run();
      }
      return json({ configured: await configured(db), authenticated: false }, 200, cookie(request, "", 0));
    }
    if (data?.action !== "setup" && data?.action !== "login") return error("登录操作无效。");
    return await signIn(db, request, env.COMMENTS_SETUP_KEY, data);
  } catch {
    return error("登录服务暂时不可用，请稍后重试。", 500);
  }
}
