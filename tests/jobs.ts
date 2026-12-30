import { db, Account, Job, Asset } from "../lib/db";
import { run } from "../lib/worker";
import { seal, open } from "../lib/graph";
import mongoose from "mongoose";
import assert from "node:assert/strict";
async function test() {
  assert.match(process.env.MONGODB_URI || "", /^mongodb:\/\/127\.0\.0\.1:/);
  await db();
  await Asset.create({
    url: "https://res.cloudinary.com/sample/image/upload/throttle/test.jpg",
    publicId: "throttle/test",
    width: 1000,
    height: 800,
    format: "jpg",
    bytes: 250000,
  });
  let token = seal("fake");
  assert.equal(open(token), "fake");
  let calls = 0;
  global.fetch = async (url, opts) => {
    if (opts?.method === "POST") {
      calls++;
      if (String(url).includes("bad"))
        return Response.json({ error: { code: 190 } }, { status: 400 });
      return Response.json({ id: "mock" });
    }
    return Response.json({});
  };
  for (let accountId of ["good", "bad", "future"]) {
    let a = await Account.create({
      platform: "Facebook",
      accountId,
      state: "Connected",
      token,
    });
    await Job.create({
      campaign: new mongoose.Types.ObjectId(),
      account: a._id,
      status: "SCHEDULED",
      next: new Date(Date.now() + (accountId === "future" ? 500000 : -1000)),
      platform: "Facebook",
      payload: { type: "Text", text: "mock" },
    });
  }
  await Promise.all([run(), run()]);
  assert.equal(calls, 2);
  for (const status of ["FAILED", "PUBLISHED", "SCHEDULED"])
    assert.equal(await Job.countDocuments({ status }), 1);
  assert.equal(await Account.countDocuments({ state: "Expired" }), 1);
  const retryAccount = await Account.findOne({ accountId: "good" });
  const delayed = await Job.create({
    campaign: new mongoose.Types.ObjectId(),
    account: retryAccount._id,
    status: "QUEUED",
    next: new Date(),
    platform: "Facebook",
    payload: { type: "Text", text: "MOCK" },
  });
  global.fetch = async () =>
    Response.json({ error: { code: 4 } }, { status: 429 });
  await run();
  const retry = await Job.findById(delayed._id);
  assert.equal(retry.status, "QUEUED");
  assert.equal(retry.attempts, 1);
  assert(retry.next > new Date());
  assert.equal(await run(), 0);
  await Job.updateOne(
    { _id: delayed._id },
    { status: "PUBLISHING", lockUntil: new Date(Date.now() - 3000) },
  );
  await run();
  assert.equal((await Job.findById(delayed._id)).status, "FAILED");
  const { Instagram, Threads } = await import("../lib/adapters");
  const seen: string[] = [];
  global.fetch = async (url, opts) => {
    let path = new URL(String(url)).pathname;
    seen.push(path);
    if (opts?.method !== "POST")
      return Response.json({ status: "FINISHED", status_code: "FINISHED" });
    return Response.json({
      id: path.endsWith("_publish") ? "test-result" : "container",
    });
  };
  assert.equal(
    (
      await Instagram("ig", "mock", {
        type: "Image",
        text: "hi",
        media: ["test-image"],
      })
    ).id,
    "test-result",
  );
  assert.equal(
    (await Threads("th", "mock", { type: "Text", text: "hi", media: [] })).id,
    "test-result",
  );
  assert(seen.some((s) => s.endsWith("/ig/media_publish")));
  assert(seen.some((s) => s.endsWith("/th/threads_publish")));
  console.log(
    "Mocked retries, stale lease handling, Instagram and Threads workflows passed",
  );
  await Job.deleteMany({
    account: { $in: await Account.find({ token }).distinct("_id") },
  });
  await Account.deleteMany({ token });
  console.log(
    "Mocked provider isolation, expiry, concurrent claims and future scheduling passed",
  );
}
test().finally(() => mongoose.disconnect());
