import { redirect } from "next/navigation";
export default function AccountsLink() {
  redirect("/admin?tab=accounts");
}
