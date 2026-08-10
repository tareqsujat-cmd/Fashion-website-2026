"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import { PiPhoneLight } from "react-icons/pi";
import { useCart } from "@/store/useStore";
import { cn, formatPrice } from "@/lib/utils";
import { checkoutRequiresOtp } from "@/lib/checkout-config";
import Button from "@/components/ui/Button";
import PaymentMarks from "@/components/ui/PaymentMarks";
import {
  checkoutIdentity,
  checkoutSavedAddresses,
  requestCheckoutOtp,
  submitOrder,
  verifyCheckoutOtp,
  type SavedAddress,
} from "./actions";

/**
 * The checkout: one calm page, three movements — who you are (with the
 * phone proven by OTP), where the pieces go, and how you'd like to pay.
 * The order summary rides sticky alongside like a fitting-room mirror.
 *
 * The server reprices everything; this form never sends a price.
 */

const contactSchema = z.object({
  name: z.string().trim().min(2, "Your full name, please."),
  phone: z.string().trim().min(6, "A Bangladeshi mobile number is required."),
  email: z.union([z.email("That email does not look right."), z.literal("")]),
});

const addressSchema = z.object({
  line1: z.string().trim().min(3, "House and road, please."),
  line2: z.string().trim(),
  area: z.string().trim().min(2, "Area / thana is required."),
  city: z.string().trim().min(2, "District is required."),
  postcode: z.string().trim(),
  notes: z.string().trim(),
});

type PhoneState = "unverified" | "sent" | "verified" | "trusted";

const DELIVERY_FEE = 80;
const FREE_DELIVERY_AT = 5000;

