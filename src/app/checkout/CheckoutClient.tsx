"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FiCheck, FiLock, FiPhone } from "react-icons/fi";
import { useCart } from "@/store/useStore";
import { useMounted } from "@/hooks/useMounted";
import { formatBdt } from "@/lib/money";
import { confirmOtp, quoteCart, requestOtp, submitOrder } from "./actions";
import type { QuoteState } from "./actions";

/**
 * Checkout.
 *
 * The cart lives in localStorage, so this is necessarily a client component —
 * but note what it sends: (variantId, quantity) and nothing else. Every figure
 * on this page was priced by the server, and is re-priced again when the order
 * is written. The browser never tells the server what anything costs.
 */
export default function CheckoutClient() {
  const mounted = useMounted();
  const router = useRouter();
  const lines = useCart((s) => s.lines);
  const clear = useCart((s) => s.clear);
  const closeDrawer = useCart((s) => s.close);

  // Arriving at checkout means you are done with the bag. Leaving the drawer
  // open would put an overlay across the form.
  useEffect(() => {
    closeDrawer();
  }, [closeDrawer]);

  const [quote, setQuote] = useState<QuoteState["quote"] | null>(null);
  const [quoteError, setQuoteError] = useState("");
  const [coupon, setCoupon] = useState("");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [line1, setLine1] = useState("");
  const [area, setArea] = useState("");
  const [city, setCity] = useState("");
  const [notes, setNotes] = useState("");

  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [otpError, setOtpError] = useState("");
  const [devCode, setDevCode] = useState("");

  const [orderError, setOrderError] = useState("");
  const [pending, startTransition] = useTransition();

  const cartPayload = lines.map((l) => ({
    variantId: l.variantId,
    quantity: l.quantity,
  }));

  // Reprice on the server whenever the bag changes. What the customer sees is
  // what the order will be written with.
  useEffect(() => {
    if (!mounted || lines.length === 0) return;
    let cancelled = false;
    quoteCart(cartPayload, coupon || undefined).then((res) => {
      if (cancelled) return;
      if (res.ok && res.quote) {
        setQuote(res.quote);
        setQuoteError("");
      } else {
        setQuoteError(res.error ?? "");
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, JSON.stringify(cartPayload), coupon]);

  const sendCode = () => {
    setOtpError("");
    startTransition(async () => {
      const res = await requestOtp(phone);
      if (!res.ok) {
        setOtpError(res.error ?? "Could not send the code.");
        return;
      }
      setOtpSent(true);
      if (res.devCode) setDevCode(res.devCode);
    });
  };

  const verifyCode = () => {
    setOtpError("");
    startTransition(async () => {
      const res = await confirmOtp(phone, otpCode);
      if (!res.ok) {
        setOtpError(res.error ?? "That code is not correct.");
        return;
      }
      setPhoneVerified(true);
    });
  };

  const place = () => {
    setOrderError("");
    startTransition(async () => {
      const res = await submitOrder({
        cart: cartPayload,
        name,
        phone,
        email: email || undefined,
        address: {
          line1,
          area,
          city,
          ...(notes ? { notes } : {}),
        },
        ...(coupon ? { couponCode: coupon } : {}),
        paymentMethod: "cod",
      });

      if (!res.ok || !res.orderNumber) {
        setOrderError(res.error ?? "Something went wrong. Please try again.");
        return;
      }

      clear();
      router.push(`/order/${res.orderNumber}`);
    });
  };

  if (!mounted) return <div className="container-luxe py-32" />;

  if (lines.length === 0) {
    return (
      <div className="container-luxe flex min-h-[60vh] flex-col items-center justify-center gap-6 py-24 text-center">
        <h1 className="font-display text-4xl text-cream">Your bag is empty</h1>
        <p className="text-sm text-mist">
          There is nothing to check out just yet.
        </p>
        <Link
          href="/shop"
          className="rounded-full bg-cream px-8 py-3 font-sans-luxe text-xs uppercase tracking-wide-luxe text-noir hover:bg-gold"
        >
          Continue shopping
        </Link>
      </div>
    );
  }

  const canPlace =
    phoneVerified &&
    name.trim().length >= 2 &&
    line1.trim().length >= 3 &&
    area.trim().length >= 2 &&
    city.trim().length >= 2 &&
    quote !== null &&
    !pending;

  return (
    <div className="container-luxe grid gap-12 py-16 lg:grid-cols-[1fr_400px]">
      {/* ── Details ── */}
      <div>
        <h1 className="font-display text-4xl text-cream">Checkout</h1>
        <p className="mt-2 text-sm text-mist">
          Cash on delivery, anywhere in Bangladesh.
        </p>

        {/* Contact */}
        <section className="mt-10">
          <h2 className="font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
            Contact
          </h2>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Full name" value={name} onChange={setName} required />
            <Field
              label="Email (optional)"
              value={email}
              onChange={setEmail}
              type="email"
            />
          </div>

          {/* Phone + OTP — the anti-fraud gate */}
          <div className="mt-4">
            <label className="flex flex-col gap-2">
              <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                Mobile number
              </span>
              <div className="flex gap-2">
                <input
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setPhoneVerified(false);
                    setOtpSent(false);
                  }}
                  placeholder="01712345678"
                  inputMode="tel"
                  disabled={phoneVerified}
                  className="flex-1 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-cream placeholder:text-ash focus:border-gold focus:outline-none disabled:opacity-60"
                />
                {!phoneVerified && (
                  <button
                    type="button"
                    onClick={sendCode}
                    disabled={pending || phone.trim().length < 6}
                    className="rounded-xl border border-white/20 px-5 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-cream hover:bg-white/5 disabled:opacity-40"
                  >
                    {otpSent ? "Resend" : "Send code"}
                  </button>
                )}
              </div>
            </label>

            {phoneVerified ? (
              <p
                role="status"
                className="mt-2 flex items-center gap-2 text-[11px] text-gold"
              >
                <FiCheck /> Phone verified
              </p>
            ) : (
              otpSent && (
                <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="flex items-center gap-2 text-[11px] text-mist">
                    <FiPhone size={12} /> We sent a six-digit code to {phone}.
                  </p>
                  {devCode && (
                    <p className="mt-2 rounded-md bg-gold/10 px-3 py-2 font-mono text-[11px] text-gold">
                      Dev mode — no SMS provider is wired yet. Code: {devCode}
                    </p>
                  )}
                  <div className="mt-3 flex gap-2">
                    <input
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="000000"
                      inputMode="numeric"
                      maxLength={6}
                      aria-label="Verification code"
                      className="w-32 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-center font-mono tracking-[0.3em] text-cream focus:border-gold focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={verifyCode}
                      disabled={pending || otpCode.length !== 6}
                      className="rounded-xl bg-cream px-5 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-noir hover:bg-gold disabled:opacity-40"
                    >
                      Verify
                    </button>
                  </div>
                </div>
              )
            )}

            {otpError && (
              <p role="alert" className="mt-2 text-[11px] text-bordeaux-soft">
                {otpError}
              </p>
            )}
          </div>
        </section>

        {/* Address */}
        <section className="mt-10">
          <h2 className="font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
            Delivery address
          </h2>
          <div className="mt-5 grid gap-4">
            <Field
              label="House, road"
              value={line1}
              onChange={setLine1}
              required
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Area / Thana" value={area} onChange={setArea} required />
              <Field label="District" value={city} onChange={setCity} required />
            </div>
            <Field
              label="Delivery notes (optional)"
              value={notes}
              onChange={setNotes}
            />
          </div>
        </section>

        {/* Payment */}
        <section className="mt-10">
          <h2 className="font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
            Payment
          </h2>
          <div className="mt-5 rounded-xl border border-gold/30 bg-gold/5 p-5">
            <p className="font-sans-luxe text-xs uppercase tracking-wide-luxe text-cream">
              Cash on delivery
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-mist">
              Pay the courier in cash when your order arrives. We will call to
              confirm before dispatch.
            </p>
          </div>
        </section>
      </div>

      {/* ── Summary ── */}
      <aside>
        <div className="sticky top-28 rounded-2xl border border-white/10 glass p-7">
          <h2 className="font-display text-2xl text-cream">Your order</h2>

          {quoteError && (
            <p role="alert" className="mt-4 text-[11px] text-bordeaux-soft">
              {quoteError}
            </p>
          )}

          <ul className="mt-6 flex flex-col gap-4">
            {(quote?.lines ?? []).map((l) => (
              <li key={l.variantId} className="flex gap-3">
                <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-charcoal">
                  {l.imageUrl && (
                    <Image
                      src={l.imageUrl}
                      alt={l.name}
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  )}
                </div>
                <div className="flex-1">
                  <p className="font-display text-sm text-cream">{l.name}</p>
                  <p className="mt-0.5 text-[10px] text-ash">
                    {l.size} · {l.colorName} · ×{l.quantity}
                  </p>
                  <p className="mt-1 font-mono text-xs text-mist">
                    {formatBdt(l.lineTotalMinor)}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          {/* Coupon */}
          <div className="mt-6 flex gap-2">
            <input
              value={coupon}
              onChange={(e) => setCoupon(e.target.value)}
              placeholder="Promo code"
              aria-label="Promo code"
              className="flex-1 rounded-full border border-white/15 bg-white/5 px-4 py-2.5 text-xs text-cream placeholder:text-ash focus:border-gold focus:outline-none"
            />
          </div>

          {quote && (
            <dl className="mt-6 flex flex-col gap-3 border-t border-white/10 pt-6 text-sm">
              <Row label="Subtotal" value={formatBdt(quote.subtotalMinor)} />
              {quote.discountMinor > 0 && (
                <Row
                  label={`Discount (${quote.couponCode})`}
                  value={`−${formatBdt(quote.discountMinor)}`}
                  accent
                />
              )}
              <Row
                label="Delivery"
                value={
                  quote.shippingMinor === 0
                    ? "Complimentary"
                    : formatBdt(quote.shippingMinor)
                }
              />
              <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-4">
                <span className="font-display text-lg text-cream">
                  Pay on delivery
                </span>
                <span className="font-display text-2xl text-cream">
                  {formatBdt(quote.totalMinor)}
                </span>
              </div>
            </dl>
          )}

          {orderError && (
            <p role="alert" className="mt-4 text-[11px] text-bordeaux-soft">
              {orderError}
            </p>
          )}

          <button
            onClick={place}
            disabled={!canPlace}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-cream py-4 font-sans-luxe text-xs uppercase tracking-wide-luxe text-noir transition-colors hover:bg-gold disabled:cursor-not-allowed disabled:opacity-40"
          >
            <FiLock size={14} />
            {pending ? "Placing order…" : "Place order"}
          </button>

          {!phoneVerified && (
            <p className="mt-3 text-center text-[10px] text-ash">
              Verify your mobile number to continue.
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
        {label}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-cream placeholder:text-ash focus:border-gold focus:outline-none"
      />
    </label>
  );
}

function Row({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-mist">{label}</dt>
      <dd className={accent ? "text-gold" : "text-cream"}>{value}</dd>
    </div>
  );
}
