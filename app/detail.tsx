import { fields, money } from "../lib/rules";
import Gallery from "./gallery";
import { Cards } from "./cards";
import { HeartButton } from "./chrome";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
const names: Record<string, string> = {
  engine: "Engine capacity",
  plate: "Plate number",
  STNK: "STNK expiry",
  BPKB: "BPKB status",
  tax: "Tax status",
};
export function BikeDetails({ list, b }: any) {
  return (
    <main>
      <a className="textlink back" href="/catalog">
        <ArrowLeft size={17} />
        Back to catalog
      </a>
      <div className="detail">
        <Gallery bike={b} />
        <article className="panel specs">
          <div className="make">
            {b.brand} · {b.year}
          </div>
          <h2>
            {b.model} {b.variant}
          </h2>
          <h4>{money(b.price)}</h4>
          <div className="row">
            {b.status === "AVAILABLE" ? (
              <a className="btn" href={"/contact?bike=" + b._id}>
                Contact seller <ArrowUpRight size={18} />
              </a>
            ) : (
              <b className="soldnote">Sold</b>
            )}
            <HeartButton id={b._id} label />
          </div>
          <dl>
            {fields
              .slice(5)
              .filter((k) => k !== "description" && b[k] != null && b[k] !== "")
              .map((k) => (
                <div key={k}>
                  <dt>{names[k] || k}</dt>
                  <dd>
                    {b[k]}{" "}
                    {k === "engine" && Number(b[k])
                      ? "cc"
                      : k === "mileage"
                        ? "km"
                        : ""}
                  </dd>
                </div>
              ))}
          </dl>
          {b.description && <p>{b.description}</p>}
        </article>
      </div>
      {list.length > 1 && (
        <>
          <h2>More motorcycles</h2>
          <Cards list={list.filter((a: any) => a._id !== b._id).slice(0, 4)} />
        </>
      )}
    </main>
  );
}
