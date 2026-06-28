# Deployment Guide — Tareq and Co

This is a **fully static Next.js 16 front end** (no API routes, no middleware, no
database, no auth, no secrets). The optimal host is **Vercel** (zero-config Next 16
support, global CDN, automatic HTTPS/HTTP2, instant rollbacks).

## Prerequisites
- Node `>=20.9` (pinned in `package.json` `engines`)
- The GitHub repo: `https://github.com/tareqsujat-cmd/Fashion-website-2026.git`

## Option A — Deploy via GitHub + Vercel dashboard (recommended)
1. Push the latest code:
   ```bash
   git add -A
   git commit -m "Production hardening: security headers, env-driven site URL"
   git push
   ```
2. Go to https://vercel.com/new → **Import** the `Fashion-website-2026` repo.
3. Vercel auto-detects Next.js. Framework preset: **Next.js**. No build settings needed
   (`npm run build`, output handled automatically).
4. **Environment variable** (Project → Settings → Environment Variables):
   - `NEXT_PUBLIC_SITE_URL = https://<your-vercel-domain>.vercel.app`
     (or your custom domain). This drives canonical URLs, OpenGraph, and the sitemap.
5. Click **Deploy**. First build takes ~1–2 min.

## Option B — Deploy via Vercel CLI
```bash
npm i -g vercel
vercel login            # interactive — requires your account
vercel --prod           # builds and deploys to production
# then set the env var:
vercel env add NEXT_PUBLIC_SITE_URL production
```

## Custom domain (optional)
1. Vercel → Project → **Domains** → add your domain.
2. Point DNS at Vercel (A `76.76.21.21` or the CNAME they show).
3. SSL + HTTPS redirect are automatic.
4. Update `NEXT_PUBLIC_SITE_URL` to the custom domain and redeploy.

## What's already production-ready
- ✅ `next build` passes — 42 routes prerendered (static).
- ✅ Zero TypeScript / ESLint errors or warnings.
- ✅ Security headers in `next.config.ts` (HSTS, nosniff, frame, referrer, permissions); `x-powered-by` removed.
- ✅ SEO: per-page metadata, OpenGraph/Twitter, canonical, `sitemap.xml`, `robots.txt`, Product JSON-LD.
- ✅ Fonts self-hosted via `next/font` (no layout shift). Images via `next/image`.
- ✅ No secrets in the repo; `.env*` is git-ignored.

## Notes / future hardening
- `images.unoptimized: true` is intentional (remote decorative imagery). To use Vercel's
  optimizer instead, remove that flag — imagery already comes via approved remote patterns.
- Add a **Content-Security-Policy** (report-only first) once you can test against the live URL.
- Replace the `~8.7 MB` hero video with a compressed `~2–3 MB` H.264/AV1 encode for a better LCP.
- Optional: enable **Vercel Analytics** + **Speed Insights** (one click in the dashboard).
