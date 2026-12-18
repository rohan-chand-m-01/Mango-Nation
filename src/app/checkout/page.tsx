import type { Metadata } from "next";
import { CheckoutContent } from "@/components/commerce/checkout";
import { getIdentity } from "@/lib/operations/auth";
export const metadata: Metadata = { title: "Checkout", robots: { index: false } };
export default async function CheckoutPage() { const user = await getIdentity(); return <CheckoutContent initialEmail={user?.email}/>; }
