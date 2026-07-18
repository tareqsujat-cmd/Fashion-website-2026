"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createAddress, logout, removeAddress, saveProfile } from "./actions";

interface Address {
  id: string;
  label: string | null;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string | null;
  area: string;
  city: string;
  postcode: string | null;
  isDefault: boolean;
}

/** Interactive parts of the account page: profile, saved addresses, sign out. */
export default function AccountClient({
  name: initialName,
  email: initialEmail,
  addresses,
}: {
  name: string;
  email: string;
  addresses: Address[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [profileMsg, setProfileMsg] = useState("");

  const [showAddr, setShowAddr] = useState(false);
  const [addr, setAddr] = useState({
    label: "", recipientName: "", phone: "", line1: "", area: "", city: "", postcode: "",
  });
  const [addrErr, setAddrErr] = useState("");

  const doSaveProfile = () => {
    setProfileMsg("");
    startTransition(async () => {
      const res = await saveProfile(name, email);
      setProfileMsg(res.ok ? "Saved." : res.error ?? "Could not save.");
      if (res.ok) router.refresh();
    });
  };

  const doAddAddress = () => {
    setAddrErr("");
    startTransition(async () => {
      const res = await createAddress({
        ...(addr.label ? { label: addr.label } : {}),
        recipientName: addr.recipientName,
        phone: addr.phone,
        line1: addr.line1,
        area: addr.area,
        city: addr.city,
        ...(addr.postcode ? { postcode: addr.postcode } : {}),
      });
      if (!res.ok) { setAddrErr(res.error ?? "Could not save the address."); return; }
      setShowAddr(false);
      setAddr({ label: "", recipientName: "", phone: "", line1: "", area: "", city: "", postcode: "" });
      router.refresh();
    });
  };

  const doRemove = (id: string) => {
    startTransition(async () => {
      await removeAddress(id);
      router.refresh();
    });
  };

  return (
    <>
      {/* ── Saved addresses ── */}
      <section className="mt-14">
        <div className="flex items-center justify-between">
          <h2 className="font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
            Saved addresses
          </h2>
          <button
            onClick={() => setShowAddr((v) => !v)}
            className="text-[11px] text-gold underline-offset-4 hover:underline"
          >
            {showAddr ? "Cancel" : "Add address"}
          </button>
        </div>

        {addresses.length === 0 && !showAddr && (
          <p className="mt-5 text-sm text-mist">No saved addresses yet.</p>
        )}

        {addresses.length > 0 && (
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {addresses.map((a) => (
              <li key={a.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <div className="flex items-start justify-between">
                  <p className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
                    {a.label || "Address"}
                    {a.isDefault && <span className="ml-2 text-gold">Default</span>}
                  </p>
                  <button
                    onClick={() => doRemove(a.id)}
                    disabled={pending}
                    className="text-[10px] text-bordeaux-soft underline-offset-4 hover:underline"
                  >
                    Remove
                  </button>
                </div>
                <p className="mt-2 text-sm text-cream">{a.recipientName}</p>
                <p className="text-[12px] leading-relaxed text-mist">
                  {a.line1}
                  {a.line2 ? `, ${a.line2}` : ""}
                  <br />
                  {a.area}, {a.city}
                  {a.postcode ? ` ${a.postcode}` : ""}
                  <br />
                  {a.phone}
                </p>
              </li>
            ))}
          </ul>
        )}

        {showAddr && (
          <div className="mt-5 grid gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-5 sm:grid-cols-2">
            <AddrField label="Label (optional)" value={addr.label} onChange={(v) => setAddr({ ...addr, label: v })} />
            <AddrField label="Recipient name" value={addr.recipientName} onChange={(v) => setAddr({ ...addr, recipientName: v })} />
            <AddrField label="Mobile" value={addr.phone} onChange={(v) => setAddr({ ...addr, phone: v })} />
            <AddrField label="House & road" value={addr.line1} onChange={(v) => setAddr({ ...addr, line1: v })} />
            <AddrField label="Area (thana)" value={addr.area} onChange={(v) => setAddr({ ...addr, area: v })} />
            <AddrField label="District" value={addr.city} onChange={(v) => setAddr({ ...addr, city: v })} />
            <AddrField label="Postcode (optional)" value={addr.postcode} onChange={(v) => setAddr({ ...addr, postcode: v })} />
            <div className="sm:col-span-2">
              <button
                onClick={doAddAddress}
                disabled={pending}
                className="rounded-full bg-cream px-6 py-2.5 font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-noir transition-colors hover:bg-gold disabled:opacity-40"
              >
                {pending ? "Saving…" : "Save address"}
              </button>
              {addrErr && <span className="ml-3 text-[11px] text-bordeaux-soft">{addrErr}</span>}
            </div>
          </div>
        )}
      </section>

      {/* ── Profile ── */}
      <section className="mt-14">
        <h2 className="font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
          Profile
        </h2>
        <div className="mt-5 grid max-w-lg gap-3">
          <AddrField label="Full name" value={name} onChange={setName} />
          <AddrField label="Email (optional)" value={email} onChange={setEmail} />
          <div>
            <button
              onClick={doSaveProfile}
              disabled={pending}
              className="rounded-full bg-cream px-6 py-2.5 font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-noir transition-colors hover:bg-gold disabled:opacity-40"
            >
              {pending ? "Saving…" : "Save profile"}
            </button>
            {profileMsg && <span className="ml-3 text-[11px] text-mist">{profileMsg}</span>}
          </div>
        </div>
      </section>

      {/* ── Sign out ── */}
      <section className="mt-16 border-t border-white/10 pt-8">
        <button
          onClick={() => startTransition(() => logout())}
          className="text-[11px] uppercase tracking-wide-luxe text-ash underline-offset-4 hover:text-cream hover:underline"
        >
          Sign out
        </button>
      </section>
    </>
  );
}

function AddrField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
        {label}
      </span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm text-cream placeholder:text-ash focus:border-gold focus:outline-none"
      />
    </label>
  );
}
