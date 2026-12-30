"use client";
import { useState } from "react";
import { change, generate } from "./actions";
import { types, valid } from "../../lib/rules";
import Media from "./media";
export function Controls({ id, action }: any) {
  return (
    <button
      onClick={() =>
        confirm(
          action === "retry"
            ? "Verify no post exists before retrying. Queue again?"
            : action === "disconnect"
              ? "Disconnect this destination and cancel its queued and scheduled posts? Work already in progress may finish."
              : action + "?",
        ) && change(action, id)
      }
    >
      {action}
    </button>
  );
}
export function Composer({ accounts, list }: any) {
  const [bikeId, bike] = useState(""),
    [selected, set] = useState<any>({}),
    [title, name] = useState(""),
    [when, date] = useState(""),
    [error, msg] = useState(""),
    [busy, lock] = useState(false);
  const [uploads, count] = useState(0);
  async function submit(mode: string) {
    let targets = Object.values(selected).map((p: any) => ({
      ...p,
      media: p.images.map((m: any) => m.url),
    }));
    if (
      targets.some((p: any) =>
        p.media.some((url: string) => url.startsWith("/")),
      )
    )
      return msg(
        "The selected media is private to this PC. Configure Cloudinary, restart and upload it again for publishing.",
      );
    if (!targets.length || !title || !targets.every(valid))
      return msg(
        "Choose destinations, enter a title and check text, links and media counts.",
      );
    if (
      mode !== "DRAFT" &&
      !confirm(
        "Approve all previews and " +
          (mode === "QUEUED" ? "publish now" : "schedule in WIB") +
          "?",
      )
    )
      return;
    lock(true);
    try {
      await change("campaign", "", { title, bikeId, when, mode, targets });
      location.assign("/admin?tab=history");
    } catch {
      msg(
        "Check the schedule and destination settings. Review history before resubmitting.",
      );
      lock(false);
    }
  }
  return (
    <>
      <div className="panel">
        <input
          placeholder="Campaign title"
          value={title}
          onChange={(e) => name(e.target.value)}
        />
        <p>Select stock for Indonesian copy</p>
        <select value={bikeId} onChange={(e) => bike(e.target.value)}>
          <option value="">Choose motorcycle</option>
          {list
            .filter((b: any) => b.status === "AVAILABLE")
            .map((b: any) => (
              <option key={b._id} value={b._id}>
                {b.brand} {b.model} {b.year}
              </option>
            ))}
        </select>
      </div>
      {!accounts.length && <a href="?tab=accounts">Connect accounts first →</a>}
      {accounts.map((a: any) => {
        let id = a._id,
          p = selected[id],
          platform = a.platform;
        function patch(data: any) {
          set((old: any) => ({ ...old, [id]: { ...old[id], ...data } }));
        }
        return (
          <article className="panel" key={id}>
            <label>
              <input
                type="checkbox"
                checked={!!p}
                onChange={() => {
                  if (p) {
                    let copy = { ...selected };
                    delete copy[id];
                    set(copy);
                  } else
                    patch({
                      account: id,
                      platform,
                      type: types[platform][0],
                      text: "",
                      images: [],
                      link: "",
                    });
                }}
              />{" "}
              {platform} / {a.name}
            </label>
            {p && (
              <>
                <select
                  aria-label={a.name + " post type"}
                  value={p.type}
                  onChange={(e) =>
                    patch({ type: e.target.value, images: [], link: "" })
                  }
                >
                  {types[platform].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
                <textarea
                  value={p.text}
                  maxLength={platform === "Threads" ? 500 : 2200}
                  placeholder="Caption, message or text with hashtags"
                  onChange={(e) => patch({ text: e.target.value })}
                />
                <p>
                  {p.text.length} / {platform === "Threads" ? 500 : 2200}{" "}
                  characters
                </p>
                <button
                  disabled={!bikeId || p.generating}
                  onClick={async () => {
                    patch({ generating: true });
                    try {
                      let text = await generate(bikeId, platform);
                      if (!text) throw Error();
                      patch({ text });
                      msg("");
                    } catch {
                      msg(
                        "Generation unavailable. Check provider and selected stock.",
                      );
                    } finally {
                      patch({ generating: false });
                    }
                  }}
                >
                  {p.generating
                    ? "Generating…"
                    : p.text
                      ? "Regenerate"
                      : "Generate caption"}
                </button>
                {platform === "Instagram" ? (
                  <input
                    placeholder="Location ID (optional)"
                    onChange={(e) => patch({ location: e.target.value })}
                  />
                ) : (
                  ["Link", "Text"].includes(p.type) && (
                    <input
                      placeholder="https://…"
                      value={p.link}
                      onChange={(e) => patch({ link: e.target.value })}
                    />
                  )
                )}
                {!["Text", "Link"].includes(p.type) && (
                  <>
                    <p>
                      {p.type === "Carousel" ? "2–10 images" : "One file"} · 4
                      MB maximum each. MP4 videos 3–90 s, at least 540 px wide.
                      Reels 9:16. Instagram photos at least 320 px wide, aspect
                      ratio 0.8–1.91.
                    </p>
                    <Media
                      onBusy={(v: boolean) => count((n) => n + (v ? 1 : -1))}
                      images={p.images}
                      set={(images: any) => patch({ images })}
                      video={["Reel", "Video"].includes(p.type)}
                    />
                    {!["Reel", "Video"].includes(p.type) && bikeId && (
                      <button
                        onClick={() =>
                          patch({
                            images: list
                              .find((b: any) => b._id === bikeId)
                              .images.slice(0, p.type === "Carousel" ? 10 : 1),
                          })
                        }
                      >
                        Use stock photos
                      </button>
                    )}
                  </>
                )}
                <h4>Preview / {p.type}</h4>
                <pre>
                  {p.text} {p.link}
                </pre>
              </>
            )}
          </article>
        );
      })}
      <label>
        Schedule in Asia/Jakarta
        <input
          type="datetime-local"
          value={when}
          onChange={(e) => date(e.target.value)}
        />
      </label>
      <div className="row">
        {["Save draft", "Schedule", "Publish now"].map((v, i) => (
          <button
            key={v}
            disabled={
              busy ||
              uploads > 0 ||
              !Object.keys(selected).length ||
              Object.values(selected).some((o: any) => o.generating) ||
              (i === 1 && !when)
            }
            onClick={() => submit(["DRAFT", "SCHEDULED", "QUEUED"][i])}
          >
            {v}
          </button>
        ))}
      </div>
      <p className="error">{error}</p>
    </>
  );
}
const local = (v: string) =>
  v ? new Date(Date.parse(v) + 25200000).toISOString().slice(0, 16) : "";
export function History({ jobs }: any) {
  let [q, set] = useState<any>({});
  if (!jobs.length)
    return (
      <div className="panel">
        No campaigns yet.{" "}
        <a className="textlink" href="?tab=social">
          Create a campaign →
        </a>
      </div>
    );
  let rows = jobs.map((j: any) => ({ ...j, type: j.payload.type }));
  return (
    <>
      <div className="grid">
        {["platform", "name", "type", "status", "campaign"].map((k) => (
          <select key={k} onChange={(e) => set({ ...q, [k]: e.target.value })}>
            <option value="">All {k}</option>
            {Array.from(new Set<string>(rows.map((j: any) => j[k]))).map(
              (v) => (
                <option value={v} key={v}>
                  {k === "campaign"
                    ? rows.find((j: any) => j.campaign === v)?.title +
                      " · " +
                      v.slice(-6)
                    : v}
                </option>
              ),
            )}
          </select>
        ))}
        {["from", "to"].map((k) => (
          <label key={k}>
            {k}
            <input
              type="date"
              onChange={(e) => set({ ...q, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      {rows
        .filter((j: any) =>
          Object.keys(q).every(
            (k) =>
              !q[k] ||
              (k === "from"
                ? local(j.scheduledAt).slice(0, 10) >= q[k]
                : k === "to"
                  ? local(j.scheduledAt).slice(0, 10) <= q[k]
                  : j[k] === q[k]),
          ),
        )
        .map((j: any) => (
          <article className="panel" key={j._id}>
            <h3>
              {j.title} · {j.platform} / {j.name} · {j.status}
            </h3>
            <small>
              {j.type} ·{" "}
              {j.status === "DRAFT"
                ? "Unscheduled"
                : local(j.scheduledAt) + " WIB"}{" "}
              · Attempts {j.attempts}
            </small>
            {j.payload.media[0]?.includes("/image/") && (
              <img src={j.payload.media[0]} width="110" alt="" />
            )}
            <pre>{j.payload.text}</pre>
            <p>
              {j.error}{" "}
              {j.publishedAt && "Published " + local(j.publishedAt) + " WIB"}{" "}
              {j.url && (
                <a href={j.url} target="_blank" rel="noreferrer">
                  Open post ↗
                </a>
              )}
            </p>
            <details>
              <summary>Details</summary>
              <pre>{JSON.stringify(j, null, 2)}</pre>
            </details>
            {["DRAFT", "SCHEDULED"].includes(j.status) && (
              <form
                action={async (f) => {
                  if (confirm("Approve and schedule?"))
                    await change("edit", j._id, Object.fromEntries(f));
                }}
              >
                <textarea name="text" defaultValue={j.payload.text} />
                <input
                  required
                  type="datetime-local"
                  name="when"
                  defaultValue={local(j.scheduledAt)}
                />
                <button>Update & schedule</button>
              </form>
            )}
            {["DRAFT", "SCHEDULED", "QUEUED"].includes(j.status) && (
              <Controls action="cancel" id={j._id} />
            )}
            {j.status === "FAILED" && <Controls action="retry" id={j._id} />}
          </article>
        ))}
    </>
  );
}
