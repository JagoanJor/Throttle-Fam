import { LockKeyhole, ExternalLink } from "lucide-react";
export function LocalCallback({ origin }: { origin: string }) {
  const tls = process.env.TF_LOCAL_TLS === "1";
  return (
    <section className="panel local-config">
      <div className="bar">
        <h3>Local connection setup</h3>
        <span className="healthy">
          <LockKeyhole size={14} /> Saved on this PC
        </span>
      </div>
      <p>
        Sign in on this computer. Only the callback listener on port <b>3081</b>{" "}
        needs HTTPS. Keep the dashboard on port <b>3080</b> private.
      </p>
      {tls ? (
        <p>
          Use the HTTPS hostname from your local certificate with port 3081.
        </p>
      ) : (
        <details open={!origin}>
          <summary>Get an HTTPS address with ngrok</summary>
          <p>
            After{" "}
            <a
              className="textlink"
              href="https://dashboard.ngrok.com/get-started/setup/windows"
              target="_blank"
              rel="noopener noreferrer"
            >
              setting up ngrok <ExternalLink size={12} />
            </a>
            , run this in another PowerShell window and leave it open during
            login.
          </p>
          <code>ngrok http 3081 --inspect=false</code>
          <p>
            The tunnel handles the sign-in redirect, including a temporary
            authorization code. For a private HTTPS hostname instead, see
            CONNECTED-ACCOUNTS.md.
          </p>
        </details>
      )}
      <form action="/api/local-setup" method="post">
        <input type="hidden" name="provider" value="callback" />
        <label>
          HTTPS address{" "}
          <input
            required
            name="origin"
            type="url"
            autoComplete="off"
            placeholder={
              tls
                ? "https://throttlefam.test:3081"
                : "https://your-address.ngrok.app"
            }
            defaultValue={origin}
          />
        </label>
        <button type="submit">Save address</button>
      </form>
      <p>
        Paste the address only. Register the full URL shown on each card in
        Meta, then save the matching app credentials.
      </p>
    </section>
  );
}
export function LocalApp({
  provider,
  id,
  title,
}: {
  provider: string;
  id: string;
  title: string;
}) {
  return (
    <form
      method="post"
      className="local-app"
      action="/api/local-setup"
      autoComplete="off"
    >
      <input type="hidden" name="provider" value={provider} />
      <label>
        {title} app ID
        <input
          name="appId"
          inputMode="numeric"
          pattern="[0-9]{5,32}"
          defaultValue={id}
          required
          autoComplete="off"
        />
      </label>
      <label>
        App secret
        <input
          name="secret"
          type="password"
          required
          minLength={8}
          maxLength={256}
          autoComplete="new-password"
          placeholder={id ? "Stored · enter to replace" : "Enter app secret"}
        />
      </label>
      <button type="submit" className="outline">
        {id ? "Replace credentials" : "Save credentials"}
      </button>
      <small>
        Encrypted on this computer. Enter the app secret from Meta, never your
        social account password.
      </small>
    </form>
  );
}
