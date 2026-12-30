"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { bike, fields, money } from "../../lib/rules";
import { change } from "./actions";
import Media from "./media";
export default function Stock({ list }: any) {
  const [uploading, busy] = useState(false);
  const [term, search] = useState("");
  let [item, edit] = useState<any>(),
    [images, set] = useState<any[]>([]),
    [error, msg] = useState(""),
    { register, handleSubmit, reset, formState } = useForm();
  function start(b: any) {
    reset(b);
    set(b.images || []);
    edit(b);
    msg("");
  }
  async function act(action: string, id: string, data?: any) {
    try {
      await change(action, id, data);
      edit(null);
      msg("");
    } catch {
      msg("Could not save. Check inputs, connection and image settings.");
    }
  }
  return (
    <>
      {item ? (
        <form
          className="panel"
          onSubmit={handleSubmit((f) => {
            let result = bike.safeParse({ ...f, images });
            if (!result.success)
              return msg(
                result.error.issues
                  .map((x) => x.path.join(".") + " " + x.message)
                  .join(", "),
              );
            return act("save", item._id || "", result.data);
          })}
        >
          <div className="grid">
            {fields.map((k) => (
              <label key={k}>
                {(
                  {
                    engine: "Engine (cc)",
                    mileage: "Mileage (km)",
                    price: "Price (Rp)",
                    STNK: "STNK expiry",
                    BPKB: "BPKB status",
                    plate: "Plate number",
                  } as Record<string, string>
                )[k] || k}
                {k === "description" ? (
                  <textarea {...register(k)} />
                ) : (
                  <input
                    type={
                      ["year", "price", "mileage"].includes(k)
                        ? "number"
                        : k === "STNK"
                          ? "date"
                          : "text"
                    }
                    {...register(k)}
                  />
                )}
              </label>
            ))}
            <select {...register("status")}>
              <option>AVAILABLE</option>
              <option>SOLD</option>
            </select>
            <label>
              <input type="checkbox" {...register("featured")} /> Featured
            </label>
          </div>
          <Media images={images} set={set} onBusy={busy} />
          <div className="row">
            <button disabled={formState.isSubmitting || uploading}>
              Save motorcycle
            </button>
            <button type="button" onClick={() => edit(null)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="toolbar">
            <input
              aria-label="Search stock"
              type="search"
              placeholder="Search brand, model or plate"
              value={term}
              onChange={(e) => search(e.target.value)}
            />
            <button
              style={{ whiteSpace: "nowrap" }}
              onClick={() => start({ featured: false, status: "AVAILABLE" })}
            >
              + Add motorcycle
            </button>
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {[
                    "Photo",
                    "Motorcycle",
                    "Price",
                    "Mileage",
                    "Status",
                    "Created",
                    "Actions",
                  ].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list
                  .filter((b: any) =>
                    [b.brand, b.model, b.plate]
                      .join(" ")
                      .toLowerCase()
                      .includes(term.toLowerCase()),
                  )
                  .map((b: any) => (
                    <tr key={b._id}>
                      <td>
                        <img src={b.images[0].url} alt="" />
                      </td>
                      <td>
                        {b.brand} {b.model} {b.year}
                      </td>
                      <td>{money(b.price)}</td>
                      <td>{b.mileage}</td>
                      <td>{b.status}</td>
                      <td>{b.createdAt.slice(0, 10)}</td>
                      <td>
                        <div className="row">
                          <a href={"/motorcycle/" + b._id}>View</a>
                          <button className="outline" onClick={() => start(b)}>
                            Edit
                          </button>
                          <button
                            className="outline"
                            onClick={() => act("toggle", b._id)}
                          >
                            Mark {b.status === "SOLD" ? "available" : "sold"}
                          </button>
                          <button
                            onClick={() =>
                              confirm("Delete listing and unused images?") &&
                              act("delete", b._id)
                            }
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p className="error">{error}</p>
    </>
  );
}
