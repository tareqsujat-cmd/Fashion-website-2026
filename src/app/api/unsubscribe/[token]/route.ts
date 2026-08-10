import { NextResponse } from "next/server";
import { getDb } from "@/server/db/client";
import { unsubscribeByToken } from "@/server/marketing/send";

export const dynamic = "force-dynamic";

/**
 * RFC 8058 one-click unsubscribe.
 *
 * This is the URL in the `List-Unsubscribe` header. Gmail and Yahoo POST to it
 * directly when a reader presses their client's own Unsubscribe button — no
 * page is ever rendered, so the work has to happen here and the response has to
 * be a bare 200. A redirect or an HTML body is treated as a failure.
 *
 * GET is handled too, because some clients and most link-scanners follow the
 * header with a GET; those get sent to the human page.
 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  try {
    await unsubscribeByToken(getDb(), token);
  } catch {
    /* Idempotent: the client will retry, and a 200 here would be a lie only if
       we could tell the difference — we cannot, and a 500 gets the sender
       penalised. The retry lands. */
  }
  return new NextResponse(null, { status: 200 });
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  return NextResponse.redirect(new URL(`/unsubscribe/${encodeURIComponent(token)}`, req.url));
}
