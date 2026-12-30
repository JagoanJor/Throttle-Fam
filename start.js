// Start the Next.js app locally from Node 16 or newer.
// Only child processes get the local PATH. No system changes are made.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const root = __dirname;
const target = "24.24.0";
const npmVersion = "11.21.3";
const windows = process.platform === "win32";
const pkg = "node-" + (windows ? "win" : process.platform) + "-" + process.arch;
const runtime = path.join(root, ".tf-runtime", pkg + "-" + target);
const modules = path.join(runtime, "node_modules");
const file = (...parts) => path.join(root, ...parts);
const exists = (...parts) => fs.existsSync(file(...parts));
const env = { ...process.env };
function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    env,
    stdio: "inherit",
    ...options,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
function main() {
  if (
    !exists("local", "start.mjs") ||
    !exists("package.json") ||
    !exists("package-lock.json") ||
    JSON.parse(fs.readFileSync(file("package.json"), "utf8")).name !==
      "throttle"
  ) {
    throw Error(
      "Place start.js beside the Throttle Fam package.json, then run node start.js.",
    );
  }
  const mode = process.argv[2];
  if (mode === "--keys") {
    const { randomBytes } = require("node:crypto");
    console.log(
      "Store these privately in Vercel. Keep existing keys if already configured.",
    );
    console.log("AUTH_SECRET=" + randomBytes(32).toString("hex"));
    console.log("TOKEN_ENCRYPTION_KEY=" + randomBytes(32).toString("base64"));
    return;
  }
  if (mode && !["--seed-admin", "--local"].includes(mode))
    throw Error(
      "Use --seed-admin, --keys or no argument for your persistent local shop.",
    );
  if (mode === "--seed-admin" && !exists(".env.admin"))
    throw Error(
      "Create .env.admin in the extracted folder. See CONNECTED-ACCOUNTS.md.",
    );
  let node = process.execPath;
  const suppliedNpm = process.env.npm_execpath;
  const localNpm = path.join(
    path.dirname(node),
    "node_modules",
    "npm",
    "bin",
    "npm-cli.js",
  );
  const useNpm = (args, options) => {
    const cli = [suppliedNpm, localNpm].find(
      (p) => p && fs.existsSync(p) && /npm-cli\.js$/i.test(p),
    );
    if (cli) return run(process.execPath, [cli, ...args], options);
    // Only fixed arguments are passed to cmd.exe.
    if (windows)
      return run("cmd.exe", ["/d", "/c", "npm.cmd", ...args], options);
    return run("npm", args, options);
  };
  const major = Number(process.versions.node.split(".")[0]);
  const portable = major !== 24;
  let npmCLI;
  if (portable) {
    node = path.join(modules, pkg, "bin", windows ? "node.exe" : "node");
    npmCLI = path.join(modules, "npm", "bin", "npm-cli.js");
    if (!fs.existsSync(node) || !fs.existsSync(npmCLI)) {
      console.log(
        "Your Node " +
          process.version +
          " will stay installed. Fetching private Node " +
          target +
          " and npm " +
          npmVersion +
          " for this project...",
      );
      fs.mkdirSync(runtime, { recursive: true });
      if (!exists(".tf-runtime", ".gitignore"))
        fs.writeFileSync(file(".tf-runtime", ".gitignore"), "*\n", {
          flag: "a",
        });
      if (!fs.existsSync(path.join(runtime, "package.json")))
        fs.writeFileSync(
          path.join(runtime, "package.json"),
          '{"name":"throttle-runtime","private":true}\n',
        );
      useNpm(
        [
          "install",
          "--prefix",
          ".",
          "--no-save",
          "--ignore-scripts",
          "--no-audit",
          "--no-fund",
          "--loglevel=error",
          "--engine-strict=false",
          pkg + "@" + target,
          "npm@" + npmVersion,
        ],
        { cwd: runtime },
      );
    }
    if (!fs.existsSync(node) || !fs.existsSync(npmCLI))
      throw Error(
        "Private runtime download failed. Check access to the npm registry.",
      );
  }
  const key =
    Object.keys(env).find((k) => k.toLowerCase() === "path") || "PATH";
  env[key] = path.dirname(node) + path.delimiter + (env[key] || "");
  env.npm_node_execpath = node;
  if (npmCLI) env.npm_execpath = npmCLI;
  console.log("Throttle Fam project runtime");
  run(node, ["--version"]);
  const lock = file("package-lock.json");
  const ready = file("node_modules", ".tf-local-ready");
  const stamp = [
    process.platform,
    process.arch,
    fs.statSync(lock).mtimeMs,
  ].join("-");
  if (
    !fs.existsSync(ready) ||
    fs.readFileSync(ready, "utf8") !== stamp ||
    !exists("node_modules", "mongodb-memory-server-core", "package.json") ||
    !exists("node_modules", "next", "package.json")
  ) {
    console.log(
      "Preparing project dependencies. The first run can take several minutes.",
    );
    const args = [
      "install",
      "--no-save",
      "--include=dev",
      "--no-audit",
      "--no-fund",
      "--legacy-peer-deps",
    ];
    if (npmCLI) run(node, [npmCLI, ...args]);
    else useNpm(args);
    fs.writeFileSync(ready, stamp);
  }
  if (mode === "--seed-admin") {
    for (const name of ["MONGODB_URI", "ADMIN_EMAIL", "ADMIN_PASSWORD"])
      delete env[name];
    run(node, ["--env-file=.env.admin", "seed.mjs"]);
    console.log(
      "Admin ready. Remove .env.admin and sign in at /login on your deployment.",
    );
    return;
  }
  if (!exists(".env") && !exists(".env.local") && !env.MONGODB_URI)
    throw Error("Copy .env.example to .env before starting the local shop.");
  env.NEXT_TELEMETRY_DISABLED = "1";
  env.NODE_ENV = "production";
  // Never load the hosting database while prerendering a local build.
  const inheritedDatabase = env.MONGODB_URI;
  env.MONGODB_URI = "";
  env.TF_LOCAL_HOME = "";
  const hash = require("node:crypto").createHash("sha256");
  function fingerprint(rel) {
    const p = file(rel);
    if (fs.statSync(p).isDirectory()) {
      for (const item of fs.readdirSync(p).sort())
        fingerprint(path.join(rel, item));
    } else {
      hash.update(rel);
      hash.update(fs.readFileSync(p));
    }
  }
  for (const rel of [
    "app",
    "components",
    "lib",
    "public",
    "package-lock.json",
    "next.config.mjs",
    "postcss.config.mjs",
  ])
    fingerprint(rel);
  const digest = hash.digest("hex"),
    built = file(".next", ".local-build");
  if (
    !exists(".next", "BUILD_ID") ||
    !fs.existsSync(built) ||
    fs.readFileSync(built, "utf8") !== digest
  ) {
    console.log(
      "Preparing the local shop. This build is reused until you change the app.",
    );
    run(node, ["node_modules/next/dist/bin/next", "build", "--webpack"]);
    fs.writeFileSync(built, digest);
  }
  if (inheritedDatabase) env.MONGODB_URI = inheritedDatabase;
  else delete env.MONGODB_URI;
  run(node, ["local/start.mjs"]);
}
try {
  main();
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
