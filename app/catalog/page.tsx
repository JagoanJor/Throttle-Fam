import { inventory } from "../../lib/db";
import { Browse } from "../browse";
export default async function Catalog({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>;
}) {
  const q = await searchParams;
  let initial = Object.fromEntries(
    Object.entries(q).filter(([, v]) => typeof v === "string"),
  );
  return (
    <Browse
      key={JSON.stringify(initial)}
      list={(await inventory()).list}
      initial={initial}
    />
  );
}
