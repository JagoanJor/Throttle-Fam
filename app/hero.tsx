"use client";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useState } from "react";
import { Button } from "../components/ui/button";
export function Hero() {
  const [current, set] = useState(0);
  const photos = [
    ["/2.jpg", "Red Ducati in a parking garage"],
    ["/1.jpg", "Orange electric motorcycle against a tiled wall"],
    ["/5.jpg", "Green Kawasaki on a gravel path"],
  ];
  const move = (by: number) =>
    set((n) => (n + by + photos.length) % photos.length);
  return (
    <section className="hero" aria-label="Motorcycle showcase">
      <img
        className={"heroimage photo" + current}
        key={current}
        src={photos[current][0]}
        alt={photos[current][1]}
        fetchPriority="high"
      />
      <div className="shell">
        <div className="pitch">
          <div className="kicker">
            <span className="stripes" />
            PRE-OWNED MOTORCYCLES
          </div>
          <h1>
            Find your
            <br />
            <i>next ride.</i>
          </h1>
          <Button asChild>
            <a href="/catalog">
              Explore Catalog <ArrowRight size={20} />
            </a>
          </Button>
        </div>
        <div className="pager">
          <span aria-live="polite">0{current + 1}</span>
          <div>
            <b style={{ left: (current * 100) / 3 + "%" }} />
          </div>
          <span>03</span>
          <button aria-label="Previous slide" onClick={() => move(-1)}>
            <ArrowLeft size={20} />
          </button>
          <button aria-label="Next slide" onClick={() => move(1)}>
            <ArrowRight size={20} />
          </button>
        </div>
      </div>
    </section>
  );
}
