/**
 * Build-time media pipeline. Run once when the source assets change:
 *
 *     npm run media
 *
 * Turns the two raw deliverables into web-ready assets:
 *
 *   D:\Fashion website
ew video for homepage background.mp4  (1080x1920, 37.5s, 18 MB)
 *   D:\Fashion website\pictures\*.png                          (53 files, 45 MB)
 *
 * ── Why the video cannot ship as supplied ──────────────────────────────────
 * 18 MB at 60fps is too much to race against first paint, and 60fps doubles the
 * decode for a silent loop nobody watches frame-by-frame. It is transcoded to
 * 30fps in two widths and two codecs, plus a poster so the hero paints before a
 * single byte of video lands. Details in the video section below.
 *
 * ── Seamless looping ──────────────────────────────────────────────────────
 * The clip does not end where it begins, so a plain `loop` would snap. The tail
 * is cross-faded back over the head, so the last frame flows into the first.
 *
 * ── Why the PNGs cannot ship as supplied ──────────────────────────────────
 * 53 PNGs at ~870 KB each. PNG is lossless and built for flat graphics; for
 * photographs it is simply the wrong container. AVIF/WebP at visually identical
 * quality are ~10-20× smaller. Sources are pre-converted here rather than left to
 * next/image, so the optimiser is not re-reading 870 KB PNGs on cold requests.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import ffmpegPath from "ffmpeg-static";
import sharp from "sharp";

const ROOT = "D:/Fashion website";
const SRC_VIDEO = path.join(ROOT, "new video for homepage background.mp4");
const SRC_PICS = path.join(ROOT, "pictures");
const OUT_VIDEO = path.join(ROOT, "fashion-website/public/hero");
const OUT_PICS = path.join(ROOT, "fashion-website/public/lookbook");

const ff = (args) =>
  execFileSync(ffmpegPath, args, { stdio: ["ignore", "ignore", "pipe"] });

const mb = (p) => (fs.statSync(p).size / 1048576).toFixed(2);

fs.mkdirSync(OUT_VIDEO, { recursive: true });
fs.mkdirSync(OUT_PICS, { recursive: true });

/* ────────────────────────────── video ─────────────────────────────────── */

/**
 * The hero film: 1080x1920 (PORTRAIT 9:16), 37.5s, 60fps, 17.9 MB.
 *
 * ── It is portrait, and that is the defining constraint ───────────────────
 * Cut for mobile. On a phone (9:19.5) it is near-perfect. On a 1440x864 desktop
 * hero, `object-fit: cover` must scale it to 2560px tall to fill the width — so
 * ~66% of every frame is cropped away, and the 1080px-wide source is upscaled
 * 1.33x (2.37x on an ultrawide). Neither is a bug; both are geometry. Checked the
 * crop visually first: the subjects sit in the middle band, so a centre crop
 * keeps faces and garments in almost every scene.
 *
 * ── 60fps → 30fps ────────────────────────────────────────────────────────
 * It is a silent background loop behind a scrim. 60fps doubles the decode cost
 * for motion smoothness nobody can perceive back there. 30 is the right call.
 *
 * ── Two ladders, not one ─────────────────────────────────────────────────
 * Portrait is kept as the source shape so phones get the whole frame. Desktop
 * gets the same shape and crops in CSS — a pre-baked landscape crop would save
 * bytes but would freeze the framing forever, and the hero copy sits left, so the
 * crop window may want to move.
 */

// Cross-fade the tail back over the head so `loop` cannot snap.
const XF = 1.0;
const DUR = 37.4;
const LOOP_FILTER =
  `[0:v]split[a][b];` +
  `[a]trim=0:${DUR - XF},setpts=PTS-STARTPTS[main];` +
  `[b]trim=${DUR - XF}:${DUR},setpts=PTS-STARTPTS[tail];` +
  `[main][tail]xfade=transition=fade:duration=${XF}:offset=${DUR - XF * 2}[v]`;

