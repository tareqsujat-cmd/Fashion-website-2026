"use client"; // Error boundaries must be Client Components

/**
 * Last-resort boundary: catches errors thrown by the *root layout* itself,
 * which `error.tsx` cannot reach. It replaces the root layout when active, so
 * it must supply its own <html> and <body>.
 *
 * Deliberately dependency-free — no Tailwind classes, no next/font, no shared
 * components — because the thing that failed may be exactly those. Inline
 * styles with literal brand hexes always render. Metadata exports are not
 * supported here, so the title is set with React's <title>.
 */
export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "2rem",
          textAlign: "center",
          backgroundColor: "#060708",
          backgroundImage:
            "radial-gradient(120% 90% at 50% 0%, #0b1220 0%, #060708 60%, #030405 100%)",
          color: "#f4f1ea",
          fontFamily: "Georgia, 'Times New Roman', serif",
          WebkitFontSmoothing: "antialiased",
        }}
      >
        <title>Something went wrong · Tareq and Co</title>

        <main style={{ maxWidth: "36rem" }}>
          <p
            style={{
              margin: 0,
              fontFamily: "system-ui, sans-serif",
              fontSize: "11px",
              letterSpacing: "0.35em",
              textTransform: "uppercase",
              color: "#c8a96a",
            }}
          >
            Something interrupted
          </p>

          <h1
            style={{
              margin: "1.5rem 0 0",
              fontSize: "clamp(2rem, 6vw, 3.5rem)",
              fontWeight: 400,
              lineHeight: 1.1,
              color: "#f4f1ea",
            }}
          >
            A thread came loose
          </h1>

          <p
            style={{
              margin: "1.25rem auto 0",
              maxWidth: "28rem",
              fontFamily: "system-ui, sans-serif",
              fontSize: "0.95rem",
              lineHeight: 1.7,
              color: "#9aa3af",
            }}
          >
            The page could not be loaded. Please try again — or return to the
            collection.
          </p>

          <div
            style={{
              marginTop: "2.5rem",
              display: "flex",
              flexWrap: "wrap",
              gap: "1rem",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <button
              onClick={() => unstable_retry()}
              style={{
                cursor: "pointer",
                border: "none",
                borderRadius: "999px",
                padding: "1rem 2.5rem",
                backgroundColor: "#f4f1ea",
                color: "#060708",
                fontFamily: "system-ui, sans-serif",
                fontSize: "13px",
                letterSpacing: "0.2em",
                textTransform: "uppercase",
              }}
            >
              Try again
            </button>
            {/* Intentionally a plain <a>, not next/link: the root layout (and
                with it the client router) has failed, so we want a full
                document reload rather than a client-side navigation. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              style={{
                color: "#f4f1ea",
                fontFamily: "system-ui, sans-serif",
                fontSize: "12px",
                letterSpacing: "0.2em",
                textTransform: "uppercase",
                textDecoration: "none",
              }}
            >
              Or return home →
            </a>
          </div>

          {error.digest && (
            <p
              style={{
                marginTop: "2.5rem",
                fontFamily: "system-ui, sans-serif",
                fontSize: "10px",
                letterSpacing: "0.2em",
                textTransform: "uppercase",
                color: "#6b7280",
              }}
            >
              Reference: {error.digest}
            </p>
          )}
        </main>
      </body>
    </html>
  );
}
