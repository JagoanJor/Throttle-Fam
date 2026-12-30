"use client";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, Share2, X } from "lucide-react";
export default function Gallery({ bike: b }: any) {
  const [i, set] = useState(0),
    origin = useRef(0),
    ref = useRef<HTMLDialogElement>(null),
    url = b.images[i].url,
    n = b.images.length;
  const move = (by: number) => set((i) => (i + by + n) % n);
  const arrows = n > 1 && (
    <>
      <button
        aria-label="Previous photo"
        className="prev"
        onClick={() => move(-1)}
      >
        <ChevronLeft />
      </button>
      <button aria-label="Next photo" className="next" onClick={() => move(1)}>
        <ChevronRight />
      </button>
    </>
  );
  return (
    <div
      className="gallery"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") move(1);
        if (e.key === "ArrowLeft") move(-1);
      }}
      onTouchStart={(e) => (origin.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        let d = origin.current - e.changedTouches[0].clientX;
        if (Math.abs(d) > 45) move(Math.sign(d));
      }}
    >
      <figure>
        <img src={url} alt={b.model} onClick={() => ref.current?.showModal()} />
        <strong className={b.status}>{b.status}</strong>
        {arrows}
        <button
          aria-label="Full screen"
          className="expand"
          onClick={() => ref.current?.showModal()}
        >
          <Expand size={18} />
        </button>
      </figure>
      <div className="row">
        {n > 1 &&
          b.images.map((m: any, j: number) => (
            <button
              className="thumb"
              key={j}
              aria-pressed={i === j}
              onClick={() => set(j)}
            >
              <img width="70" src={m.url} alt={"View " + (j + 1)} />
            </button>
          ))}
        <button
          className="outline"
          onClick={() =>
            navigator.share
              ? navigator.share({ url: location.href }).catch(() => {})
              : prompt("Copy link", location.href)
          }
        >
          <Share2 size={16} />
          Share
        </button>
      </div>
      <dialog ref={ref}>
        <img src={url} alt={b.model} />
        {arrows}
        <button
          className="close"
          aria-label="Close"
          onClick={() => ref.current?.close()}
        >
          <X />
        </button>
      </dialog>
    </div>
  );
}
