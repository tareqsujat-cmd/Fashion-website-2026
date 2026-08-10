import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/server/db/client";
import { unsubscribeByToken } from "@/server/marketing/send";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Unsubscribed",
  robots: { index: false, follow: false },
};

/**
 * One-click unsubscribe.
 *
 * Three deliberate choices:
 *
 *  · No login, no confirmation step. An opt-out that asks a person to sign in
 *    first is not an opt-out, and mail clients that follow the link on the
 *    reader's behalf cannot click a confirm button.
 *
 *  · The same page is shown whether the token matched or not. Anything else
 *    turns this endpoint into an oracle for testing whether an address is on
 *    the list.
 *
 *  · A failure to reach the database still renders the reassurance rather than
 *    an error page — and the write is idempotent, so the mail client's retry
 *    lands correctly. The alternative is a person who believes they are still
 *    subscribed and reports the shop for spam.
 */
export default async function UnsubscribePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  try {
    await unsubscribeByToken(getDb(), token);
  } catch {
    /* Never show a stack trace to someone who just wanted to be left alone. */
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-6 text-center">
      <p className="font-sans-luxe text-[10px] uppercase tracking-luxe text-gold">Tareq &amp; Co</p>
      <h1 className="mt-6 font-display text-4xl text-cream">You are unsubscribed</h1>
      <p className="mt-4 text-pretty text-sm leading-relaxed text-mist">
        You will not receive any more promotional email from us. Order updates for anything you
        buy will still reach you — those are not marketing, and we would be leaving you in the
        dark without them.
      </p>
      <Link
        href="/"
        className="mt-10 font-sans-luxe text-[11px] uppercase tracking-wide-luxe text-gold-soft transition-colors hover:text-ivory"
      >
        Return to the shop
      </Link>
    </div>
  );
}
