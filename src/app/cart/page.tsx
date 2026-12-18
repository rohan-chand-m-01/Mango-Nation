import type { Metadata } from "next";
import { CartPageContent } from "@/components/commerce/cart";
export const metadata: Metadata = { title: "Your shopping bag", robots: { index: false } };
export default function CartPage() { return <CartPageContent/>; }