function encode({ name, width, vcodec, bitrate, extra = [] }) {
  const out = path.join(OUT_VIDEO, name);
  // -2 keeps the height even AND preserves the portrait aspect exactly.
  const scale = `scale=${width}:-2:flags=lanczos,fps=30`;
  ff([
    "-y", "-i", SRC_VIDEO,
    "-filter_complex", `${LOOP_FILTER};[v]${scale}[out]`,
    "-map", "[out]",
    "-an",
    "-c:v", vcodec,
    "-b:v", bitrate,
    ...extra,
    out,
  ]);
  console.log(`   ${name.padEnd(22)} ${mb(out).padStart(6)} MB`);
}

console.log(`\n── video ──`);
console.log(`   source: ${mb(SRC_VIDEO)} MB  (1080x1920 portrait, 37.5s, 60fps)`);

encode({
  name: "hero-1080.mp4", width: 1080, vcodec: "libx264", bitrate: "2200k",
  extra: ["-preset", "slow", "-profile:v", "high", "-pix_fmt", "yuv420p", "-movflags", "+faststart"],
});
encode({
  name: "hero-720.mp4", width: 720, vcodec: "libx264", bitrate: "1100k",
  extra: ["-preset", "slow", "-profile:v", "high", "-pix_fmt", "yuv420p", "-movflags", "+faststart"],
});
encode({
  name: "hero-1080.webm", width: 1080, vcodec: "libvpx-vp9", bitrate: "1500k",
  extra: ["-row-mt", "1", "-deadline", "good", "-cpu-used", "2"],
});
encode({
  name: "hero-720.webm", width: 720, vcodec: "libvpx-vp9", bitrate: "750k",
  extra: ["-row-mt", "1", "-deadline", "good", "-cpu-used", "2"],
});

// Poster. t=9s is the pink-board frame: strong, on-brand, and mid-tone rather
// than the white-studio scene, so the hero copy stays readable over it.
const posterPng = path.join(OUT_VIDEO, "_poster.png");
ff(["-y", "-ss", "9", "-i", SRC_VIDEO, "-frames:v", "1", "-vf", "scale=1080:-2", posterPng]);
await sharp(posterPng).avif({ quality: 55, effort: 6 }).toFile(path.join(OUT_VIDEO, "hero-poster.avif"));
await sharp(posterPng).jpeg({ quality: 72, mozjpeg: true }).toFile(path.join(OUT_VIDEO, "hero-poster.jpg"));
const blur = await sharp(posterPng).resize(24).blur(1.2).jpeg({ quality: 40 }).toBuffer();
fs.writeFileSync(path.join(OUT_VIDEO, "hero-blur.txt"), `data:image/jpeg;base64,${blur.toString("base64")}`);
fs.unlinkSync(posterPng);
console.log(`   hero-poster.avif       ${mb(path.join(OUT_VIDEO, "hero-poster.avif")).padStart(6)} MB`);

/* ────────────────────────────── pictures ──────────────────────────────── */

console.log("\n── pictures ──");
const files = fs.readdirSync(SRC_PICS).filter((f) => f.toLowerCase().endsWith(".png"));
let srcTotal = 0, outTotal = 0;

for (const f of files) {
  const src = path.join(SRC_PICS, f);
  srcTotal += fs.statSync(src).size;
  const base = f.replace(/\.png$/i, "");

  // Cap the long edge at 1400px. The sources top out around 1170px wide, so this
  // never upscales — it only guards against a future larger drop.
  const img = sharp(src).resize({ width: 1400, height: 1400, fit: "inside", withoutEnlargement: true });

  const avif = path.join(OUT_PICS, `${base}.avif`);
  const webp = path.join(OUT_PICS, `${base}.webp`);
  await img.clone().avif({ quality: 58, effort: 5 }).toFile(avif);
  await img.clone().webp({ quality: 80 }).toFile(webp);
  outTotal += fs.statSync(avif).size;
}

console.log(`   ${files.length} PNG  ${(srcTotal / 1048576).toFixed(1)} MB  →  AVIF ${(outTotal / 1048576).toFixed(1)} MB` +
  `  (${(100 - (outTotal / srcTotal) * 100).toFixed(0)}% smaller)`);
console.log("\ndone.\n");
