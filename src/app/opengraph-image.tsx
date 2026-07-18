import { ImageResponse } from "next/og";
import { SITE } from "@/lib/constants";

// Image metadata — Next injects og:image + dimensions from these exports.
export const alt = `${SITE.name} — ${SITE.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Social share card, generated at build time and cached.
 *
 * Rendered by Satori, which only knows the fonts it is given — so this uses the
 * built-in sans rather than fetching Playfair from Google at build time (an
 * external fetch would make the build fail without network). Wide letter-spaced
 * uppercase carries the house voice without a custom face. To upgrade later,
 * drop a .ttf in the repo and pass it via the `fonts` option.
 *
 * Note: Satori requires an explicit `display: flex` on any element with
 * multiple children.
 */
export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          position: "relative",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#2A1F1B",
          backgroundImage:
            "radial-gradient(900px 560px at 72% 30%, rgba(200,169,106,0.20), rgba(6,7,8,0) 62%)",
        }}
      >
        {/* Couture hairline frame */}
        <div
          style={{
            position: "absolute",
            top: 36,
            right: 36,
            bottom: 36,
            left: 36,
            border: "1px solid rgba(200,169,106,0.30)",
            display: "flex",
          }}
        />

        <div
          style={{
            display: "flex",
            fontSize: 84,
            letterSpacing: 16,
            color: "#f4f1ea",
          }}
        >
          {SITE.shortName}
        </div>

        <div
          style={{
            display: "flex",
            width: 200,
            height: 1,
            backgroundColor: "rgba(200,169,106,0.75)",
            marginTop: 36,
            marginBottom: 36,
          }}
        />

        <div
          style={{
            display: "flex",
            fontSize: 30,
            letterSpacing: 3,
            color: "#c7ccd4",
          }}
        >
          {SITE.tagline}
        </div>

        <div
          style={{
            position: "absolute",
            bottom: 70,
            display: "flex",
            fontSize: 16,
            letterSpacing: 9,
            color: "#6b7280",
          }}
        >
          DHAKA · NEW YORK
        </div>
      </div>
    ),
    { ...size },
  );
}
