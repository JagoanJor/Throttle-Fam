"use client";
import { Copy, Check, Settings } from "lucide-react";
import { useState } from "react";
export function SetupLink({ id, title }: { id: string; title: string }) {
  return (
    <a
      className="btn outline"
      href={"#" + id}
      onClick={() => {
        const el = document.getElementById(id);
        if (el instanceof HTMLDetailsElement) el.open = true;
      }}
    >
      <Settings size={16} /> Set up {title}
    </a>
  );
}
export function Callback({ url }: { url: string }) {
  const [copied, set] = useState(false);
  return (
    <div className="callback">
      <code>{url}</code>
      <button
        type="button"
        className="outline"
        aria-label={copied ? "Copied" : "Copy callback URL"}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            set(true);
            setTimeout(() => set(false), 1800);
          } catch {
            prompt("Copy the exact callback URL", url);
          }
        }}
      >
        {copied ? <Check size={16} /> : <Copy size={16} />}
      </button>
    </div>
  );
}
