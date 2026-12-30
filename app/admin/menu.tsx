"use client";
import { useState } from "react";
import {
  LayoutDashboard,
  Bike,
  Send,
  Users,
  History,
  Settings,
  Menu,
} from "lucide-react";
const icons = [LayoutDashboard, Bike, Send, Users, History, Settings];
export function MenuList({
  tab,
  menus,
  children,
}: {
  tab: string;
  menus: Record<string, string>;
  children: React.ReactNode;
}) {
  const [open, toggle] = useState(false);
  return (
    <aside>
      <button
        aria-expanded={open}
        className="adminToggle"
        onClick={() => toggle(!open)}
      >
        <Menu size={18} />
        Dealer menu
      </button>
      <div className={"sideitems " + (open ? "visible" : "")}>
        {Object.entries(menus).map(([key, name], i) => {
          const Icon = icons[i];
          return (
            <a
              key={key}
              aria-current={tab === key ? "page" : undefined}
              href={"/admin?tab=" + key}
            >
              <Icon size={17} />
              {name}
            </a>
          );
        })}
        {children}
      </div>
    </aside>
  );
}
