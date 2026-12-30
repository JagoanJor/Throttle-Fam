// For the isolated test harness only. Never accept a production database or client ID.
import next from "next";
import https from "node:https";
import fs from "node:fs";
import assert from "node:assert/strict";
assert.match(process.env.MONGODB_URI || "", /^mongodb:\/\/127\.0\.0\.1:/);
assert.equal(process.env.META_APP_ID, "101");
assert.equal(process.env.AUTH_URL, "https://localhost:3421");
const app = next({ dev: false, hostname: "localhost", port: 3421 });
await app.prepare();
const orig = globalThis.fetch;
const fixture = (data) => Response.json(data);
globalThis.fetch = async (input, options) => {
  const url = new URL(
    typeof input === "string" ? input : input.url || input.href,
  );
  if (["127.0.0.1", "localhost"].includes(url.hostname))
    return orig(input, options);
  if (
    url.pathname.endsWith("/oauth/access_token") &&
    options?.method === "POST"
  )
    return fixture({ access_token: "test-short" });
  if (url.pathname.endsWith("/access_token"))
    return fixture({
      access_token: "fixture-provider-token",
      expires_in: 5184000,
    });
  if (url.hostname === "graph.instagram.com" && url.pathname.endsWith("/me"))
    return fixture({ user_id: "2001", username: "sample_ig" });
  if (url.hostname === "graph.threads.com" && url.pathname.endsWith("/me"))
    return fixture({ id: "2002", username: "sample_threads" });
  if (
    url.hostname === "graph.facebook.com" &&
    url.pathname.endsWith("/me/accounts")
  ) {
    if (url.searchParams.has("after"))
      return fixture({
        data: [
          { id: "3002", name: "Test page two", access_token: "test-page-2" },
        ],
      });
    return fixture({
      data: [
        {
          id: "3001",
          name: "Test page one",
          access_token: "test-page-1",
          instagram_business_account: { id: "2003", username: "ig_from_page" },
        },
      ],
      paging: { next: "unused", cursors: { after: "page-two" } },
    });
  }
  throw Error("Unexpected external call in test");
};
https
  .createServer(
    {
      cert: fs.readFileSync(process.env.TEST_CERT),
      key: fs.readFileSync(process.env.TEST_KEY),
    },
    app.getRequestHandler(),
  )
  .listen(3421, "127.0.0.1");
