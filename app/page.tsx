import { inventory } from "../lib/db";
import { Storefront } from "./cards";
export default async function Home() {
  return <Storefront {...await inventory()} />;
}
