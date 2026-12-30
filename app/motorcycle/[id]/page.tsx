import { inventory } from "../../../lib/db";
import { BikeDetails } from "../../detail";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ id: string }> };
async function get({ params }: Props) {
  let { id } = await params,
    { list } = await inventory(),
    b = list.find((v: any) => v._id === id);
  if (!b) notFound();
  return { list, b };
}
export async function generateMetadata(p: Props) {
  let { b } = await get(p);
  return {
    title: [b.year, b.brand, b.model, "| Throttle Fam"].join(" "),
    description: b.description,
  };
}
export default async function Detail(p: Props) {
  const { b, list } = await get(p);
  return <BikeDetails list={list} b={b} />;
}
