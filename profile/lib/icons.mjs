import * as si from 'simple-icons';

const bySlug = new Map(
  Object.values(si)
    .filter((v) => v && typeof v === 'object' && v.slug && v.path)
    .map((v) => [v.slug, v])
);

// Simple line icons (24x24) for brands simple-icons does not ship.
const LINE = {
  java: '<path d="M4 10h12v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M16 11h2a2 2 0 0 1 0 4h-2"/><path d="M8 3c1 1-1 2 0 3"/><path d="M12 3c1 1-1 2 0 3"/>',
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 10v6"/><path d="M8 7.5h.01"/><path d="M12 16v-6"/><path d="M12 12.5c0-1.5 1-2.5 2.5-2.5S17 11 17 12.5V16"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  code: '<path d="M8 8l-4 4 4 4"/><path d="M16 8l4 4-4 4"/>'
};

export function hasIcon(spec) {
  return spec.startsWith('line:') ? spec.slice(5) in LINE : bySlug.has(spec);
}

/** SVG markup for an icon of `size` px placed at (x,y). */
export function icon(spec, x, y, size, color) {
  const s = size / 24;
  if (spec.startsWith('line:') || !bySlug.has(spec)) {
    const key = spec.startsWith('line:') ? spec.slice(5) : 'code';
    const body = LINE[key] ?? LINE.code;
    return `<g transform="translate(${x} ${y}) scale(${+s.toFixed(3)})" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
  }
  return `<path transform="translate(${x} ${y}) scale(${+s.toFixed(3)})" d="${bySlug.get(spec).path}" fill="${color}"/>`;
}
