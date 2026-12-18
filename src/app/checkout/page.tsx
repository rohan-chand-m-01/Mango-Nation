import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckoutContent } from "@/components/commerce/checkout";
import { isAdminOnly } from "@/lib/operations/access";
import { getIdentity } from "@/lib/operations/auth";
export const metadata: Metadata = { title: "Checkout", robots: { index: false } };
export default async function CheckoutPage() {
  const user = await getIdentity();
  if (isAdminOnly(user?.roles)) redirect("/admin");
  return <CheckoutContent initialEmail={user?.email}/>;
}
