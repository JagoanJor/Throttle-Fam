import Connections from "./connections";
import { MenuList } from "./menu";
import { localHome } from "../../lib/local";
import { useDisk } from "../../lib/media";
import { redirect } from "next/navigation";
export const maxDuration = 240;
import { admin, signOut } from "../../lib/auth";
import { Bike, Account, Job, Setting, plain } from "../../lib/db";
import Stock from "./stock";
import { Composer, History } from "./social";
import { change } from "./actions";
const menus = {
  dashboard: "Dashboard",
  stock: "Motorcycle Stock",
  social: "Social Media Automation",
  accounts: "Connected Accounts",
  history: "Publishing History",
  settings: "Website Settings",
};
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<any>;
}) {
  let { tab = "dashboard", notice } = await searchParams;
  await admin(tab === "accounts");
  if (!Object.hasOwn(menus, tab)) redirect("/admin");
  let [list, accounts, jobs, settings] = plain(
    await Promise.all([
      ["dashboard", "stock", "social"].includes(tab)
        ? Bike.find().sort({ createdAt: -1 }).lean()
        : [],
      ["dashboard", "accounts", "social"].includes(tab)
        ? Account.find().select("-token").lean()
        : [],
      tab === "history"
        ? Job.find().sort({ createdAt: -1 }).lean()
        : tab === "dashboard"
          ? Job.find().select("status").lean()
          : [],
      Setting.findById("site").lean() || {},
    ]),
  );
  settings ||= {};
  return (
    <div className="desk">
      <MenuList menus={menus} tab={tab}>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/" });
          }}
        >
          <button>Log out</button>
        </form>
      </MenuList>
      <section>
        <div className="bar">
          <h2>{menus[tab as keyof typeof menus]}</h2>
          {tab === "dashboard" && (
            <a className="textlink" href="?tab=stock">
              Manage stock →
            </a>
          )}
        </div>
        {!!localHome() && tab === "social" && (
          <p className="status-note">
            Local shop. Publishing sends real posts.{" "}
            {process.env.TF_LOCAL_SCHEDULER === "1"
              ? "Scheduled posts run while the app is open."
              : "Use a separate scheduler for timed posts."}{" "}
            {useDisk()
              ? "For media posts, set up Cloudinary in .env and upload public media. Local photos stay private."
              : ""}
          </p>
        )}
        {tab === "dashboard" && (
          <>
            <div className="grid">
              {Object.entries({
                Motorcycles: list.length,
                Available: list.filter((b: any) => b.status === "AVAILABLE")
                  .length,
                Sold: list.filter((b: any) => b.status === "SOLD").length,
                Connected: accounts.filter(
                  (a: any) =>
                    a.state === "Connected" &&
                    (!a.expires || Date.parse(a.expires) > Date.now()),
                ).length,
                ...Object.fromEntries(
                  ["PUBLISHED", "SCHEDULED", "FAILED"].map((k) => [
                    k,
                    jobs.filter((j: any) => j.status === k).length,
                  ]),
                ),
              }).map(([k, v]) => (
                <a
                  href={
                    k === "Connected"
                      ? "?tab=accounts"
                      : ["PUBLISHED", "SCHEDULED", "FAILED"].includes(k)
                        ? "?tab=history"
                        : "?tab=stock"
                  }
                  className="panel stat"
                  key={k}
                >
                  {k}
                  <h3>{Number(v)}</h3>
                </a>
              ))}
            </div>
            {["Recent stock", "Recently sold"].map((k, i) => (
              <article className="panel" key={k}>
                <h3>{k}</h3>
                {(i
                  ? list
                      .filter((b: any) => b.soldAt)
                      .sort((a: any, b: any) =>
                        b.soldAt.localeCompare(a.soldAt),
                      )
                  : list
                )
                  .slice(0, 5)
                  .map((b: any) => (
                    <div className="latest" key={b._id}>
                      <img src={b.images[0].url} alt="" />
                      {b.brand} {b.model}
                      <small>{b.status}</small>
                    </div>
                  ))}
              </article>
            ))}
          </>
        )}
        {tab === "stock" && <Stock list={list} />}
        {tab === "accounts" && (
          <Connections
            accounts={accounts}
            notice={typeof notice === "string" ? notice : undefined}
          />
        )}
        {tab === "social" && (
          <Composer
            accounts={accounts.filter(
              (a: any) =>
                a.state === "Connected" &&
                (!a.expires || Date.parse(a.expires) > Date.now()),
            )}
            list={list}
          />
        )}
        {tab === "history" && <History jobs={jobs} />}
        {tab === "settings" && (
          <form
            className="panel"
            action={async (f) => {
              "use server";
              await change("settings", "", Object.fromEntries(f));
            }}
          >
            <label>
              Catalog visibility
              <select name="visibility" defaultValue={settings.visibility}>
                <option value="">All</option>
                <option>AVAILABLE</option>
                <option>SOLD</option>
              </select>
            </label>
            {["Instagram", "Threads", "Facebook"].map((k) => (
              <p key={k}>
                <label>
                  {k}
                  <input
                    type="url"
                    name={k}
                    defaultValue={settings[k]}
                    placeholder="https://"
                  />
                </label>
              </p>
            ))}
            <button>Save settings</button>
          </form>
        )}
      </section>
    </div>
  );
}
