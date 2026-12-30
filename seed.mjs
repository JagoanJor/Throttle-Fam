import mongoose from "mongoose";
import { hash } from "bcryptjs";
const { ADMIN_EMAIL, ADMIN_PASSWORD, MONGODB_URI } = process.env;
const email = ADMIN_EMAIL?.trim().toLowerCase();
if (
  !email ||
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
  !ADMIN_PASSWORD ||
  ADMIN_PASSWORD.length < 14 ||
  Buffer.byteLength(ADMIN_PASSWORD) > 72 ||
  !MONGODB_URI
)
  throw Error(
    "Set MONGODB_URI, ADMIN_EMAIL and a password of at least 14 characters and at most 72 UTF-8 bytes.",
  );
try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  const users = mongoose.connection.collection("users");
  await users.createIndex({ email: 1 }, { unique: true });
  const result = await users.updateOne(
    { email },
    {
      $setOnInsert: {
        email,
        password: await hash(ADMIN_PASSWORD, 12),
        role: "admin",
        createdAt: new Date(),
      },
    },
    { upsert: true },
  );
  if (!result.upsertedCount) {
    console.log(
      "This email already exists. The original password and role have been preserved.",
    );
    if (!(await users.findOne({ email, role: "admin" }))) process.exitCode = 1;
  }
} catch {
  console.error(
    "Could not create the administrator. Check Atlas network access, credentials, database name, unique emails and database user permissions.",
  );
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
