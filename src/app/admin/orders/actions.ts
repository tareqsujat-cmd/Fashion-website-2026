"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/server/auth/current";
import { transitionOrder } from "@/server/dal/orders";
import { ForbiddenError } from "@/server/auth/rbac";
import { InvalidTransitionError } from "@/server/orders/state-machine";
import type { FulfillmentEvent } from "@/server/orders/state-machine";

export interface ActionState {
  error?: string;
  success?: string;
}

/**
 * Advance an order.
 *
 * Authorisation is NOT decided here — `transitionOrder` calls
 * requirePermission() in the data-access layer, so a Customer Support agent who
 * crafts this request by hand is rejected by the query itself, not merely denied
 * a button.
 */
export async function advanceOrder(
  orderNumber: string,
  event: FulfillmentEvent,
  note?: string,
): Promise<ActionState> {
  const { db, principal } = await requireAdmin();

  try {
    const to = await transitionOrder(db, principal, orderNumber, event, note);
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${orderNumber}`);
    return { success: `Order is now ${to.replace(/_/g, " ")}.` };
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return { error: "Your role does not permit that action." };
    }
    if (err instanceof InvalidTransitionError) {
      return { error: err.message };
    }
    throw err;
  }
}
