"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { loginAction } from "./actions";
import type { LoginState } from "./actions";

/**
 * Single-step sign-in: email, password and authenticator code together.
 *
 * A two-step flow (password, *then* code) looks tidier but has to carry the
 * password across requests — either in a hidden field, where any XSS can read
 * it, or in a server-side challenge, which is a second thing to secure. One
 * step avoids both. The server verifies each factor independently regardless of
 * how they arrived, and issues no cookie until both pass.
 *
 * The code field is optional in the DOM because a newly created administrator
 * has a TOTP secret but has not yet proved they can produce a code. The server
 * is what decides whether it is required — never this form.
 */
export default function LoginForm() {
  const [state, formAction] = useActionState<LoginState, FormData>(
    loginAction,
    {},
  );

  return (
    <form action={formAction} className="mt-10 flex flex-col gap-4">
      <label className="flex flex-col gap-2">
        <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
          Email
        </span>
        <input
          type="email"
          name="email"
          autoComplete="username"
          defaultValue={state.email ?? ""}
          required
          className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-cream placeholder:text-ash focus:border-gold focus:outline-none"
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
          Password
        </span>
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          required
          className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-cream placeholder:text-ash focus:border-gold focus:outline-none"
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-ash">
          Authentication code
        </span>
        <input
          type="text"
          name="totp"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          placeholder="000000"
          aria-describedby="totp-hint"
          className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-center font-mono text-lg tracking-[0.35em] text-cream placeholder:tracking-[0.35em] placeholder:text-ash/40 focus:border-gold focus:outline-none"
        />
        <span id="totp-hint" className="text-[10px] leading-relaxed text-ash">
          Six digits from your authenticator app. Leave blank only if two-factor
          is not yet enrolled on this account.
        </span>
      </label>

      {state.error && (
        <p role="alert" className="mt-1 text-[11px] text-bordeaux-soft">
          {state.error}
        </p>
      )}

      <SubmitButton />
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="mt-3 rounded-full bg-cream py-3 font-sans-luxe text-xs uppercase tracking-wide-luxe text-noir transition-colors hover:bg-gold disabled:cursor-not-allowed disabled:opacity-50"
    >
      {pending ? "Verifying…" : "Sign in"}
    </button>
  );
}
