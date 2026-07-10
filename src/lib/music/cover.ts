/**
 * Self-generated album art — a soft gradient cover encoded as an inline SVG data
 * URI. No external images, no third-party assets, nothing to license: the whole
 * player (generative synth + these covers) contains zero copyrighted content.
 */
export function makeCover(accent: string): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'>
    <defs>
      <radialGradient id='g' cx='28%' cy='22%' r='95%'>
        <stop offset='0' stop-color='${accent}' stop-opacity='0.9'/>
        <stop offset='55%' stop-color='${accent}' stop-opacity='0.12'/>
        <stop offset='100%' stop-color='#0a0a0f' stop-opacity='0'/>
      </radialGradient>
      <linearGradient id='s' x1='0' y1='1' x2='1' y2='0'>
        <stop offset='0' stop-color='#e6b45a' stop-opacity='0.18'/>
        <stop offset='100%' stop-color='#e6b45a' stop-opacity='0'/>
      </linearGradient>
    </defs>
    <rect width='200' height='200' fill='#08080b'/>
    <rect width='200' height='200' fill='url(#g)'/>
    <rect width='200' height='200' fill='url(#s)'/>
  </svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg.replace(/\s+/g, " ").trim())}`;
}
