import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
const key = () =>
  Buffer.from(process.env.TOKEN_ENCRYPTION_KEY?.trim() || "", "base64");
export function seal(value: string) {
  let iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", key(), iv);
  let body = Buffer.concat([c.update(value, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}
export function open(value: string) {
  let raw = Buffer.from(value, "base64"),
    d = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString();
}
export const version = process.env.META_VERSION || "v25.0";
export const base = (threads: boolean, directInstagram = false) =>
  threads
    ? "https://graph.threads.com/v1.0/"
    : (directInstagram
        ? "https://graph.instagram.com/"
        : "https://graph.facebook.com/") +
      version +
      "/";
export async function graph(
  url: string,
  params: Record<string, string>,
  token = "",
  post = false,
) {
  let form = new URLSearchParams(params);
  let r = await fetch(url + (post ? "" : "?" + form), {
    method: post ? "POST" : "GET",
    body: post ? form : undefined,
    headers: token ? { Authorization: "Bearer " + token } : {},
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  // Retain full decimal IDs if a Graph endpoint serializes an ID as a JSON number.
  const parse = (key: string, value: any, context?: { source?: string }) =>
    (key === "user_id" || key === "id") && typeof value === "number"
      ? context?.source || String(value)
      : value;
  let v = JSON.parse(await r.text(), parse);
  if (!r.ok || v.error)
    throw Error(
      v.error?.code === 190
        ? "Reconnect account"
        : r.status === 429
          ? "Rate limited"
          : "Provider error " + r.status + " / " + (Number(v.error?.code) || 0),
    );
  return v;
}
