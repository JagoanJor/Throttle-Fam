"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
function upload(file: File, progress: (n: number) => void): Promise<any> {
  return new Promise((resolve, reject) => {
    const req = new XMLHttpRequest(),
      body = new FormData();
    body.append("file", file);
    req.open("POST", "/api/upload");
    req.responseType = "json";
    req.timeout = 90000;
    req.upload.onprogress = (e) => {
      if (e.lengthComputable) progress(Math.round((e.loaded * 100) / e.total));
    };
    req.onload = () =>
      req.status === 200 && req.response?.id
        ? resolve(req.response)
        : reject(new Error("Upload failed"));
    req.onerror = req.ontimeout = () => reject(new Error("Connection lost"));
    req.send(body);
  });
}
export default function Media({ images, set, video = false, onBusy }: any) {
  const [note, message] = useState(""),
    [percent, progress] = useState(0),
    [busy, lock] = useState(false);
  function move(from: number, to: number) {
    const next = images.slice();
    const [file] = next.splice(from, 1);
    next.splice(to, 0, file);
    set(next);
  }
  return (
    <fieldset className="uploader" disabled={busy}>
      <div className="row">
        {images.map((m: any, i: number) => (
          <div className="asset" key={m.id}>
            {m.url.includes("/video/") ? (
              <video controls width="190" src={m.url} />
            ) : (
              <img src={m.url} alt={"Photo " + (i + 1)} />
            )}
            <div className="row">
              <button
                type="button"
                className="outline"
                aria-label="Move earlier"
                disabled={!i}
                onClick={() => move(i, i - 1)}
              >
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                className="outline"
                disabled={!i}
                onClick={() => move(i, 0)}
              >
                {i ? "Set primary" : "Primary"}
              </button>
              <button
                type="button"
                className="outline"
                aria-label="Move later"
                disabled={i === images.length - 1}
                onClick={() => move(i, i + 1)}
              >
                <ChevronRight size={15} />
              </button>
              <button
                type="button"
                aria-label="Remove"
                onClick={() => set(images.filter((x: any) => x !== m))}
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))}
      </div>
      <label>
        {video ? "Choose MP4" : "Add photos"} · 4 MB per file
        <input
          type="file"
          multiple={!video}
          accept={video ? "video/mp4" : "image/jpeg,image/png,image/webp"}
          onChange={async (e) => {
            let all = video ? [] : [...images],
              files = Array.from(e.target.files || []);
            e.target.value = "";
            if (
              files.some((f) => f.size > 4000000) ||
              all.length + files.length > 20
            )
              return message("Choose up to 20 files of 4 MB each.");
            lock(true);
            onBusy?.(true);
            try {
              for (const [i, f] of files.entries()) {
                progress(0);
                message(
                  "Uploading " +
                    (i + 1) +
                    " of " +
                    files.length +
                    " · " +
                    f.name,
                );
                all.push(await upload(f, progress));
                set([...all]);
              }
              message("");
            } catch {
              message(
                "Upload failed. Check the file format, credentials and connection.",
              );
            } finally {
              lock(false);
              onBusy?.(false);
            }
          }}
        />
      </label>
      {busy && <progress max={100} value={percent} />}
      <div role="status">{note}</div>
    </fieldset>
  );
}
