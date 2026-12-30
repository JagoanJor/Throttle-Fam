import { existsSync, readFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { once } from "node:events";
import { createHash, randomBytes } from "node:crypto";
import { parseEnv } from "node:util";
import { loadPrivate, startDatabase } from "./database.mjs";
import { servers } from "./relay.mjs";
const home = join(homedir(), ".throttle-fam-local");
const host = "http://127.0.0.1:3080";
let db,
  app,
  web,
  timer,
  closing = false;
async function shutdown(exit = 0) {
  if (closing) return;
  closing = true;
  clearInterval(timer);
  for (const s of Object.values(web || {})) {
    s.close();
    s.closeAllConnections();
  }
  try {
    await app?.close();
  } finally {
    await db?.stop();
  }
  process.exit(exit);
}
let stage = "reading the private local settings";
try {
  const read = (f) => (existsSync(f) ? parseEnv(readFileSync(f, "utf8")) : {});
  const vars = { ...read(".env"), ...read(".env.local"), ...process.env };
  const mongo = vars.MONGODB_URI?.trim() || "";
  const managed =
    mongo ===
    "mongodb://127.0.0.1:27861/throttle_local?replicaSet=throttleLocal";
  if (!/^mongodb(\+srv)?:\/\//.test(mongo))
    throw Object.assign(Error(), { code: "CHECK_MONGODB_URI" });
  if (
    !managed &&
    (!vars.AUTH_SECRET?.trim() ||
      !/^[A-Za-z0-9+/]{43}=$/.test(vars.TOKEN_ENCRYPTION_KEY?.trim() || ""))
  )
    throw Object.assign(Error(), {
      code: "SET_AUTH_SECRET_AND_TOKEN_ENCRYPTION_KEY",
    });
  const secrets = managed
    ? loadPrivate(home)
    : {
        auth: vars.AUTH_SECRET.trim(),
        encryption: vars.TOKEN_ENCRYPTION_KEY.trim(),
      };
  // External instances are provisioned separately. Do not seed or schedule against them by default.
  const profile = managed
    ? home
    : join(
        home,
        "external-" +
          createHash("sha256")
            .update(mongo)
            .update(secrets.encryption)
            .digest("hex")
            .slice(0, 20),
      );
  const schedule = managed || vars.LOCAL_SCHEDULER === "true";
  mkdirSync(profile, { mode: 0o700, recursive: true });
  for (const k of [
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
    "AI_PROVIDER_API_KEY",
    "AI_ENDPOINT",
    "AI_MODEL",
    "LOCAL_CALLBACK_ORIGIN",
    "INSTAGRAM_APP_ID",
    "INSTAGRAM_APP_SECRET",
    "META_APP_ID",
    "META_APP_SECRET",
    "THREADS_APP_ID",
    "THREADS_APP_SECRET",
    "META_VERSION",
  ])
    process.env[k] = vars[k] || "";
  const cert = join(home, "callback-cert.pem"),
    key = join(home, "callback-key.pem");
  const tls =
    existsSync(cert) || existsSync(key)
      ? { cert: readFileSync(cert), key: readFileSync(key) }
      : null;
  stage = "starting the local database on port 27861";
  if (managed) db = await startDatabase(home, secrets);
  for (const sig of ["SIGTERM", "SIGINT"])
    process.on(sig, () => void shutdown());
  Object.assign(process.env, {
    NODE_ENV: "production",
    MONGODB_URI: db?.uri || mongo,
    NEXTAUTH_URL: host,
    AUTH_URL: host,
    AUTH_TRUST_HOST: "true",
    AUTH_SECRET: secrets.auth,
    TOKEN_ENCRYPTION_KEY: secrets.encryption,
    TF_LOCAL_HOME: profile,
    TF_LOCAL_SCHEDULER: schedule ? "1" : "0",
    TF_LOCAL_TLS: tls ? "1" : "",
    CRON_SECRET: randomBytes(32).toString("base64url"),
    NEXT_TELEMETRY_DISABLED: "1",
  });
  stage = "starting the production app";
  const next = (await import("next")).default;
  app = next({ dev: false, hostname: "127.0.0.1", port: 3080 });
  await app.prepare();
  web = servers(app.getRequestHandler(), tls);
  for (const [server, port] of [
    [web.receiver, 3081],
    [web.dashboard, 3080],
  ]) {
    stage = "opening local port " + port;
    server.listen(port, "127.0.0.1");
    await once(server, "listening");
  }
  console.log(
    "\nThrottle Fam | Persistent local shop\nOpen " + host + "/admin/accounts",
  );
  if (managed)
    console.log(
      "Email " +
        secrets.email +
        "\nPassword " +
        secrets.password +
        "\nKeep this login and the data folder private.",
    );
  else
    console.log("Use the admin login provisioned in your configured database.");
  console.log("Data " + profile);
  console.log(
    tls
      ? "Private HTTPS callback running on port 3081."
      : "For real login, forward only the callback listener on port 3081 to your HTTPS address.",
  );
  console.log(
    schedule
      ? "Scheduled posts run while this window stays open. Ctrl+C to stop."
      : "Using an external database. Configure a scheduler separately. Ctrl+C to stop.",
  );
  let busy = false;
  if (schedule)
    timer = setInterval(async () => {
      if (busy) return;
      busy = true;
      try {
        const r = await fetch(host + "/api/cron", {
          headers: { authorization: "Bearer " + process.env.CRON_SECRET },
          redirect: "error",
          signal: AbortSignal.timeout(240000),
        });
        if (!r.ok) throw Error();
      } catch {
        console.warn(
          "Check Publishing History. The local scheduler could not finish a check.",
        );
      } finally {
        busy = false;
      }
    }, 60000);
} catch (error) {
  console.error(
    "Local startup failed while " +
      stage +
      ". " +
      (error.code === "EADDRINUSE"
        ? "Port already in use. Close the other instance."
        : "Check available ports, private file access and the MongoDB download. Error " +
          (error.codeName || error.code || error.name) +
          "."),
  );
  await shutdown(1);
}
