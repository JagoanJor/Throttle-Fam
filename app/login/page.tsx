import { adminEnabled } from "../../lib/hosting";
import { signIn } from "../../lib/auth";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<any>;
}) {
  if (!adminEnabled()) redirect("/");
  const accounts = (await searchParams).next === "accounts";
  return (
    <main style={{ maxWidth: 460 }}>
      <h2>Dealer login</h2>
      <form
        className="panel"
        action={async (f) => {
          "use server";
          try {
            await signIn("credentials", {
              email: f.get("email"),
              password: f.get("password"),
              redirectTo: accounts ? "/admin?tab=accounts" : "/admin",
            });
          } catch (e) {
            if (e instanceof AuthError)
              redirect(
                accounts ? "/login?error=1&next=accounts" : "/login?error=1",
              );
            throw e;
          }
        }}
      >
        <label>
          Email
          <input name="email" type="email" required />
        </label>
        <label>
          Password
          <input name="password" type="password" required />
        </label>
        <p>
          {(await searchParams).error
            ? "Login failed. Check credentials or try later."
            : ""}
        </p>
        <button>Sign in</button>
      </form>
    </main>
  );
}
