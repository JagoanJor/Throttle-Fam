import { Job, Account, Log, db } from "./db";
import { open, seal, graph, base } from "./graph";
import * as adapters from "./adapters";
import { backoff } from "./rules";
export async function accountAccess(a: any) {
  if (
    !a?.token ||
    a.state !== "Connected" ||
    (a.expires && a.expires <= new Date())
  )
    throw Error("Reconnect account");
  let token = open(a.token);
  const direct = a.platform === "Instagram" && a.provider === "instagram";
  if (
    (a.platform === "Threads" || direct) &&
    a.expires &&
    +a.expires < Date.now() + 604800000
  ) {
    let x = await graph(
      direct
        ? "https://graph.instagram.com/refresh_access_token"
        : "https://graph.threads.com/refresh_access_token",
      {
        grant_type: direct ? "ig_refresh_token" : "th_refresh_token",
        access_token: token,
      },
    );
    if (!x.access_token || !(x.expires_in > 0))
      throw Error("Reconnect account");
    token = x.access_token;
    const refreshed = await Account.updateOne(
      { _id: a._id, token: a.token, state: "Connected" },
      {
        token: seal(token),
        expires: new Date(Date.now() + 1000 * x.expires_in),
      },
    );
    if (!refreshed.matchedCount) throw Error("Account changed");
  }
  return { token, direct };
}
async function publish(j: any) {
  let a = await Account.findById(j.account).select("+token");
  let result: any;
  try {
    const { token, direct } = await accountAccess(a);
    let out = await adapters[a.platform as keyof typeof adapters](
      a.accountId,
      token,
      j.payload,
      direct,
    );
    let remote = out.post_id || out.id;
    if (!remote) throw Error("Verify provider result");
    result = {
      status: "PUBLISHED",
      remote,
      publishedAt: new Date(),
      error: "",
    };
    try {
      let field = a.platform === "Facebook" ? "permalink_url" : "permalink";
      result.url = (
        await graph(
          base(a.platform === "Threads", direct) + remote,
          { fields: field },
          token,
        )
      )[field];
    } catch {}
  } catch (e) {
    let msg =
      e instanceof Error &&
      /^(Reconnect account|Provider error \d+ \/ \d+|Processing timeout|Rate limited|Media rejected)$/.test(
        e.message,
      )
        ? e.message
        : "Check provider before retry";
    if (msg === "Reconnect account" && a)
      await Account.updateOne(
        { _id: a._id, state: "Connected", lastConnectedAt: a.lastConnectedAt },
        { state: "Expired" },
      );
    let retry =
      ["Rate limited", "Processing timeout"].includes(msg) && j.attempts < 4;
    result = {
      status: retry ? "QUEUED" : "FAILED",
      error: msg,
      next: new Date(Date.now() + backoff(j.attempts)),
    };
  }
  await Job.updateOne(
    { _id: j._id, status: "PUBLISHING", attempts: j.attempts },
    result,
  );
  await Log.create({ action: result.status, target: String(j._id) });
}
export async function run(campaign?: string) {
  await db();
  await Job.updateMany(
    { status: "PUBLISHING", lockUntil: { $lt: new Date() } },
    {
      status: "FAILED",
      error: "Lease expired. Verify on platform before retry.",
    },
  );
  const jobs = [];
  for (let i = 0; i < 4; i++) {
    let j = await Job.findOneAndUpdate(
      {
        ...(campaign ? { campaign } : {}),
        status: { $in: ["SCHEDULED", "QUEUED"] },
        next: { $lte: new Date() },
      },
      {
        $set: {
          status: "PUBLISHING",
          lockUntil: new Date(Date.now() + 300000),
        },
        $inc: { attempts: 1 },
      },
      { returnDocument: "after", sort: { next: 1 } },
    );
    if (!j) break;
    jobs.push(j);
  }
  await Promise.allSettled(jobs.map(publish));
  return jobs.length;
}
