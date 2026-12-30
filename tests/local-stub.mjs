import assert from "node:assert/strict";
import { homedir } from "node:os";
import { existsSync } from "node:fs";
import { join } from "node:path";
assert.equal(process.env.TF_TEST_DIR, homedir());
assert(existsSync(join(homedir(), ".test-directory")));
const real = globalThis.fetch;
globalThis.fetch = async (input, options = {}) => {
  const url = new URL(
    typeof input === "string" ? input : input.url || input.href,
  );
  if (url.hostname === "127.0.0.1" || url.hostname === "localhost")
    return real(input, options);
  const provider = {
    "graph.facebook.com": "meta",
    "graph.threads.com": "threads",
    "graph.instagram.com": "instagram",
    "api.instagram.com": "instagram",
  }[url.hostname];
  assert(provider);
  if (
    url.pathname.endsWith("oauth/access_token") &&
    options.method === "POST"
  ) {
    const args = new URLSearchParams(options.body);
    assert.equal(args.get("client_secret"), "test-only-" + provider);
    assert.equal(
      args.get("redirect_uri"),
      "https://callback.test/api/oauth/" + provider,
    );
    return Response.json({ access_token: "test-short" });
  }
  if (url.pathname.endsWith("/access_token"))
    return Response.json({
      access_token: "test-private-token",
      expires_in: 5184000,
    });
  if (url.pathname.endsWith("/me/accounts"))
    return Response.json({
      data: [
        { id: "8811", name: "Example page", access_token: "test-page-token" },
      ],
    });
  if (url.pathname.endsWith("/me")) {
    if (provider === "instagram")
      return new Response('{"user_id":17841300000000007,"username":"test_ig"}');
    if (provider === "threads")
      return Response.json({ id: "9822", username: "test_threads" });
    if (existsSync(join(homedir(), "revoke-page")))
      return Response.json({ error: { code: 190 } }, { status: 400 });
    return Response.json({ id: "8811", name: "Example page" });
  }
  throw Error("Unexpected outbound call in test");
};
