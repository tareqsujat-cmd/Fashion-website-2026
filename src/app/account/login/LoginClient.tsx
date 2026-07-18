"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { requestCode, verifyCode } from "../actions";

/**
 * Phone-OTP login. Two steps in one component: send a code, then verify it.
 * On success the server action has already set the session cookie, so we just
 * navigate into the account area (refresh so server components re-read the cookie).
 */
export default function LoginClient() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [devCode, setDevCode] = useState("");

  const send = () => {
    setError("");
    startTransition(async () => {
      const res = await requestCode(phone);
      if (!res.ok) {
        setError(res.error ?? "Could not send a code. Please try again.");
        return;
      }
      setSent(true);
      if (res.devCode) setDevCode(res.devCode);
    });
  };

  const verify = () => {
    setError("");
    startTransition(async () => {
      const res = await verifyCode(phone, code);
      if (!res.ok) {
        setError(res.error ?? "That code is not correct.");
        return;
      }
      router.push("/account");
      router.refresh();
    });
  };

  return (
    <div className="mt-8 flex flex-col gap-4">
      <label className="flex flex-col gap-2">
        <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
          Mobile number
        </span>
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          inputMode="tel"
          placeholder="01XXXXXXXXX"
          disabled={sent}
          aria-label="Mobile number"
          className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-cream placeholder:text-ash focus:border-gold focus:outline-none disabled:opacity-60"
        />
      </label>

      {!sent ? (
        <button
          onClick={send}
          disabled={pending || phone.trim().length < 6}
          className="rounded-full bg-cream py-3.5 font-sans-luxe text-xs uppercase tracking-wide-luxe text-noir transition-colors hover:bg-gold disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pending ? "Sending…" : "Send code"}
        </button>
      ) : (
        <>
          <label className="flex flex-col gap-2">
            <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
              Verification code
            </span>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputMode="numeric"
              placeholder="6-digit code"
              aria-label="Verification code"
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm tracking-[0.3em] text-cream placeholder:tracking-normal placeholder:text-ash focus:border-gold focus:outline-none"
            />
          </label>
          {devCode && (
            <p className="text-[11px] text-ash">
              Dev only — no SMS is wired yet. Your code is{" "}
              <span className="font-mono text-gold">{devCode}</span>.
            </p>
          )}
          <button
            onClick={verify}
            disabled={pending || code.trim().length < 4}
            className="rounded-full bg-cream py-3.5 font-sans-luxe text-xs uppercase tracking-wide-luxe text-noir transition-colors hover:bg-gold disabled:cursor-not-allowed disabled:opacity-40"
          >
            {pending ? "Verifying…" : "Sign in"}
          </button>
          <button
            onClick={() => { setSent(false); setCode(""); setDevCode(""); setError(""); }}
            className="text-[11px] text-ash underline-offset-4 hover:underline"
          >
            Use a different number
          </button>
        </>
      )}

      {error && (
        <p role="alert" className="text-[11px] text-bordeaux-soft">
          {error}
        </p>
      )}
    </div>
  );
}
