import { admin } from "../../../lib/auth";
import { localHome, localSettings, saveLocal } from "../../../lib/local";
import { providers } from "../../../lib/connections";
import { limit, Log } from "../../../lib/db";
import { NextResponse } from "next/server";
export async function POST(r: Request) {
  const host = "http://127.0.0.1:3080";
  if (
    !localHome() ||
    r.headers.get("origin") !== host ||
    r.headers.get("host") !== "127.0.0.1:3080" ||
    !r.headers
      .get("content-type")
      ?.startsWith("application/x-www-form-urlencoded")
  )
    return new Response(null, { status: 403 });
  const actor = await admin();
  function go(status: string, anchor = "") {
    return NextResponse.redirect(
      host + "/admin?tab=accounts&notice=" + status + anchor,
      303,
    );
  }
  if (!(await limit("setup:" + actor, 25))) return go("limit");
  const f = await r.formData(),
    field = (key: string) => String(f.get(key) || "").trim();
  const action = field("provider");
  try {
    const settings = localSettings();
    if (action === "callback") {
      const raw = field("origin");
      let u;
      try {
        u = new URL(raw);
      } catch {
        return go("badurl");
      }
      if (
        u.protocol !== "https:" ||
        u.username ||
        u.password ||
        raw.replace(/\/$/, "") !== u.origin ||
        !/^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/.test(u.hostname) ||
        u.hostname.endsWith(".localhost")
      )
        return go("badurl");
      settings.origin = u.origin;
    } else if (Object.hasOwn(providers, action)) {
      const id = field("appId"),
        secret = field("secret");
      if (field("remove") === "1") {
        delete settings.apps[action];
      } else {
        if (!/^\d{5,32}$/.test(id) || !/^[!-~]{8,256}$/.test(secret))
          return go("badapp");
        settings.apps[action] = { id, secret };
      }
    } else return go("badapp");
    saveLocal(settings);
    await Log.create({ actor, action: "local configuration", target: action });
    return go("saved", action === "callback" ? "" : "#card-" + action);
  } catch {
    return go("storage");
  }
}
