import http from "node:http";
import https from "node:https";
import { randomBytes } from "node:crypto";

const route = /^\/api\/oauth\/(instagram|meta|threads)$/;
const origin = "http://127.0.0.1:3080";
const common = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
};
function reject(res) {
  res.writeHead(404, common).end();
}
export function servers(handle, tls) {
  // The public listener has no access to Next, the dashboard, cookies or the database.
  // A browser can redeem a ticket only with a matching, logged-in OAuth session.
  const pending = new Map();
  function callback(req, res) {
    if (
      req.method !== "GET" ||
      !req.url.startsWith("/api/oauth/") ||
      req.url.length > 10000
    )
      return reject(res);
    const u = new URL(req.url, origin),
      q = u.searchParams;
    if (!route.test(u.pathname)) return reject(res);
    if (!u.search)
      return res
        .writeHead(200, {
          ...common,
          "Content-Type": "text/plain; charset=utf-8",
        })
        .end(
          "Throttle Fam callback ready. Return to Connected Accounts to sign in.",
        );
    if (
      !/^[a-f0-9]{64}$/.test(q.get("state") || "") ||
      (!q.has("code") && !q.has("error"))
    )
      return reject(res);
    const now = Date.now();
    for (const [k, t] of pending) if (t.until <= now) pending.delete(k);
    if (pending.size >= 128) return res.writeHead(429, common).end();
    const nonce = randomBytes(32).toString("hex");
    const params = new URLSearchParams({ state: q.get("state") });
    if (q.has("error")) params.set("error", "denied");
    else params.set("code", q.get("code"));
    pending.set(nonce, { path: u.pathname, until: now + 90000, params });
    const timer = setTimeout(() => pending.delete(nonce), 90000);
    timer.unref();
    res
      .writeHead(303, {
        ...common,
        Location: origin + u.pathname + "?ticket=" + nonce,
      })
      .end();
  }
  const receiver = tls
    ? https.createServer(tls, callback)
    : http.createServer(callback);
  const dashboard = http.createServer((req, res) => {
    if (req.headers.host !== "127.0.0.1:3080" || !/^\/(?![\/\\])/.test(req.url))
      return reject(res);
    for (const k of Object.keys(req.headers))
      if (k.startsWith("x-forwarded-") || k === "forwarded")
        delete req.headers[k];
    const url = new URL(req.url, origin);
    if (route.test(url.pathname) && url.searchParams.has("ticket")) {
      const k = url.searchParams.get("ticket"),
        entry = pending.get(k);
      if (!entry || entry.until <= Date.now() || entry.path !== url.pathname)
        return res
          .writeHead(303, {
            ...common,
            Location: origin + "/admin?tab=accounts&notice=expired",
          })
          .end();
      pending.delete(k);
      req.url = entry.path + "?" + entry.params;
    }
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("X-Frame-Options", "DENY");
    handle(req, res);
  });
  return { dashboard, receiver };
}
