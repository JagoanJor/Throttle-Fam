import { admin } from "../../../../lib/auth";
import { Account, Log, limit } from "../../../../lib/db";
import {
  authorization,
  authorizeAccounts,
  config,
  providers,
  type Provider,
} from "../../../../lib/connections";
import { open, seal } from "../../../../lib/graph";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
export async function GET(
  r: Request,
  { params }: { params: Promise<{ platform: string }> },
) {
  const actor = await admin();
  const { platform } = await params;
  if (!Object.hasOwn(providers, platform))
    return new Response(null, { status: 404 });
  const id = platform as Provider;
  const { ready, dashboard: host, local, redirect_uri, client_id } = config(id);
  const request = new URL(r.url),
    query = request.searchParams;
  const back = (notice: string) => {
    const response = NextResponse.redirect(
      new URL("/admin?tab=accounts&notice=" + notice, host || request.origin),
      303,
    );
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  };
  if (!ready) return back("setup");
  if (
    (r.headers.get("host") || request.host).toLowerCase() !== new URL(host).host
  )
    return back("domain");
  if (!(await limit("oauth:" + actor, 30))) return back("limit");
  const jar = await cookies(),
    key = "tf_oauth_" + id;
  const options = {
    httpOnly: true,
    secure: !local,
    sameSite: "lax" as const,
    path: "/api/oauth/" + id,
  };
  if (!query.has("code") && !query.has("error") && !query.has("state")) {
    const state = randomBytes(32).toString("hex");
    const linked = id === "meta" && query.get("linked") === "1";
    jar.set(
      key,
      seal(
        JSON.stringify({
          actor,
          id,
          client_id,
          redirect_uri,
          state,
          linked,
          until: Date.now() + 600000,
        }),
      ),
      { ...options, maxAge: 600 },
    );
    const response = NextResponse.redirect(authorization(id, state, linked));
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
  const saved = jar.get(key)?.value;
  jar.set(key, "", { ...options, maxAge: 0 });
  if (!saved) return back("expired");
  let session;
  try {
    session = JSON.parse(open(saved));
  } catch {
    return back("expired");
  }
  if (
    session.actor !== actor ||
    session.id !== id ||
    session.client_id !== client_id ||
    session.redirect_uri !== redirect_uri ||
    session.until < Date.now() ||
    session.state !== query.get("state")
  )
    return back("expired");
  const code = query.get("code");
  if (!code || query.has("error")) return back("cancelled");
  try {
    const records = await authorizeAccounts(id, code, session.linked);
    if (!records.length) return back("empty");
    await Account.db.transaction(async (tx: any) => {
      for (const a of records) {
        const { platform, accountId, token, ...profile } = a;
        await Account.findOneAndUpdate(
          { platform, accountId },
          {
            $set: {
              ...profile,
              token: seal(token),
              state: "Connected",
              lastConnectedAt: new Date(),
              checkedAt: new Date(),
            },
          },
          { session: tx, upsert: true, runValidators: true },
        );
        await Log.create(
          [{ actor, action: "connect " + platform, target: accountId }],
          { session: tx },
        );
      }
    });
    return back(
      session.linked && !records.some((x) => x.platform === "Instagram")
        ? "noinstagram"
        : "connected",
    );
  } catch (e) {
    if (e instanceof Error && e.message === "Rate limited")
      return back("limit");
    return back("failed");
  }
}
