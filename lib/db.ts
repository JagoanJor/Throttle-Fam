import mongoose, { Schema } from "mongoose";
import { fields } from "./rules";
export async function db() {
  if (!process.env.MONGODB_URI) throw Error("Configure MongoDB");
  if (mongoose.connection.readyState === 1) return;
  await mongoose.connect(process.env.MONGODB_URI, {
    maxPoolSize: 5,
    serverSelectionTimeoutMS: 6000,
  });
}
const required = { type: String, required: true };
function model(name: string, fields: any, index?: any): any {
  const schema = new Schema(fields, { timestamps: true, collection: name });
  if (index) schema.index(index, { unique: true });
  return mongoose.models[name] || mongoose.model(name, schema);
}
export const Bike = model("motorcycles", {
  ...Object.fromEntries(fields.map((f) => [f, String])),
  brand: required,
  model: required,
  price: { type: Number, min: 1, required: true },
  year: Number,
  mileage: Number,
  images: [{ id: String, url: String, _id: false }],
  featured: Boolean,
  status: { type: String, enum: ["AVAILABLE", "SOLD"], index: true },
  soldAt: Date,
});
export const User = model(
    "users",
    { email: required, password: required, role: required },
    { email: 1 },
  ),
  Setting = model("settings", {
    _id: String,
    Instagram: String,
    Threads: String,
    Facebook: String,
    visibility: String,
  }),
  Account = model(
    "socialAccounts",
    {
      platform: required,
      provider: { type: String, enum: ["instagram", "threads", "meta"] },
      accountId: required,
      name: String,
      token: { type: String, select: false },
      expires: Date,
      state: String,
      lastConnectedAt: Date,
      checkedAt: Date,
    },
    { platform: 1, accountId: 1 },
  ),
  Post = model("socialPosts", {
    title: required,
    createdBy: String,
    motorcycleId: String,
  }),
  Job = model(
    "publishingJobs",
    {
      campaign: { type: Schema.Types.ObjectId, ref: "socialPosts" },
      title: String,
      account: { type: Schema.Types.ObjectId, ref: "socialAccounts" },
      name: String,
      platform: required,
      payload: Object,
      status: { type: String, index: true },
      scheduledAt: Date,
      next: { type: Date, index: true },
      attempts: { type: Number, default: 0 },
      lockUntil: Date,
      error: String,
      remote: String,
      url: String,
      publishedAt: Date,
      timezone: { type: String, default: "Asia/Jakarta" },
    },
    { campaign: 1, account: 1 },
  ),
  Log = model("publishingLogs", {
    actor: String,
    action: String,
    target: String,
  }),
  Limit = model("limits", {
    _id: String,
    n: Number,
    until: { type: Date, expires: 0 },
  });
export async function limit(key: string, n: number) {
  let row = await Limit.findByIdAndUpdate(
    key + Math.floor(Date.now() / 60000),
    { $inc: { n: 1 }, until: new Date(Date.now() + 120000) },
    { upsert: true, returnDocument: "after" },
  );
  return row.n <= n;
}
export const plain = (v: any) => JSON.parse(JSON.stringify(v));
export async function inventory() {
  await db();
  let settings = plain((await Setting.findById("site").lean()) || {});
  return {
    settings,
    list: plain(
      await Bike.find(
        settings.visibility ? { status: settings.visibility } : {},
      )
        .sort({ createdAt: -1 })
        .lean(),
    ),
  };
}
export const Asset = model(
  "assets",
  {
    url: required,
    width: Number,
    height: Number,
    duration: Number,
    format: String,
    bytes: Number,
    publicId: String,
  },
  { url: 1 },
);
