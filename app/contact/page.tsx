import { inventory } from "../../lib/db";
import { ContactView } from "../cards";
export default async function Contact({
  searchParams,
}: {
  searchParams: Promise<{ bike?: string }>;
}) {
  const { list, settings } = await inventory(),
    { bike } = await searchParams;
  return (
    <ContactView
      settings={settings}
      bike={list.find((b: any) => b._id === bike && b.status === "AVAILABLE")}
    />
  );
}
