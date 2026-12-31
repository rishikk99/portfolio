// The site's Worker. It serves the static build in out/ and handles the one
// dynamic route, /api/contact. POST validates a message, stores it with the
// sender's connection details in D1, and emails it to the owner. GET says whether
// the form is open: too many messages at once closes it for everybody.

import { EmailMessage } from "cloudflare:email";

export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  MAILER: SendEmail;
  /** Turnstile secret. When unset, the form works without the human check. */
  TURNSTILE_SECRET?: string;
}

const HOST = "rishikk.com";
const FROM = `contact@${HOST}`;
const TO = "rishik.kanchanapally@gmail.com";

const LIMITS = { name: 100, email: 200, message: 5000 };
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const PER_IP_PER_HOUR = 3;
const PER_DAY = 50;

// More than BURST_LIMIT messages within BURST_WINDOW closes the form for
// everybody: for CLOSED_FOR the first TIMED_CLOSURES times in a day, then until
// it's reopened by hand (npm run form:reopen).
const BURST_LIMIT = 3;
const BURST_WINDOW = 5 * MINUTE;
const CLOSED_FOR = 5 * MINUTE;
const TIMED_CLOSURES = 2;
/** Past this many attempts in a day, refused ones aren't saved. */
const LOGGED_PER_DAY = 1000;

// Generated images are built without a file extension, so give them their type.
const IMAGES = new Set(["/icon", "/apple-icon", "/opengraph-image"]);

// Until the site is finished: every response asks search engines not to index
// it. Set to true at launch.
const LAUNCHED = true;

// Never listed in search results, but anyone with the link can open them.
const UNLISTED = new Set(["/resume.pdf"]);

const TIME_ZONE = "America/Chicago";

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);

    if (url.hostname === `www.${HOST}`) {
      url.hostname = HOST;
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === "/api/contact") {
      if (request.method === "GET") return contactStatus(env);
      if (request.method !== "POST") return json({ error: "Method not allowed" }, 405, { Allow: "GET, POST" });
      return handleContact(request, env);
    }
    const response = await env.ASSETS.fetch(request);
    const headers = LAUNCHED && !UNLISTED.has(url.pathname) ? new Headers(response.headers) : noindex(response.headers);
    if (IMAGES.has(url.pathname) && response.ok) headers.set("Content-Type", "image/png");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },
} satisfies ExportedHandler<Env>;

function noindex(source: Headers): Headers {
  const headers = new Headers(source);
  headers.set("X-Robots-Tag", "noindex, nofollow");
  return headers;
}

/** e.g. "Oct 20, 2026, 11:59 PM CDT" */
function localTime(iso: string): string {
  const when = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, dateStyle: "medium", timeStyle: "short" });
  return `${when.format(new Date(iso))} ${zoneName(iso)}`;
}

function zoneName(iso: string): string {
  return (
    new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, timeZoneName: "short" })
      .formatToParts(new Date(iso))
      .find((p) => p.type === "timeZoneName")?.value ?? ""
  );
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

type Fields = { name: string; email: string; message: string; company: string; token: string };

