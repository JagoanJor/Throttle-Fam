import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { db, User, limit } from "./db";
import { adminEnabled } from "./hosting";
import { redirect } from "next/navigation";
export const { auth, handlers, signIn, signOut } = NextAuth({
  pages: { signIn: "/login" },
  session: { maxAge: 28800 },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(c) {
        if (!adminEnabled()) return null;
        if (typeof c.email !== "string" || typeof c.password !== "string")
          return null;
        await db();
        let email = c.email.trim().toLowerCase();
        if (!(await limit("login:" + email, 6)) || !(await limit("global", 60)))
          return null;
        let u = await User.findOne({ email, role: "admin" });
        return u && (await compare(c.password, u.password))
          ? { id: String(u._id), email }
          : null;
      },
    }),
  ],
});
export async function admin(accounts = false) {
  if (!adminEnabled()) redirect("/");
  let email = (await auth())?.user?.email;
  if (!email) redirect(accounts ? "/login?next=accounts" : "/login");
  await db();
  if (!(await User.exists({ email, role: "admin" }))) redirect("/login");
  return email;
}
