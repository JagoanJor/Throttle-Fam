"use client";
import { usePathname } from "next/navigation";
import { Header } from "./chrome";
export default function Nav() {
  return <Header path={usePathname()} />;
}
