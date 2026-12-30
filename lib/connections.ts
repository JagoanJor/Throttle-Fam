import { localHome, localSettings } from "./local";
import { base, graph, version } from "./graph";
import { adminEnabled } from "./hosting";
export const providers = {
  instagram: {
    title: "Instagram",
    prefix: "INSTAGRAM",
    scope: "instagram_business_basic,instagram_business_content_publish",
    authorize: "https://www.instagram.com/oauth/authorize",
  },
  meta: {
    title: "Facebook Pages",
    prefix: "META",
    scope: "pages_show_list,pages_read_engagement,pages_manage_posts",
    authorize: "https://www.facebook.com/" + version + "/dialog/oauth",
  },
  threads: {
    title: "Threads",
    prefix: "THREADS",
    scope: "threads_basic,threads_content_publish",
    authorize: "https://threads.com/oauth/authorize",
  },
} as const;
export type Provider = keyof typeof providers;
export const providerKeys = Object.keys(providers) as Provider[];
export function config(provider: Provider) {
  const { prefix } = providers[provider];
  const read = (k: string) => process.env[k]?.trim() || "";
  const local = !!localHome();
  const data = localSettings();
  const client_id = local
    ? data.apps[provider]?.id || read(prefix + "_APP_ID")
    : read(prefix + "_APP_ID");
  const client_secret = local
    ? data.apps[provider]?.secret || read(prefix + "_APP_SECRET")
    : read(prefix + "_APP_SECRET");
  const origin = local
    ? data.origin || read("LOCAL_CALLBACK_ORIGIN")
    : read("AUTH_URL") || read("NEXTAUTH_URL");
  const missing: string[] = [];
  let host = "";
  try {
    const u = new URL(origin);
    if (
      u.origin !== origin.replace(/\/$/, "") ||
      u.protocol !== "https:" ||
      u.username ||
      u.password
    )
      throw Error();
    host = u.origin;
  } catch {
    missing.push(
      local ? "HTTPS callback address" : "NEXTAUTH_URL (HTTPS origin)",
    );
  }
  const path = "/api/oauth/" + provider;
  const redirect_uri = (host || "https://your-domain.example") + path;
  if (!/^\d+$/.test(client_id))
    missing.push(local ? "App ID" : prefix + "_APP_ID");
  if (!client_secret)
    missing.push(local ? "App secret" : prefix + "_APP_SECRET");
  if (
    !/^[A-Za-z0-9+/]{43}=$/.test(read("TOKEN_ENCRYPTION_KEY")) ||
    Buffer.from(read("TOKEN_ENCRYPTION_KEY"), "base64").length !== 32
  )
    missing.push("TOKEN_ENCRYPTION_KEY (32 bytes, Base64)");
  if (
    !local &&
    read(prefix + "_REDIRECT_URI") &&
    read(prefix + "_REDIRECT_URI") !== redirect_uri
  )
    missing.push(prefix + "_REDIRECT_URI (remove or match the callback)");
  const ready = adminEnabled() && missing.length === 0;
  return {
    client_id,
    client_secret,
    redirect_uri,
    host,
    ready,
    missing,
    local,
    dashboard: local ? "http://127.0.0.1:3080" : host,
  };
}
export function authorization(
  provider: Provider,
  state: string,
  linked: boolean,
) {
  const spec = providers[provider],
    { client_id, redirect_uri } = config(provider);
  const url = new URL(spec.authorize);
  url.search = new URLSearchParams({
    client_id,
    redirect_uri,
    state,
    response_type: "code",
    scope:
      spec.scope +
      (linked && provider === "meta"
        ? ",instagram_basic,instagram_content_publish"
        : ""),
    ...(provider === "instagram"
      ? { force_reauth: "true", enable_fb_login: "false" }
      : {}),
  }).toString();
  return url;
}
export type Login = {
  platform: "Instagram" | "Facebook" | "Threads";
  accountId: string;
  name: string;
  token: string;
  expires: Date | null;
  provider: Provider;
};
export async function authorizeAccounts(
  provider: Provider,
  code: string,
  linked: boolean,
): Promise<Login[]> {
  const { client_id, client_secret, redirect_uri, ready } = config(provider);
  if (!ready) throw Error("Configuration incomplete");
  const fb = provider === "meta",
    ig = provider === "instagram";
  const origin = ig
    ? "https://graph.instagram.com/"
    : "https://graph.threads.com/";
  const endpoint = fb
    ? base(false) + "oauth/access_token"
    : ig
      ? "https://api.instagram.com/oauth/access_token"
      : origin + "oauth/access_token";
  const exchange = {
    client_id,
    client_secret,
    redirect_uri,
    code,
    grant_type: "authorization_code",
  };
  const x = await graph(endpoint, exchange, "", true);
  const short = x.access_token || x.data?.[0]?.access_token;
  if (typeof short !== "string" || !short) throw Error("No token");
  const long = await graph(
    fb ? endpoint : origin + "access_token",
    fb
      ? {
          client_id,
          client_secret,
          grant_type: "fb_exchange_token",
          fb_exchange_token: short,
        }
      : {
          client_secret,
          grant_type: ig ? "ig_exchange_token" : "th_exchange_token",
          access_token: short,
        },
  );
  if (typeof long.access_token !== "string" || !long.access_token)
    throw Error("No token");
  const logins: Login[] = [];
  function add(
    platform: Login["platform"],
    id: unknown,
    name: unknown,
    token: unknown,
  ) {
    if (
      typeof id !== "string" ||
      !/^\d+$/.test(id) ||
      typeof token !== "string" ||
      !token ||
      typeof name !== "string" ||
      !name
    )
      throw Error("Invalid profile");
    logins.push({
      platform,
      accountId: id,
      name,
      token,
      provider,
      expires:
        !fb && Number(long.expires_in) > 0
          ? new Date(Date.now() + 1000 * Number(long.expires_in))
          : null,
    });
  }
  if (fb) {
    let after = "";
    for (let i = 0; i < 25; i++) {
      const pages = await graph(
        base(false) + "me/accounts",
        {
          fields:
            "id,name,access_token" +
            (linked ? ",instagram_business_account{id,username}" : ""),
          limit: "100",
          ...(after ? { after } : {}),
        },
        long.access_token,
      );
      for (const page of pages.data) {
        if (!page.access_token) continue;
        add("Facebook", page.id, page.name, page.access_token);
        const business = page.instagram_business_account;
        if (linked && business)
          add("Instagram", business.id, business.username, page.access_token);
      }
      const cursor = pages.paging?.cursors?.after;
      if (!pages.paging?.next || !cursor || cursor === after) break;
      after = cursor;
    }
  } else {
    const profile = await graph(
      base(!ig, ig) + "me",
      { fields: ig ? "user_id,username" : "id,username" },
      long.access_token,
    );
    const me = profile.data?.[0] || profile;
    add(
      ig ? "Instagram" : "Threads",
      ig ? me.user_id : me.id,
      me.username,
      long.access_token,
    );
  }
  return logins;
}
