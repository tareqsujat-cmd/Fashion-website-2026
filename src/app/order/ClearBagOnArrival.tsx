"use client";

import { useEffect } from "react";
import { useCart } from "@/store/useStore";

/**
 * After an ONLINE payment the browser comes back from the gateway straight
 * to the confirmation page, so the bag never got cleared the way the COD
 * path clears it. The pending flag is set just before redirecting to the
 * gateway; if it is present here, the payment round-trip completed and the
 * bag's contents are now an order. Viewing an old confirmation later never
 * touches the bag.
 */
export default function ClearBagOnArrival() {
  const clear = useCart((s) => s.clear);

  useEffect(() => {
    if (sessionStorage.getItem("tc-checkout-pending")) {
      sessionStorage.removeItem("tc-checkout-pending");
      clear();
    }
  }, [clear]);

  return null;
}
