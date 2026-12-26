// Pinglow mark (as in docs/static/img/logo.png) with a thicker line for small sizes.
const T = 16;
const I = 100 - T;
const POINTS = `100,100 0,100 0,${I} ${I},${I} ${I},-${I} -${I},-${I} -${I},0 -100,0 -100,-100 100,-100`;
const GRADIENT = '<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="-100" x2="0" y2="100">'
    + '<stop offset="0" stop-color="#17ead9"/><stop offset="1" stop-color="#6078ea"/></linearGradient>';

export function markSvg(): string {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-104 -104 208 208">${GRADIENT}<polygon points="${POINTS}" fill="url(#g)"/></svg>`;
}

export function markFavicon(color?: string): string {
    const svg = color
        ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-150 -150 300 300"><rect x="-150" y="-150" width="300" height="300" rx="66" fill="${color}"/><polygon points="${POINTS}" fill="#fff"/></svg>`
        : markSvg();
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