export default function CheckoutClient() {
  const router = useRouter();
  const params = useSearchParams();
  const { lines, clear } = useCart();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  // Consent must be an act: this starts false and is never pre-ticked.
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [area, setArea] = useState("");
  const [city, setCity] = useState("");
  const [postcode, setPostcode] = useState("");
  const [notes, setNotes] = useState("");
  const [payment, setPayment] = useState<"cod" | "sslcommerz">("cod");
  const [coupon, setCoupon] = useState("");
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<string | null>(null);

  const [phoneState, setPhoneState] = useState<PhoneState>("unverified");
  const [accountPhone, setAccountPhone] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState<"otp" | "verify" | "order" | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  // Returned from the gateway without paying?
  const paymentParam = params.get("payment");

  // Prefill from the signed-in account; its phone is already proven. Saved
  // addresses arrive alongside for one-tap delivery details.
  useEffect(() => {
    let live = true;
    checkoutIdentity().then((id) => {
      if (!live || !id.phone) return;
      setAccountPhone(id.phone);
      setPhone((p) => p || id.phone!);
      setName((n) => n || id.name || "");
      setEmail((e) => e || id.email || "");
      setPhoneState("trusted");
    });
    checkoutSavedAddresses().then((rows) => {
      if (live) setSavedAddresses(rows);
    });
    return () => {
      live = false;
    };
  }, []);

  const applySavedAddress = (a: SavedAddress) => {
    setSelectedAddress(a.id);
    setLine1(a.line1);
    setLine2(a.line2 ?? "");
    setArea(a.area);
    setCity(a.city);
    setPostcode(a.postcode ?? "");
    setName((n) => n || a.recipientName);
  };

  const subtotal = lines.reduce((n, l) => n + l.price * l.quantity, 0);
  const delivery = subtotal >= FREE_DELIVERY_AT ? 0 : DELIVERY_FEE;
  const total = subtotal + delivery;

  const phoneTrusted =
    phoneState === "trusted" &&
    accountPhone !== null &&
    phone.replace(/\D/g, "").endsWith(accountPhone.replace(/\D/g, "").slice(-10));
  /* While the SMS gateway is offline the code can never arrive, so the step is
     removed rather than left present-but-impossible. The server reads the same
     variable, so the form and the gate cannot disagree. */
  const otpRequired = checkoutRequiresOtp();
  const phoneReady = !otpRequired || phoneState === "verified" || phoneTrusted;

  const editPhone = (v: string) => {
    setPhone(v);
    if (phoneState === "verified" || phoneState === "sent") setPhoneState("unverified");
    setDevCode(null);
    setOtp("");
  };

  const sendCode = async () => {
    setBusy("otp");
    setNotice(null);
    const res = await requestCheckoutOtp(phone);
    setBusy(null);
    if (!res.ok) return setNotice(res.error ?? "The code could not be sent.");
    setDevCode(res.devCode ?? null);
    setPhoneState("sent");
  };

  const confirmCode = async () => {
    setBusy("verify");
    setNotice(null);
    const res = await verifyCheckoutOtp(phone, otp);
    setBusy(null);
    if (!res.ok) return setNotice(res.error ?? "That code was not accepted.");
    setPhoneState("verified");
  };

  const fieldErrors = useMemo(() => errors, [errors]);

  const placeTheOrder = async () => {
    setNotice(null);
    const contact = contactSchema.safeParse({ name, phone, email });
    const addr = addressSchema.safeParse({ line1, line2, area, city, postcode, notes });

    const nextErrors: Record<string, string> = {};
    if (!contact.success) {
      for (const issue of contact.error.issues) {
        const k = issue.path[0];
        if (typeof k === "string" && !nextErrors[k]) nextErrors[k] = issue.message;
      }
    }
    if (!addr.success) {
      for (const issue of addr.error.issues) {
        const k = issue.path[0];
        if (typeof k === "string" && !nextErrors[k]) nextErrors[k] = issue.message;
      }
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    if (!phoneReady) {
      setNotice("Please verify your mobile number first — it is how we confirm the order.");
      return;
    }

    setBusy("order");
    const res = await submitOrder({
      cart: lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: {
        line1: line1.trim(),
        ...(line2.trim() ? { line2: line2.trim() } : {}),
        area: area.trim(),
        city: city.trim(),
        ...(postcode.trim() ? { postcode: postcode.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      },
      ...(coupon.trim() ? { couponCode: coupon.trim() } : {}),
      paymentMethod: payment,
      // Only ever sent as an explicit true, and only when there is an address
      // it could apply to.
      ...(marketingOptIn && email.trim() ? { marketingOptIn: true } : {}),
    });

    if (!res.ok) {
      setBusy(null);
      setNotice(res.error);
      return;
    }

    if (res.kind === "confirmed") {
      clear();
      router.replace(`/order/${res.orderNumber}?t=${encodeURIComponent(res.token)}`);
      return;
    }

    // Online payment: keep the bag (they may cancel at the gateway); the
    // confirmation page clears it once payment lands.
    sessionStorage.setItem("tc-checkout-pending", "1");
    window.location.assign(res.url);
  };

  const inputCls = (key?: string) =>
    cn(
      "w-full rounded-xl border bg-charcoal/40 px-5 py-3.5 text-[15px] text-cream",
      "placeholder:text-ash/70 transition-colors duration-300",
      "focus:border-gold/60 focus:outline-none",
      key && fieldErrors[key] ? "border-bordeaux-soft/60" : "border-cream/12",
    );

  const label = "mb-2.5 block font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-fog";
  const err = (key: string) =>
    fieldErrors[key] ? (
      <p className="mt-2 text-[12px] text-bordeaux-soft">{fieldErrors[key]}</p>
    ) : null;

  if (lines.length === 0) {
    return (
      <div className="container-luxe flex flex-col items-center gap-8 py-40 text-center">
        <p className="font-display text-3xl font-light italic text-mist">
          Your bag is empty — the checkout can wait.
        </p>
        <Button href="/shop">Explore the Collection</Button>
      </div>
    );
  }

  return (
    <>
      {/* On small screens the full summary sits below the whole form, so a
          collapsed totals bar rides here — nobody should commit to an order
          without having seen its number. */}
      <div className="container-luxe pt-10 lg:hidden">
        <details className="rounded-2xl border border-cream/10 bg-charcoal/40 px-6 py-4">
          <summary className="flex cursor-pointer list-none items-baseline justify-between gap-4 [&::-webkit-details-marker]:hidden">
            <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-mist">
              {lines.length} selection{lines.length > 1 ? "s" : ""} · tap for detail
            </span>
            <span className="font-display text-xl font-light text-cream">
              {formatPrice(total)}
            </span>
          </summary>
          <ul className="mt-4 space-y-2 border-t border-cream/8 pt-4">
            {lines.map((l) => (
              <li key={l.id} className="flex justify-between gap-4 text-[13px]">
                <span className="truncate text-mist">
                  {l.name} · {l.size} ×{l.quantity}
                </span>
                <span className="shrink-0 text-pearl">{formatPrice(l.price * l.quantity)}</span>
              </li>
            ))}
            <li className="flex justify-between gap-4 pt-2 text-[13px] text-mist">
              <span>Delivery</span>
              <span>{delivery === 0 ? "Complimentary" : formatPrice(delivery)}</span>
            </li>
          </ul>
        </details>
      </div>

      <div className="container-luxe grid gap-14 pb-28 pt-8 lg:grid-cols-[1.2fr_1fr] lg:gap-20 lg:pt-12">
      {/* The form */}
      <div>
        {paymentParam && paymentParam !== "succeeded" && (
          <div className="mb-10 rounded-2xl border border-bordeaux-soft/40 bg-bordeaux/25 px-6 py-5">
            <p className="font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-bordeaux-soft">
              {paymentParam === "cancelled"
                ? "The payment was cancelled — nothing was charged."
                : "The payment did not go through — nothing was charged."}
            </p>
            <p className="mt-2 text-sm text-mist">
              Your selections are still in the bag. Try again below, or choose
              cash on delivery.
            </p>
          </div>
        )}

        {/* 1 · Contact */}
        <section>
          <h2 className="flex items-baseline gap-4 font-display text-2xl font-light text-cream">
            <span className="font-sans-luxe text-[10px] tracking-luxe text-gold">01</span>
            Your Details
          </h2>
          <div className="mt-7 grid gap-6 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="co-name" className={label}>Full name</label>
              <input id="co-name" value={name} onChange={(e) => setName(e.target.value)}
                autoComplete="name" className={inputCls("name")} placeholder="As it should read on the parcel" />
              {err("name")}
            </div>
            <div>
              <label htmlFor="co-phone" className={label}>Mobile number</label>
              <div className="flex gap-3">
                <input id="co-phone" value={phone} onChange={(e) => editPhone(e.target.value)}
                  autoComplete="tel" inputMode="tel" className={inputCls("phone")} placeholder="01XXXXXXXXX" />
                {otpRequired && !phoneReady && (
                  <button
                    type="button"
                    onClick={sendCode}
                    disabled={busy === "otp" || phone.trim().length < 6}
                    className="shrink-0 rounded-xl border border-gold/50 px-5 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-gold transition-colors hover:bg-gold/10 disabled:opacity-40"
                  >
                    {busy === "otp" ? "Sending…" : phoneState === "sent" ? "Resend" : "Send Code"}
                  </button>
                )}
              </div>
              {err("phone")}
              {otpRequired && phoneReady && (
                <p className="mt-2 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-gold">
                  {phoneTrusted ? "Verified via your account" : "Number verified"}
                </p>
              )}
              {!otpRequired && (
                <p className="mt-2 text-xs text-ash">
                  We will call this number to confirm your order before it ships.
                </p>
              )}
            </div>
            <div>
              <label htmlFor="co-email" className={label}>Email (optional)</label>
              <input id="co-email" value={email} onChange={(e) => setEmail(e.target.value)}
                autoComplete="email" inputMode="email" className={inputCls("email")} placeholder="For the receipt" />
              {err("email")}
            </div>

            {/* Marketing consent. Unticked by default and only offered once an
                address exists — a checkbox above an empty email field asks for
                permission to write to nowhere. Order updates are unaffected by
                it, and the copy says so, because the commonest reason people
                refuse this is fear of losing their receipt. */}
            {email.trim() !== "" && (
              <div className="sm:col-span-2">
                <label htmlFor="co-marketing" className="flex cursor-pointer items-start gap-3">
                  <input
                    id="co-marketing"
                    type="checkbox"
                    checked={marketingOptIn}
                    onChange={(e) => setMarketingOptIn(e.target.checked)}
                    className="mt-0.5 size-4 accent-[var(--color-gold)]"
                  />
                  <span className="text-sm text-mist">
                    Keep me posted about new arrivals and private sales.
                    <span className="mt-0.5 block text-xs text-ash">
                      Occasional email. Unsubscribe in one click. Your order updates come either way.
                    </span>
                  </span>
                </label>
              </div>
            )}

            {otpRequired && phoneState === "sent" && (
              <div className="sm:col-span-2">
                <label htmlFor="co-otp" className={label}>The 6-digit code we sent</label>
                <div className="flex gap-3">
                  <input id="co-otp" value={otp} onChange={(e) => setOtp(e.target.value)}
                    inputMode="numeric" maxLength={6} className={cn(inputCls(), "max-w-44 text-center tracking-[0.5em]")} placeholder="••••••" />
                  <button
                    type="button"
                    onClick={confirmCode}
                    disabled={busy === "verify" || otp.length !== 6}
                    className="shrink-0 rounded-xl bg-gold px-6 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-navy-deep transition-all hover:brightness-105 disabled:opacity-40"
                  >
                    {busy === "verify" ? "Checking…" : "Verify"}
                  </button>
                </div>
                {devCode && (
                  <p className="mt-2 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                    Dev environment — your code is <span className="text-gold">{devCode}</span>
                  </p>
                )}
              </div>
            )}
          </div>
        </section>

        {/* 2 · Delivery */}
        <section className="mt-14">
          <h2 className="flex items-baseline gap-4 font-display text-2xl font-light text-cream">
            <span className="font-sans-luxe text-[10px] tracking-luxe text-gold">02</span>
            Delivery Address
          </h2>

          {savedAddresses.length > 0 && (
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {savedAddresses.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => applySavedAddress(a)}
                  aria-pressed={selectedAddress === a.id}
                  className={cn(
                    "rounded-2xl border p-5 text-left transition-all duration-300",
                    selectedAddress === a.id
                      ? "border-gold/70 bg-gold/8"
                      : "border-cream/12 hover:border-cream/30",
                  )}
                >
                  <span className="font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-gold">
                    {a.label || "Saved address"}
                  </span>
                  <span className="mt-1.5 block truncate font-display text-[15px] font-light text-cream">
                    {a.recipientName}
                  </span>
                  <span className="mt-1 block truncate text-[12px] leading-relaxed text-mist">
                    {[a.line1, a.area, a.city].filter(Boolean).join(", ")}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="mt-7 grid gap-6 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="co-line1" className={label}>House, road, building</label>
              <input id="co-line1" value={line1} onChange={(e) => setLine1(e.target.value)}
                autoComplete="address-line1" className={inputCls("line1")} placeholder="House 12, Road 5…" />
              {err("line1")}
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="co-line2" className={label}>Apartment, floor (optional)</label>
              <input id="co-line2" value={line2} onChange={(e) => setLine2(e.target.value)}
                autoComplete="address-line2" className={inputCls()} />
            </div>
            <div>
              <label htmlFor="co-area" className={label}>Area / Thana</label>
              <input id="co-area" value={area} onChange={(e) => setArea(e.target.value)}
                className={inputCls("area")} placeholder="Gulshan" />
              {err("area")}
            </div>
            <div>
              <label htmlFor="co-city" className={label}>District</label>
              <input id="co-city" value={city} onChange={(e) => setCity(e.target.value)}
                autoComplete="address-level2" className={inputCls("city")} placeholder="Dhaka" />
              {err("city")}
            </div>
            <div>
              <label htmlFor="co-post" className={label}>Postcode (optional)</label>
              <input id="co-post" value={postcode} onChange={(e) => setPostcode(e.target.value)}
                autoComplete="postal-code" className={inputCls()} />
            </div>
            <div>
              <label htmlFor="co-notes" className={label}>Delivery notes (optional)</label>
              <input id="co-notes" value={notes} onChange={(e) => setNotes(e.target.value)}
                className={inputCls()} placeholder="Call on arrival…" />
            </div>
          </div>
        </section>

        {/* 3 · Payment */}
        <section className="mt-14">
          <h2 className="flex items-baseline gap-4 font-display text-2xl font-light text-cream">
            <span className="font-sans-luxe text-[10px] tracking-luxe text-gold">03</span>
            Payment
          </h2>
          <div className="mt-7 grid gap-5 sm:grid-cols-2">
            {(
              [
                ["cod", "Cash on Delivery · ক্যাশ অন ডেলিভারি", "Pay at your door, in taka, once the parcel is in your hands. Any order value."],
                ["sslcommerz", "Pay Online", "bKash, Nagad, Rocket and cards — settled securely before dispatch."],
              ] as const
            ).map(([key, title, blurb]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPayment(key)}
                aria-pressed={payment === key}
                className={cn(
                  "rounded-2xl border p-6 text-left transition-all duration-300",
                  payment === key
                    ? "border-gold/70 bg-gold/8"
                    : "border-cream/12 hover:border-cream/30",
                )}
              >
                <span className="flex items-center justify-between">
                  <span className="font-display text-lg font-light text-cream">{title}</span>
                  <span
                    aria-hidden
                    className={cn(
                      "h-4 w-4 rounded-full border transition-all duration-300",
                      payment === key ? "border-gold bg-gold" : "border-cream/30",
                    )}
                  />
                </span>
                <span className="mt-2 block text-[13px] leading-relaxed text-mist">{blurb}</span>
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <PaymentMarks />
            <span className="font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-ash">
              Secured by SSLCommerz
            </span>
          </div>

          <div className="mt-6 max-w-sm">
            <label htmlFor="co-coupon" className={label}>
              Promotional code (optional)
            </label>
            <input
              id="co-coupon"
              value={coupon}
              onChange={(e) => setCoupon(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              className={inputCls()}
              placeholder="Entered here, honoured at the counter"
            />
            <p className="mt-2 font-sans-luxe text-[9px] uppercase tracking-wide-luxe text-ash">
              Validated by the house when the order is placed.
            </p>
          </div>
        </section>

        {notice && (
          <p role="alert" className="mt-8 rounded-xl border border-bordeaux-soft/40 bg-bordeaux/25 px-5 py-4 text-sm text-bordeaux-soft">
            {notice}
          </p>
        )}

        <div className="mt-10">
          <Button size="lg" onClick={placeTheOrder} disabled={busy === "order"} className="w-full sm:w-auto">
            {busy === "order"
              ? "Placing Your Order…"
              : payment === "cod"
                ? `Place Order · ${formatPrice(total)}`
                : `Continue to Payment · ${formatPrice(total)}`}
          </Button>
          {/* The confirmation call is a concierge ritual, not fine print. */}
          <p className="mt-4 flex items-center gap-2.5 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-gold-soft">
            <PiPhoneLight aria-hidden className="h-4 w-4 text-gold" />
            Every order is personally confirmed by phone before dispatch
          </p>
        </div>
      </div>

      {/* The mirror */}
      <aside className="lg:sticky lg:top-32 lg:self-start">
        <div className="rounded-3xl border border-cream/10 bg-charcoal/40 p-8">
          <h2 className="font-display text-2xl font-light text-cream">Your Selections</h2>
          <ul className="mt-6 divide-y divide-cream/8">
            {lines.map((l) => (
              <li key={l.id} className="flex gap-4 py-5">
                <Link href={`/product/${l.slug}`} className="relative block h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-charcoal">
                  <Image src={l.image} alt={l.name} fill sizes="64px" className="object-cover" />
                </Link>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[16px] font-light text-cream">{l.name}</p>
                  <p className="mt-1 font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                    {l.size} · {l.color} · ×{l.quantity}
                  </p>
                </div>
                <p className="shrink-0 font-sans-luxe text-sm text-pearl">
                  {formatPrice(l.price * l.quantity)}
                </p>
              </li>
            ))}
          </ul>

          <dl className="mt-2 space-y-3 border-t border-cream/10 pt-5 font-sans-luxe text-sm">
            <div className="flex justify-between text-mist">
              <dt>Subtotal</dt>
              <dd>{formatPrice(subtotal)}</dd>
            </div>
            <div className="flex justify-between text-mist">
              <dt>Delivery</dt>
              <dd>{delivery === 0 ? "Complimentary" : formatPrice(delivery)}</dd>
            </div>
            <div className="flex justify-between border-t border-cream/10 pt-4 text-base">
              <dt className="text-cream">Total</dt>
              <dd className="font-display text-2xl font-light text-cream">{formatPrice(total)}</dd>
            </div>
          </dl>
          <p className="mt-4 font-sans-luxe text-[9px] uppercase leading-relaxed tracking-wide-luxe text-ash">
            Totals are re-checked by the house at the moment of ordering.
          </p>
        </div>
      </aside>
      </div>
    </>
  );
}
