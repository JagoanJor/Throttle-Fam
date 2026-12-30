"use client";
import { useState } from "react";
import { Search, SlidersHorizontal, ChevronDown, X } from "lucide-react";
import { filter } from "../lib/rules";
import { Cards } from "./cards";
import { useSaved } from "./chrome";
export function Saved({ list }: any) {
  const ids = useSaved();
  return (
    <main>
      <h2>Saved bikes</h2>
      <p>Use the heart on any listing to keep it on this device.</p>
      <Cards
        list={list.filter((b: any) => ids.includes(b._id))}
        empty="No saved bikes are visible in the catalog yet."
      />
    </main>
  );
}
const blank: Record<string, string> = {
  search: "",
  status: "",
  min: "",
  max: "",
  brand: "",
  year: "",
  transmission: "",
  km: "",
  sort: "",
};
export function Browse({ list, initial = {} }: any) {
  const [q, set] = useState<Record<string, string>>({ ...blank, ...initial }),
    [open, expand] = useState(false),
    [n, show] = useState(12);
  const matches = filter(list, q);
  function update(k: string, v: string) {
    show(12);
    set({ ...q, [k]: v });
  }
  const other = Object.keys(blank).filter(
    (k) => !["search", "sort", "status"].includes(k) && q[k],
  ).length;
  function clear() {
    show(12);
    set(blank);
  }
  function select(k: string, label: string, items?: string[]) {
    return (
      <select
        key={k}
        aria-label={label}
        value={q[k]}
        onChange={(e) => update(k, e.target.value)}
      >
        <option value="">{label}</option>
        {(
          items ||
          [
            ...new Set<string>(
              list.map((b: any) => String(b[k] || "")).filter(Boolean),
            ),
          ].sort()
        ).map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
    );
  }
  return (
    <main className="catalog">
      <div className="bar">
        <h2>Catalog</h2>
        <span aria-live="polite">
          {matches.length} {matches.length === 1 ? "bike" : "bikes"}
        </span>
      </div>
      <div className="panel filters">
        <div className="toolbar">
          <label className="find">
            <Search size={20} />
            <input
              type="search"
              placeholder="Search brand or model"
              aria-label="Search brand or model"
              value={q.search}
              onChange={(e) => update("search", e.target.value)}
            />
          </label>
          <button
            className="outline"
            onClick={() => expand(!open)}
            aria-expanded={open}
          >
            <SlidersHorizontal size={17} />
            Filters {other || ""}
            <ChevronDown size={15} />
          </button>
          {select("sort", "Newest", [
            "Oldest",
            "Lowest price",
            "Highest price",
          ])}
        </div>
        {open && (
          <div className="grid morefilters">
            {["brand", "year", "transmission"].map((k) =>
              select(
                k,
                "All " + (k === "transmission" ? "transmissions" : k + "s"),
              ),
            )}
            {["min", "max", "km"].map((k, i) => (
              <input
                key={k}
                value={q[k]}
                min="0"
                type="number"
                onChange={(e) => update(k, e.target.value)}
                placeholder={
                  ["Min price (Rp)", "Max price (Rp)", "Max mileage (km)"][i]
                }
              />
            ))}
          </div>
        )}
        <div className="tabs">
          {["", "AVAILABLE", "SOLD"].map((s, i) => (
            <button
              aria-pressed={q.status === s}
              key={s}
              onClick={() => update("status", s)}
            >
              {["All bikes", "Available", "Sold"][i]}
            </button>
          ))}
          {Object.values(q).some(Boolean) && (
            <button onClick={clear}>
              <X size={14} />
              Reset
            </button>
          )}
        </div>
      </div>
      <Cards list={matches.slice(0, n)} />
      {matches.length > n && (
        <button onClick={() => show(n + 12)}>Load more</button>
      )}
    </main>
  );
}
