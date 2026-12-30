import "./style.css";
import { adminEnabled } from "../lib/hosting";
import Nav from "./nav";
import { Footer } from "./chrome";
export const dynamic = "force-dynamic";
export function generateMetadata() {
  return {
    title: "Throttle Fam • Pre-owned Motorcycles",
    icons: { icon: "/logo.webp" },
  };
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Nav />
        {children}
        <Footer adminAccess={adminEnabled()} />
      </body>
    </html>
  );
}
