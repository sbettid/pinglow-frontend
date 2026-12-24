const LINE = 'stroke="#6f5338" stroke-width="1.5" stroke-linejoin="round"';
const WOOL = `fill="#f3e6d1" ${LINE}`;

export interface LlamaOptions { worried?: boolean; sunglasses?: boolean }

// Banana ear with a tassel, mirrored for the right side.
function ear(side: 1 | -1, worried: boolean): string {
    const m = (x: number) => 30 + side * (x - 30);
    const tilt = worried ? -side * 26 : 0;
    return `<g transform="rotate(${tilt} ${m(24)} 20)">`
        + `<path ${WOOL} d="M${m(24)} 21 C${m(18)} 15 ${m(15)} 7 ${m(18)} 1 C${m(22)} 5 ${m(26)} 12 ${m(27)} 19 Z"/>`
        + `<path fill="#e9b9a6" d="M${m(23.6)} 17 C${m(20)} 13 ${m(18.4)} 8 ${m(19)} 4.5 C${m(21.6)} 8 ${m(23.6)} 12 ${m(24.6)} 16 Z"/>`
        + `<circle cx="${m(18.6)}" cy="13" r="2.6" fill="${side === -1 ? '#e2445c' : '#2bb3a3'}" stroke="#6f5338" stroke-width="0.8"/>`
        + `<path d="M${m(18.6)} 15.4 v4 M${m(17.4)} 15 v3 M${m(19.8)} 15 v3" stroke="${side === -1 ? '#f2b134' : '#e2445c'}" stroke-width="1" stroke-linecap="round"/>`
        + '</g>';
}

function bust({ worried, sunglasses }: LlamaOptions): string {
    const neck = `<path ${WOOL} d="M21 44 Q19 58 17 72 L43 72 Q41 58 39 44 Z"/>`
        + '<path d="M22 52 q2 1.5 4 0 q2 1.5 4 0 q2 1.5 4 0 q2 1.5 4 0 M21 61 q2 1.5 4 0 q2 1.5 4 0 q2 1.5 4 0 q2 1.5 4 0 q2 1.5 4 0" fill="none" stroke="#c9b08f" stroke-width="1" stroke-linecap="round"/>';
    const face = `<ellipse ${WOOL} cx="30" cy="31" rx="11.5" ry="15"/>`
        + `<ellipse fill="#fbf5ea" ${LINE} cx="30" cy="40.5" rx="8.2" ry="6.6"/>`
        + '<ellipse cx="27.2" cy="38.2" rx="1" ry="0.7" fill="#6f5338"/><ellipse cx="32.8" cy="38.2" rx="1" ry="0.7" fill="#6f5338"/>'
        + '<path d="M30 39.6 v2.6" stroke="#6f5338" stroke-width="1.1" stroke-linecap="round"/>';
    const fringe = [24.5, 30, 35.5].map(x => `<circle ${WOOL} cx="${x}" cy="18.5" r="4.4"/>`).join('')
        + '<path fill="#f3e6d1" d="M20.5 21 Q30 16.5 39.5 21 L39.2 24 Q30 20.5 20.8 24 Z"/>';

    let eyes: string, mouth: string, extra = '';
    if (worried) {
        eyes = '<circle cx="24.6" cy="29" r="2.7" fill="#2b2118"/><circle cx="35.4" cy="29" r="2.7" fill="#2b2118"/>'
            + '<circle cx="25.5" cy="28" r="0.9" fill="#fff"/><circle cx="36.3" cy="28" r="0.9" fill="#fff"/>'
            + '<path d="M21 24.6 L26.4 22.6 M39 24.6 L33.6 22.6" stroke="#2b2118" stroke-width="1.5" stroke-linecap="round" fill="none"/>';
        mouth = '<path d="M26 44.6 q2 -1.6 4 0 q2 1.6 4 0" fill="none" stroke="#6f5338" stroke-width="1.3" stroke-linecap="round"/>';
        extra = '<path d="M44.5 21 Q41.8 25.4 44.5 27 Q47.2 25.4 44.5 21 Z" fill="#9fd0ff" stroke="#4f86bf" stroke-width="0.9"/>';
    } else if (sunglasses) {
        eyes = '<rect x="19.6" y="25.6" width="9.2" height="6.2" rx="2.6" fill="#14161c"/><rect x="31.2" y="25.6" width="9.2" height="6.2" rx="2.6" fill="#14161c"/>'
            + '<path d="M28.8 27.8 h2.4" stroke="#14161c" stroke-width="1.5"/><path d="M21.4 27 h2.6" stroke="#fff" stroke-opacity="0.5" stroke-width="1" stroke-linecap="round"/>';
        mouth = '<path d="M26.4 43.4 q1.8 1.6 3.6 0 q1.8 1.6 3.6 0" fill="none" stroke="#6f5338" stroke-width="1.3" stroke-linecap="round"/>';
    } else {
        eyes = '<path d="M22 29.4 q2.6 -2.6 5.2 0 M32.8 29.4 q2.6 -2.6 5.2 0" fill="none" stroke="#2b2118" stroke-width="1.5" stroke-linecap="round"/>'
            + '<path d="M22 28.6 l-1.2 -1 M38 28.6 l1.2 -1" stroke="#2b2118" stroke-width="1" stroke-linecap="round"/>';
        mouth = '<path d="M26.4 43.4 q1.8 1.6 3.6 0 q1.8 1.6 3.6 0" fill="none" stroke="#6f5338" stroke-width="1.3" stroke-linecap="round"/>';
    }
    return neck + ear(-1, !!worried) + ear(1, !!worried) + face + fringe + eyes + mouth + extra;
}

export function llamaSvg(options: LlamaOptions = {}): string {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 0 52 72">${bust(options)}</svg>`;
}

export function llamaFavicon(background: string, options: LlamaOptions = {}): string {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="4 0 52 52">'
        + '<clipPath id="c"><rect x="4" y="0" width="52" height="52" rx="11"/></clipPath>'
        + `<g clip-path="url(#c)"><rect x="4" width="52" height="52" fill="${background}"/>${bust(options)}</g></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
