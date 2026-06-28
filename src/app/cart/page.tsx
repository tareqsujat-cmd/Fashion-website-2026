import type { Metadata } from "next";
import CartView from "@/components/cart/CartView";

export const metadata: Metadata = {
  title: "Shopping Bag",
  description: "Review your selections and proceed to a secure checkout.",
};

export default function CartPage() {
  return <CartView />;
}
