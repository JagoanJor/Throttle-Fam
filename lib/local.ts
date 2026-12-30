import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { open, seal } from "./graph";

export function localHome() {
  return !process.env.VERCEL &&
    process.env.AUTH_URL === "http://127.0.0.1:3080" &&
    process.env.NEXTAUTH_URL === "http://127.0.0.1:3080" &&
    !!process.env.MONGODB_URI
    ? process.env.TF_LOCAL_HOME || ""
    : "";
}
export type LocalSettings = {
  origin?: string;
  apps: Record<string, { id: string; secret: string }>;
};
export function localSettings(): LocalSettings {
  const home = localHome();
  if (!home) return { apps: {} };
  const path = join(home, "apps.enc");
  if (!existsSync(path)) return { apps: {} };
  return JSON.parse(open(readFileSync(path, "utf8")));
}
export function saveLocal(settings: LocalSettings) {
  const home = localHome();
  if (!home) throw Error("Local only");
  const tmp = join(home, randomUUID() + ".tmp");
  writeFileSync(tmp, seal(JSON.stringify(settings)), {
    mode: 0o600,
    flag: "wx",
  });
  renameSync(tmp, join(home, "apps.enc"));
}
