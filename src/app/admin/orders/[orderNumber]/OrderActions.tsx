"use client";

import { useState, useTransition } from "react";
import { advanceOrder } from "../actions";
import type { FulfillmentEvent } from "@/server/orders/state-machine";

/**
 * The buttons are filtered by what the state machine permits, but that is only
 * a convenience. The real gate is in the data-access layer: `transitionOrder`
 * calls requirePermission(), so a Customer Support agent who forges this request
 * is rejected by the query, not merely denied a button.
 */
const LABELS: Partial<Record<FulfillmentEvent, string>> = {
  verify: "Approve — customer confirmed",
  reject: "Reject — unreachable / suspect",
  start_processing: "Start processing",
  pack: "Mark packed",
  ship: "Mark shipped",
  deliver: "Mark delivered — cash collected",
  complete: "Complete",
  refuse: "Refused at the door (RTO)",
  cancel: "Cancel",
  return: "Return",
};

/** Destructive or money-moving actions get a heavier treatment. */
const DANGER: FulfillmentEvent[] = ["reject", "cancel", "refuse", "return"];

export default function OrderActions({
  orderNumber,
  events,
}: {
  orderNumber: string;
  events: FulfillmentEvent[];
}) {
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const run = (event: FulfillmentEvent) => {
    setMessage(null);
    startTransition(async () => {
      const res = await advanceOrder(orderNumber, event, note || undefined);
      if (res.error) setMessage({ ok: false, text: res.error });
      else if (res.success) {
        setMessage({ ok: true, text: res.success });
        setNote("");
      }
    });
  };

  if (events.length === 0) {
    return (
      <p className="text-[11px] text-ash">
        This order is in a final state. Nothing further can be done to it.
      </p>
    );
  }

  return (
    <div>
      <label className="flex flex-col gap-2">
        <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
          Note (recorded on the timeline)
        </span>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Confirmed by phone, delivery Thursday"
          className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-cream placeholder:text-ash focus:border-gold focus:outline-none"
        />
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        {events.map((e) => (
          <button
            key={e}
            onClick={() => run(e)}
            disabled={pending}
            className={`rounded-full px-5 py-2.5 font-sans-luxe text-[10px] uppercase tracking-wide-luxe transition-colors disabled:opacity-40 ${
              DANGER.includes(e)
                ? "border border-bordeaux-soft/40 text-bordeaux-soft hover:bg-bordeaux/20"
                : e === "verify"
                  ? "bg-cream text-noir hover:bg-gold"
                  : "border border-white/20 text-cream hover:bg-white/5"
            }`}
          >
            {LABELS[e] ?? e}
          </button>
        ))}
      </div>

      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`mt-4 text-[11px] ${
            message.ok ? "text-gold" : "text-bordeaux-soft"
          }`}
        >
          {message.text}
        </p>
      )}

      <p className="mt-4 text-[10px] leading-relaxed text-ash">
        Rejecting or cancelling releases the reserved stock automatically.
        Marking as shipped converts the reservation into a real decrement of
        stock on hand.
      </p>
    </div>
  );
}
