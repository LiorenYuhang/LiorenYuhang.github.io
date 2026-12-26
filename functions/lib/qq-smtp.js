import { connect } from "cloudflare:sockets";

const utf8 = new TextEncoder();
const base64 = text => btoa(String.fromCharCode(...utf8.encode(text)));

// Keep each encoded word intact, including when a Chinese title needs several lines.
function subjectHeader(subject) {
  const words = [];
  let word = "";
  for (const char of subject) {
    if (utf8.encode(word + char).length > 42) {
      words.push(word);
      word = "";
    }
    word += char;
  }
  words.push(word);
  return words.map(value => "=?UTF-8?B?" + base64(value) + "?=").join("\r\n ");
}

function mailData(account, { subject, text }) {
  if (typeof subject !== "string" || !subject || /[\r\n]/.test(subject) ||
      typeof text !== "string" || !text || text.length > 12000) {
    throw new Error("rejected");
  }
  const body = base64(text.replace(/\r\n?|\n/g, "\r\n")).match(/.{1,76}/g);
  return [
    "From: <" + account + ">",
    "To: <" + account + ">",
    "Subject: " + subjectHeader(subject),
    "Date: " + new Date().toUTCString().replace("GMT", "+0000"),
    "Message-ID: <" + crypto.randomUUID() + "@qq.com>",
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "", ...body, "."
  ].join("\r\n");
}

class SmtpError extends Error {}

async function exchange(socket, account, code, mail) {
  await socket.opened;
  const reader = socket.readable.getReader();
  const writer = socket.writable.getWriter();
  const decoder = new TextDecoder();
  let buffer = "";

  async function command(line, expected, failure = "connect") {
    if (line !== null) await writer.write(utf8.encode(line + "\r\n"));
    // Replies may span multiple packets, or multiple lines in one packet.
    for (let i = 0; i < 64; i++) {
      while (!buffer.includes("\r\n")) {
        const { value, done } = await reader.read();
        if (done) throw new SmtpError("connect");
        buffer += decoder.decode(value, { stream: true });
        if (buffer.length > 16384) throw new SmtpError("connect");
      }
      const end = buffer.indexOf("\r\n");
      const status = /^(\d{3})([- ]|$)/.exec(buffer.slice(0, end));
      buffer = buffer.slice(end + 2);
      if (!status) throw new SmtpError("connect");
      if (Number(status[1]) !== expected) throw new SmtpError(failure);
      if (status[2] !== "-") return;
    }
    throw new SmtpError("connect");
  }

  try {
    await command(null, 220);
    await command("EHLO localhost", 250);
    await command("AUTH LOGIN", 334, "auth");
    await command(btoa(account), 334, "auth");
    await command(btoa(code), 235, "auth");
    if (mail) {
      await command("MAIL FROM:<" + account + ">", 250, "rejected");
      await command("RCPT TO:<" + account + ">", 250, "rejected");
      await command("DATA", 354, "rejected");
      await command(mail, 250, "rejected");
    }
    // QQ has already accepted the credentials or message at this point.
    await writer.write(utf8.encode("QUIT\r\n")).catch(() => {});
  } finally {
    reader.releaseLock();
    writer.releaseLock();
  }
}

// With no message, verify the authorization code without submitting an email.
export async function qqSmtp({ account, code }, message = null) {
  if (typeof account !== "string" || !/^[a-z0-9][a-z0-9._-]{0,63}@qq\.com$/i.test(account) ||
      account.includes("..") || typeof code !== "string" || !/^[!-~]{1,128}$/.test(code)) {
    throw new Error("auth");
  }
  const mail = message === null ? null : mailData(account, message);
  let socket, timer;
  try {
    socket = connect({ hostname: "smtp.qq.com", port: 465 }, { secureTransport: "on" });
    socket.closed.catch(() => {});
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new SmtpError("connect")), 15000);
    });
    await Promise.race([exchange(socket, account, code, mail), timeout]);
  } catch (err) {
    // Never pass SMTP responses or socket diagnostics through to logs or callers.
    throw new Error(err instanceof SmtpError ? err.message : "connect");
  } finally {
    clearTimeout(timer);
    socket?.close().catch(() => {});
  }
}