/** Reads and trims the form fields; returns an error message if any is unusable. */
function readFields(body: unknown): Fields | string {
  if (!body || typeof body !== "object") return "Invalid request.";
  const b = body as Record<string, unknown>;
  const text = (k: string) => (typeof b[k] === "string" ? (b[k] as string).trim() : "");
  const f = { name: text("name"), email: text("email"), message: text("message"), company: text("company"), token: text("token") };
  if (!f.name || f.name.length > LIMITS.name) return "Please enter your name.";
  // No characters that could break out of an email header (<, >, quotes, commas...).
  if (f.email.length > LIMITS.email || !/^[^\s@<>"(),;:\\]+@[^\s@<>"(),;:\\]+\.[^\s@<>"(),;:\\]+$/.test(f.email)) {
    return "Please enter a valid email address.";
  }
  if (!f.message || f.message.length > LIMITS.message) return `Please enter a message (up to ${LIMITS.message} characters).`;
  return f;
}

type Outcome = "sent" | "closed" | "rate_limited" | "bot" | "failed_human_check";

/** Why the form is closed. `retryAfter` is in seconds; null means until the owner reopens it. */
type Closed = { error: string; closed: true; retryAfter: number | null };

function closedBody(until: string | null): Closed {
  if (until === null) return { error: "Too many submissions.", closed: true, retryAfter: null };
  const retryAfter = Math.max(1, Math.ceil((Date.parse(until) - Date.now()) / 1000));
  return { error: "Too many emails have been sent. Please try again later.", closed: true, retryAfter };
}

async function currentLockout(env: Env): Promise<{ until: string | null } | null> {
  return env.DB.prepare("SELECT until FROM lockouts WHERE until IS NULL OR until > ? ORDER BY until IS NULL DESC, until DESC LIMIT 1")
    .bind(new Date().toISOString())
    .first<{ until: string | null }>();
}

/** GET /api/contact: whether the form is open, so the page can show it. */
async function contactStatus(env: Env): Promise<Response> {
  const lockout = await currentLockout(env);
  return json(lockout ? closedBody(lockout.until) : { closed: false });
}

/** Everything the request says about where it came from, as JSON. */
function requestDetails(request: Request, client: unknown): string {
  const headers = Object.fromEntries([...request.headers].filter(([k]) => k !== "cookie" && k !== "authorization"));
  // cf: network owner, approximate location, TLS and HTTP version, round-trip time...
  const cf = (request as Request & { cf?: unknown }).cf ?? null;
  // Sent by the page, so it can be faked or huge.
  const browser = JSON.stringify(client ?? null);
  return JSON.stringify({ cf, headers, browser: browser.length <= 2000 ? JSON.parse(browser) : "too long" });
}

async function handleContact(request: Request, env: Env): Promise<Response> {
  if (!(request.headers.get("Content-Type") ?? "").includes("application/json")) {
    return json({ error: "Invalid request." }, 415);
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  const fields = readFields(body);
  if (typeof fields === "string") return json({ error: fields }, 400);

  const now = Date.now();
  const ago = (ms: number) => new Date(now - ms).toISOString();
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const cf = (request as Request & { cf?: { country?: string } }).cf;
  const row = {
    created_at: new Date(now).toISOString(),
    country: cf?.country ?? null,
    user_agent: (request.headers.get("User-Agent") ?? "").slice(0, 300),
  };
  const details = requestDetails(request, (body as { client?: unknown }).client);

  /** Saves this attempt. Refused ones stop being saved past a daily cap, so a flood can't fill the database. */
  const log = (outcome: Outcome, messageId: number | null = null) =>
    env.DB.prepare(
      "INSERT INTO attempts (created_at, outcome, message_id, name, email, message, ip, country, user_agent, details)" +
        " SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10" +
        " WHERE ?2 = 'sent' OR (SELECT COUNT(*) FROM attempts WHERE created_at > ?11) < ?12",
    )
      .bind(row.created_at, outcome, messageId, fields.name, fields.email, fields.message, ip, row.country, row.user_agent, details, ago(DAY), LOGGED_PER_DAY)
      .run();

  // The hidden "company" field is invisible to people; bots fill it in. Pretend it worked.
  if (fields.company) {
    await log("bot");
    return json({ ok: true });
  }

  const lockout = await currentLockout(env);
  if (lockout) {
    await log("closed");
    return json(closedBody(lockout.until), 429);
  }

  if (env.TURNSTILE_SECRET && !(await turnstileOk(env.TURNSTILE_SECRET, fields.token, ip))) {
    await log("failed_human_check");
    return json({ error: "The human check didn't pass. Please try again." }, 403);
  }

  const counts = await env.DB.prepare(
    "SELECT (SELECT COUNT(*) FROM messages WHERE created_at > ?1) AS burst," +
      " (SELECT COUNT(*) FROM messages WHERE ip = ?2 AND created_at > ?3) AS per_ip," +
      " (SELECT COUNT(*) FROM messages WHERE created_at > ?4) AS per_day",
  )
    .bind(ago(BURST_WINDOW), ip, ago(HOUR), ago(DAY))
    .first<{ burst: number; per_ip: number; per_day: number }>();
  const burst = (counts?.burst ?? 0) >= BURST_LIMIT;
  if (!burst && ((counts?.per_ip ?? 0) >= PER_IP_PER_HOUR || (counts?.per_day ?? 0) >= PER_DAY)) {
    await log("rate_limited");
    return json({ error: "Too many messages. Please try again later, or email me directly." }, 429);
  }

  // The limit is checked again as part of the insert, so simultaneous requests can't slip past it.
  const inserted = burst
    ? null
    : await env.DB.prepare(
        "INSERT INTO messages (created_at, name, email, message, ip, country, user_agent)" +
          " SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE (SELECT COUNT(*) FROM messages WHERE created_at > ?8) < ?9 RETURNING id",
      )
        .bind(row.created_at, fields.name, fields.email, fields.message, ip, row.country, row.user_agent, ago(BURST_WINDOW), BURST_LIMIT)
        .first<{ id: number }>();
  if (!inserted) {
    await log("closed");
    return json(closedBody(await closeForm(env, now)), 429);
  }
  await log("sent", inserted.id);

  // The message is safe in D1 from here; a failed email is recorded, not lost.
  try {
    await env.MAILER.send(new EmailMessage(FROM, TO, buildEmail({ ...fields, ip, ...row, id: inserted.id })));
    await env.DB.prepare("UPDATE messages SET delivered = 1 WHERE id = ?").bind(inserted.id).run();
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    await env.DB.prepare("UPDATE messages SET error = ? WHERE id = ?").bind(error.slice(0, 500), inserted.id).run();
    console.log(JSON.stringify({ contact: "email_failed", id: inserted.id, error }));
  }
  return json({ ok: true });
}

/**
 * Closes the form for everybody and emails the owner. The first two times in a
 * day it reopens by itself; the third time it stays closed until reopened by hand.
 * Returns when it reopens (null = by hand).
 */
async function closeForm(env: Env, now: number): Promise<string | null> {
  const at = new Date(now).toISOString();
  // One statement, so requests arriving together count as one closure.
  const closed = await env.DB.prepare(
    "INSERT INTO lockouts (created_at, until)" +
      " SELECT ?1, CASE WHEN (SELECT COUNT(*) FROM lockouts WHERE created_at > ?2) >= ?3 THEN NULL ELSE ?4 END" +
      " WHERE NOT EXISTS (SELECT 1 FROM lockouts WHERE until IS NULL OR until > ?1) RETURNING until",
  )
    .bind(at, new Date(now - DAY).toISOString(), TIMED_CLOSURES, new Date(now + CLOSED_FOR).toISOString())
    .first<{ until: string | null }>();
  if (!closed) return (await currentLockout(env))?.until ?? at;

  const { results } = await env.DB.prepare("SELECT ip, country, COUNT(*) AS n FROM attempts WHERE created_at > ? GROUP BY ip, country ORDER BY n DESC LIMIT 10")
    .bind(new Date(now - BURST_WINDOW).toISOString())
    .all<{ ip: string; country: string | null; n: number }>();
  const text = [
    `More than ${BURST_LIMIT} messages arrived within ${BURST_WINDOW / MINUTE} minutes, so the contact form closed for everybody.`,
    closed.until
      ? `It reopens by itself at ${localTime(closed.until)}.`
      : 'This is the third time in 24 hours, so it stays closed until you reopen it: run "npm run form:reopen" in the site\'s folder.',
    "",
    "Who was sending:",
    ...results.map((r) => `${r.n} from ${r.ip}${r.country ? ` (${r.country})` : ""}`),
    "",
    "Full details are in the attempts table of the site's database.",
  ].join("\r\n");
  try {
    await env.MAILER.send(new EmailMessage(FROM, TO, rawEmail(closed.until ? "Contact form paused" : "Contact form closed", text)));
  } catch (e) {
    console.log(JSON.stringify({ contact: "alert_failed", error: e instanceof Error ? e.message : String(e) }));
  }
  return closed.until;
}

async function turnstileOk(secret: string, token: string, ip: string): Promise<boolean> {
  if (!token) return false;
  const form = new FormData();
  form.append("secret", secret);
  form.append("response", token);
  form.append("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

/** Header-safe: no line breaks, so a sender can't inject headers. */
const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ").trim();

/** RFC 2047 encoded-word. Always encoded, so punctuation in a sender's name can't change the header's meaning. */
function encodeHeader(s: string): string {
  return `=?UTF-8?B?${b64(s)}?=`;
}

function b64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function buildEmail(m: Fields & { ip: string; id: number; created_at: string; country: string | null; user_agent: string }): string {
  const name = oneLine(m.name);
  const email = oneLine(m.email);
  const text = [
    m.message,
    "",
    "—",
    `From: ${name} <${email}>`,
    `IP: ${m.ip}${m.country ? ` (${m.country})` : ""}`,
    `Sent: ${localTime(m.created_at)}`,
    `Browser: ${m.user_agent || "unknown"}`,
    `Message #${m.id}, stored in the site's database.`,
  ].join("\r\n");
  return rawEmail(`Message from ${name}`, text, `Reply-To: ${encodeHeader(name)} <${email}>`);
}

function rawEmail(subject: string, text: string, ...headers: string[]): string {
  const body = b64(text).replace(/.{1,76}/g, "$&\r\n");
  return [
    `From: ${encodeHeader("rishikk.com contact form")} <${FROM}>`,
    `To: <${TO}>`,
    ...headers,
    `Subject: ${encodeHeader(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomUUID()}@${HOST}>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    body,
  ].join("\r\n");
}
