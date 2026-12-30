import { MongoInstance } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { setTimeout as pause } from "node:timers/promises";
import { hash } from "bcryptjs";
const { MongoClient } = mongoose.mongo;
const ip = "127.0.0.1",
  port = 27861,
  name = "throttle_local";
const host = ip + ":" + port,
  set = "throttleLocal";
const bytes = () => randomBytes(32).toString("base64");

export function loadPrivate(home) {
  mkdirSync(home, { mode: 0o700, recursive: true });
  const path = join(home, "dealer.json");
  const key = join(home, "replica.key");
  if (!existsSync(path)) {
    if (
      ["mongo", "apps.enc", "replica.key"].some((f) =>
        existsSync(join(home, f)),
      )
    ) {
      throw Error(
        "Existing shop has no dealer.json. Restore the local backup before continuing.",
      );
    }
    const data = {
      email: "dealer@throttle.local",
      password: randomBytes(15).toString("base64url"),
      auth: bytes(),
      encryption: bytes(),
      database: randomBytes(32).toString("hex"),
      manager: randomBytes(32).toString("hex"),
    };
    writeFileSync(path, JSON.stringify(data, null, 2), {
      flag: "wx",
      mode: 0o600,
    });
  }
  const data = JSON.parse(readFileSync(path, "utf8"));
  if (
    !data.auth ||
    !data.email ||
    !data.password ||
    !data.manager ||
    !data.database ||
    Buffer.from(data.encryption, "base64").length !== 32
  )
    throw Error("Check the local dealer.json backup.");
  if (!existsSync(key))
    writeFileSync(key, bytes(), { flag: "wx", mode: 0o600 });
  return data;
}
export async function startDatabase(home, secrets) {
  const dbPath = join(home, "mongo");
  mkdirSync(dbPath, { recursive: true, mode: 0o700 });
  const server = await MongoInstance.create({
    // The launcher handles Ctrl+C and requests a clean database shutdown.
    spawn: { detached: true, windowsHide: true },
    binary: { version: "7.0.14" },
    instance: {
      ip,
      port,
      dbPath,
      replSet: set,
      auth: true,
      keyfileLocation: join(home, "replica.key"),
      storageEngine: "wiredTiger",
      args: [
        "--oplogSize",
        "64",
        "--wiredTigerCacheSizeGB",
        "0.25",
        ...(process.platform === "win32" ? [] : ["--nounixsocket"]),
      ],
    },
  });
  const auth = { username: "localManager", password: secrets.manager };
  server.extraConnectionOptions = { auth, authSource: "admin" };
  const uri = "mongodb://" + host + "/admin?directConnection=true";
  async function client(options = {}) {
    return MongoClient.connect(uri, {
      serverSelectionTimeoutMS: 15000,
      ...options,
    });
  }
  const appUri =
    "mongodb://localShop:" +
    secrets.database +
    "@" +
    host +
    "/" +
    name +
    "?replicaSet=" +
    set +
    "&authSource=" +
    name;
  const stop = async () => {
    await server.stop();
  };
  try {
    const initial = await client();
    try {
      const db = initial.db("admin");
      let hello = await db.command({ hello: 1 });
      if (!hello.setName) {
        try {
          await db.command({
            replSetInitiate: { _id: set, members: [{ _id: 0, host }] },
          });
        } catch (e) {
          if (e.code !== 23) throw e;
        }
      }
      for (let i = 0; i < 150 && !hello.isWritablePrimary; i++) {
        await pause(200);
        hello = await db.command({ hello: 1 });
      }
      if (!hello.isWritablePrimary || hello.setName !== set)
        throw Error("Local database could not elect its primary.");
      // MongoDB only allows unauthenticated user provisioning before the first user exists.
      try {
        await db.command({
          createUser: auth.username,
          pwd: auth.password,
          roles: [
            { role: "userAdminAnyDatabase", db: "admin" },
            { role: "hostManager", db: "admin" },
          ],
        });
      } catch (e) {
        if (![13, 51003].includes(e.code)) throw e;
      }
    } finally {
      await initial.close();
    }
    const manager = await client({ auth });
    try {
      const app = manager.db(name);
      if (!(await app.command({ usersInfo: "localShop" })).users.length)
        await app.command({
          createUser: "localShop",
          pwd: secrets.database,
          roles: ["readWrite"],
        });
    } finally {
      await manager.close();
    }
    const user = await MongoClient.connect(appUri, {
      serverSelectionTimeoutMS: 10000,
    });
    try {
      const db = user.db();
      const users = db.collection("users");
      await users.createIndex({ email: 1 }, { unique: true });
      await db
        .collection("socialAccounts")
        .createIndex({ platform: 1, accountId: 1 }, { unique: true });
      await users.updateOne(
        { email: secrets.email },
        {
          $setOnInsert: {
            role: "admin",
            password: await hash(secrets.password, 12),
            createdAt: new Date(),
          },
        },
        { upsert: true },
      );
    } finally {
      await user.close();
    }
    return { uri: appUri, stop };
  } catch (e) {
    await stop();
    throw e;
  }
}
