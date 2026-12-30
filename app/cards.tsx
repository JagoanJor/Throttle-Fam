import { money } from "../lib/rules";
import {
  ArrowRight,
  ArrowUpRight,
  Gauge,
  Settings2,
  MessageCircle,
} from "lucide-react";
import { HeartButton } from "./chrome";
import { Hero } from "./hero";
export function Cards({
  list,
  empty = "No matching bikes.",
}: {
  list: any[];
  empty?: string;
}) {
  return list.length ? (
    <div className="cards">
      {list.map((b) => (
        <div className="card" key={b._id}>
          <a href={"/motorcycle/" + b._id}>
            <figure>
              <img
                src={b.images[0]?.url}
                loading="lazy"
                alt={b.brand + " " + b.model}
              />
              <strong className={b.status}>{b.status}</strong>
            </figure>
            <article>
              <div className="make">
                {b.brand} <span>·</span> {b.year}
              </div>
              <h3>
                {b.model} {b.variant}
              </h3>
              <div className="facts">
                <Gauge size={16} />
                {Number(b.mileage).toLocaleString("id-ID")} km{" "}
                <Settings2 size={16} />
                {b.transmission}
              </div>
              <div className="cost">
                {money(b.price)} <ArrowUpRight size={20} />
              </div>
            </article>
          </a>
          <HeartButton id={b._id} />
        </div>
      ))}
    </div>
  ) : (
    <div className="panel blank">
      <p>{empty}</p>
      <a className="textlink" href="/catalog">
        Browse catalog <ArrowRight size={17} />
      </a>
    </div>
  );
}
export function Social({ settings }: any) {
  const networks = ["Instagram", "Threads", "Facebook"];
  return (
    <div className="socials">
      {networks.map((k) =>
        settings[k] ? (
          <a
            href={settings[k]}
            key={k}
            target="_blank"
            rel="noopener noreferrer"
          >
            {k}
            <ArrowUpRight size={19} />
          </a>
        ) : null,
      )}
      {!networks.some((n) => settings[n]) && (
        <p>Instagram, Threads and Facebook links haven’t been added yet.</p>
      )}
    </div>
  );
}
export function Storefront({ list, settings }: any) {
  const featured = list.filter((b: any) => b.featured).slice(0, 6);
  return (
    <>
      <Hero />
      <main className="front">
        {featured.length > 0 && (
          <>
            <div className="bar">
              <h2>Featured bikes</h2>
              <a className="textlink" href="/catalog">
                View all bikes <ArrowRight size={18} />
              </a>
            </div>
            <Cards list={featured} />
          </>
        )}
        <div className="bar">
          <h2>Recently added</h2>
        </div>
        <Cards list={list.slice(0, 4)} empty="New listings will appear here." />
        <section className="about">
          <img src="/0.jpg" alt="Rider on an open road" loading="lazy" />
          <div>
            <h2>About Throttle Fam</h2>
            <p>
              We sell pre-owned motorcycles in Indonesia. Check mileage,
              registration and condition, then reach out to arrange a viewing.
            </p>
            <Social settings={settings} />
          </div>
        </section>
      </main>
    </>
  );
}
export function ContactView({ settings, bike }: any) {
  return (
    <main className="contactpage">
      <div className="panel">
        <img src="/logo.webp" alt="Throttle Fam" />
        <div>
          <h2>Contact us</h2>
          <p>
            {bike
              ? "Ask about the " +
                bike.year +
                " " +
                bike.brand +
                " " +
                bike.model +
                " or arrange a viewing."
              : "Questions about a bike? Reach the team on social media."}
          </p>
          <Social settings={settings} />
          <a className="textlink" href="/catalog">
            <MessageCircle size={16} /> Back to catalog
          </a>
        </div>
      </div>
    </main>
  );
}
