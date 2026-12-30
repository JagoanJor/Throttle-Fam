"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowRight, Heart, Menu, Search, X, LockKeyhole } from "lucide-react";
const key = "tf-saved-v2";
let fallback: string | null = null;
function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener("saved", update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener("saved", update);
  };
}
function read() {
  try {
    return localStorage.getItem(key) || "";
  } catch {
    return fallback || "";
  }
}
export function useSaved() {
  return useSyncExternalStore(subscribe, read, () => "")
    .split(",")
    .filter(Boolean);
}
export function HeartButton({
  id,
  label = false,
}: {
  id: string;
  label?: boolean;
}) {
  const ids = useSaved(),
    on = ids.includes(id);
  function toggle() {
    fallback = (on ? ids.filter((x) => x !== id) : [...ids, id]).join(",");
    try {
      localStorage.setItem(key, fallback);
    } catch {}
    window.dispatchEvent(new Event("saved"));
  }
  return (
    <button
      type="button"
      className={"save " + (on ? "on" : "")}
      aria-pressed={on}
      aria-label={on ? "Remove from saved" : "Save bike"}
      onClick={toggle}
    >
      <Heart size={19} fill={on ? "currentColor" : "none"} />
      {label && (on ? "Saved" : "Save")}
    </button>
  );
}
export function Brand() {
  return (
    <a className="brand" href="/" aria-label="Throttle Fam home">
      <img src="/logo.webp" width={70} height={70} alt="" />
      <span>
        THROTTLE <i>FAM</i>
      </span>
    </a>
  );
}
export function Header({ path }: { path: string }) {
  const [menu, show] = useState(false),
    search = useRef<HTMLDialogElement>(null),
    ids = useSaved();
  useEffect(() => {
    show(false);
    search.current?.close();
  }, [path]);
  return (
    <header>
      <nav>
        <Brand />
        <div className={"links " + (menu ? "opened" : "")}>
          {["Home", "Catalog", "Contact"].map((v, i) => {
            let href = i ? "/" + v.toLowerCase() : "/";
            return (
              <a
                key={v}
                href={href}
                aria-current={
                  path === href || (i === 1 && path.startsWith("/motorcycle/"))
                    ? "page"
                    : undefined
                }
                onClick={() => show(false)}
              >
                {v}
              </a>
            );
          })}
        </div>
        <div className="utilities">
          <button
            className="clearbtn"
            aria-label="Search motorcycles"
            onClick={() => {
              show(false);
              search.current?.showModal();
            }}
          >
            <Search size={21} />
          </button>
          <a
            href="/saved"
            className="favorites"
            aria-label={"Saved bikes (" + ids.length + ")"}
          >
            <Heart size={19} />
            <span>Saved</span>
            {!!ids.length && <b>{ids.length}</b>}
          </a>
          <button
            aria-expanded={menu}
            aria-label="Menu"
            className="clearbtn burger"
            onClick={() => show(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </nav>
      <dialog className="searchbox" ref={search}>
        <div className="bar">
          <h2>Find a bike</h2>
          <button
            aria-label="Close"
            className="clearbtn"
            onClick={() => search.current?.close()}
          >
            <X />
          </button>
        </div>
        <form
          action="/catalog"
          method="get"
          onSubmit={() => search.current?.close()}
        >
          <input
            name="search"
            placeholder="Search brand or model"
            aria-label="Brand or model"
            autoFocus
          />
          <button aria-label="Search">
            <ArrowRight />
          </button>
        </form>
      </dialog>
    </header>
  );
}
export function Footer({ adminAccess = true }: { adminAccess?: boolean }) {
  return (
    <footer>
      <nav>
        <span>© Throttle Fam</span>
        <a href="/catalog">Catalog</a>
        <a href="/contact">Contact</a>
        {adminAccess && (
          <a href="/admin">
            <LockKeyhole size={15} /> Dealer login
          </a>
        )}
      </nav>
    </footer>
  );
}
