import { inventory } from "../../lib/db";
import { Saved } from "../browse";
export default async function Page() {
  return <Saved list={(await inventory()).list} />;
}
