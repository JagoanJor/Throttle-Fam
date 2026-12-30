import { localHome, localSettings } from "../../lib/local";
import { LocalCallback, LocalApp } from "./local-settings";
import { verifyConnection } from "./actions";
import {
  AtSign,
  Camera,
  Flag,
  Plus,
  ArrowUpRight,
  Link2,
  CheckCircle,
} from "lucide-react";
import { config, providerKeys, providers } from "../../lib/connections";
import { Controls } from "./social";
import { Callback, SetupLink } from "./callback";
const icons = { meta: Flag, instagram: Camera, threads: AtSign };
const description = {
  instagram: "Sign in directly with an Instagram Business or Creator account.",
  meta: "Choose the Facebook Pages you manage. Personal profiles cannot publish here.",
  threads: "Authorize a Threads profile. Repeat to connect more profiles.",
};
const notices: Record<string, string> = {
  saved: "Settings saved on this PC. You can continue without restarting.",
  badurl:
    "Use your exact HTTPS address with no path, query or login. Threads requires a hostname other than localhost.",
  badapp: "Check the numeric app ID and app secret in the Meta App Dashboard.",
  storage:
    "Local settings could not be saved. Check access to your private data folder.",
  verified: "Profile verified with Meta. No post was sent.",
  revoked: "This account needs authorization. Use Reconnect to restore access.",
  checkfailed:
    "Profile check failed. Check internet access and app permissions, then retry.",
  connected:
    "Authorization complete. Review the destinations below before posting.",
  noinstagram:
    "Facebook connected. No linked professional Instagram account was returned. Try Instagram Login or check the Page link.",
  empty:
    "No manageable Pages were returned. Check Page access and authorize at least one Page.",
  setup: "Complete the required settings before connecting.",
  expired:
    "The sign-in request expired or could not be verified. Start again from this page.",
  cancelled: "Authorization was cancelled. You can retry when ready.",
  failed:
    "The provider or database could not complete the connection. Check permissions, app credentials, callback and database access.",
  limit: "Too many requests. Wait a minute and try again.",
  domain:
    "Start again on this domain so the callback can reach the same login session.",
};
function time(iso: string) {
  return (
    new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    }).format(new Date(iso)) + " WIB"
  );
}
export default function Connections({
  accounts,
  notice,
}: {
  accounts: any[];
  notice?: string;
}) {
  const local = !!localHome();
  const settings = localSettings();
  const message =
    notice && Object.hasOwn(notices, notice) ? notices[notice] : "";
  return (
    <div className="connections">
      {message && (
        <p
          role="status"
          className={
            ["connected", "verified", "saved"].includes(notice || "")
              ? "success"
              : "status-note"
          }
        >
          {message}
        </p>
      )}
      <p className="sub">
        Connect a publishing destination. Signing in won’t publish anything.
      </p>
      {local && (
        <LocalCallback
          origin={settings.origin || process.env.LOCAL_CALLBACK_ORIGIN || ""}
        />
      )}
      <div className="provider-grid">
        {providerKeys.map((key) => {
          const { title, prefix, scope } = providers[key],
            Icon = icons[key];
          const { ready, missing, redirect_uri, host, client_id } = config(key);
          return (
            <article id={"card-" + key} key={key} className="panel provider">
              <div className="provider-title">
                <span className={"icon " + key}>
                  <Icon size={21} />
                </span>
                <h3>{title}</h3>
              </div>
              <p>{description[key]}</p>
              {ready ? (
                <a className="btn" href={"/api/oauth/" + key}>
                  <Plus size={17} /> Connect{" "}
                  {key === "meta" ? "Facebook" : title}
                </a>
              ) : (
                <SetupLink
                  id={"setup-" + key}
                  title={key === "meta" ? "Facebook" : title}
                />
              )}
              {key === "meta" && ready && (
                <a className="linked" href="/api/oauth/meta?linked=1">
                  Include linked Instagram accounts ↗
                </a>
              )}
              <details
                className="connection-setup"
                id={"setup-" + key}
                open={!ready}
              >
                <summary>
                  {ready
                    ? local
                      ? "App credentials and callback"
                      : "Callback and permissions"
                    : "Required settings"}
                </summary>
                {local ? (
                  <>
                    {!host && (
                      <p>
                        Save the HTTPS address above to get the callback URL.
                      </p>
                    )}
                    {host && (
                      <>
                        <p>Register this exact callback in Meta.</p>
                        <Callback url={redirect_uri} />
                      </>
                    )}
                    <LocalApp
                      provider={key}
                      id={client_id}
                      title={key === "meta" ? "Facebook" : title}
                    />
                  </>
                ) : (
                  <>
                    {!!missing.length && (
                      <>
                        <p>Set these server variables and restart your app.</p>
                        <ul>
                          {missing.map((v) => (
                            <li key={v}>
                              <code>{v}</code>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                    <p>
                      Register the exact callback in Meta
                      {host ? "" : ", replacing the example domain"}.
                    </p>
                    {host ? (
                      <Callback url={redirect_uri} />
                    ) : (
                      <code>{redirect_uri}</code>
                    )}
                  </>
                )}
                <p>
                  Use the {prefix} app ID and secret for this sign-in method.
                  Request these permissions.
                </p>
                <code>{scope.split(",").join(", ")}</code>
                {key === "meta" && (
                  <p>
                    To include linked Instagram accounts, also request{" "}
                    <code>instagram_basic</code> and{" "}
                    <code>instagram_content_publish</code>.
                  </p>
                )}
                <a
                  className="linked"
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://developers.facebook.com/apps/"
                >
                  Meta App Dashboard <ArrowUpRight size={14} />
                </a>
              </details>
            </article>
          );
        })}
      </div>
      <div className="bar">
        <h3>Publishing destinations</h3>
        <a href="?tab=social" className="textlink">
          Composer <ArrowUpRight size={16} />
        </a>
      </div>
      {!accounts.length && (
        <div className="panel blank">
          <Link2 size={26} />
          <p>No accounts connected yet.</p>
        </div>
      )}
      {accounts.map((a) => {
        const state =
          a.state === "Connected" &&
          a.expires &&
          Date.parse(a.expires) <= Date.now()
            ? "Expired"
            : a.state;
        const key =
          a.provider || (a.platform === "Threads" ? "threads" : "meta");
        const ready = providerKeys.includes(key) && config(key).ready;
        const url =
          "/api/oauth/" +
          key +
          (key === "meta" && a.platform === "Instagram" ? "?linked=1" : "");
        return (
          <article className="panel destination" key={a._id}>
            <div className="bar">
              <h3>
                {a.platform} · {a.name}
              </h3>
              <span className={state === "Connected" ? "healthy" : "inactive"}>
                {state === "Connected" && <CheckCircle size={15} />} {state}
              </span>
            </div>
            <small>Account ID {a.accountId}</small>
            <p>
              Last connected {time(a.lastConnectedAt)}
              <br />
              Token expiry {a.expires ? time(a.expires) : "not supplied"}
              {a.checkedAt && (
                <>
                  <br />
                  Profile verified {time(a.checkedAt)}
                </>
              )}
            </p>
            <div className="row">
              {ready && (
                <a className="btn outline" href={url}>
                  Reconnect
                </a>
              )}
              {state === "Connected" && (
                <form action={verifyConnection}>
                  <input type="hidden" name="id" value={a._id} />
                  <button type="submit" className="outline">
                    Check connection
                  </button>
                </form>
              )}
              {state !== "Disconnected" && (
                <Controls action="disconnect" id={a._id} />
              )}
            </div>
          </article>
        );
      })}
      <p className="sub">
        For public contact links, go to{" "}
        <a className="textlink" href="?tab=settings">
          Website Settings
        </a>
        .
      </p>
    </div>
  );
}
