import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FONT_DIR = path.join(ROOT, 'node_modules/@fontsource/jetbrains-mono/files');
const fontCache = {};
const loadFont = (w) =>
  (fontCache[w] ??= fs.readFileSync(path.join(FONT_DIR, `jetbrains-mono-latin-${w}-normal.woff2`)));

export const FONT = "'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";
export const CW = 0.6; // monospace advance in em
export const tw = (s, size) => String(s).length * size * CW;

export const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const seedOf = (s) => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
/** Interpolate n shades across the palette stops (used for the 7 shade face). */
export function shades(stops, n) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const p = (k / (n - 1)) * (stops.length - 1);
    const i = Math.min(Math.floor(p), stops.length - 2);
    const f = p - i;
    const a = toRgb(stops[i]);
    const b = toRgb(stops[i + 1]);
    out.push(toHex(a.map((v, j) => v + (b[j] - v) * f)));
  }
  return out;
}

export function wrap(text, max, maxLines = 99) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max) {
      if (cur) lines.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const cut = lines.slice(0, maxLines);
    cut[maxLines - 1] = cut[maxLines - 1].slice(0, Math.max(0, max - 3)).replace(/\s+$/, '') + '...';
    return cut;
  }
  return lines;
}
export const clip = (s, max) => (s.length > max ? s.slice(0, max - 3) + '...' : s);

// ---- animation kinds: every one is "build -> hold -> clear" on a shared timeline ----
const KINDS = {
  pop: ['opacity:0;transform:scale(.2)', 'opacity:1;transform:scale(1.15)', 'opacity:1;transform:scale(1)'],
  fade: ['opacity:0', 'opacity:1', 'opacity:1'],
  drop: ['opacity:0;transform:translateY(-30px)', 'opacity:1;transform:translateY(3px)', 'opacity:1;transform:translateY(0)'],
  flip: ['opacity:0;transform:scaleX(0)', 'opacity:1;transform:scaleX(1.06)', 'opacity:1;transform:scaleX(1)'],
  grow: ['transform:scaleY(0)', 'transform:scaleY(1)', 'transform:scaleY(1)']
};
const CLEAR_FROM = 86; // % of the loop where the card starts to clear
const CLEAR_TO = 91;
const q = (n) => Math.round(n * 2) / 2; // quantise to 0.5 %

export class Card {
  constructor({ id, w, h, mode, theme, T = 12, title }) {
    this.id = id;
    this.w = w;
    this.h = h;
    this.mode = mode;
    this.t = { ...theme, sq: theme.squares };
    this.T = T;
    this.title = title;
    this.body = [];
    this.defs = [];
    this.kfs = new Map();
    this.rawCss = [];
    this.chars = { 400: new Set(' '), 700: new Set(' ') };
    this.sampleNote = false;
  }

  add(s) {
    this.body.push(s);
    return this;
  }

  /** Register a keyframe and return its class list. */
  anim(kind, startSec, durSec = 0.45, extraCls = '') {
    const T = this.T;
    const d = Math.max(0.5, q((durSec / T) * 100));
    let s = q((startSec / T) * 100);
    s = Math.max(0, Math.min(s, CLEAR_FROM - 4 - d));
    const name = `${kind[0]}${Math.round(s * 10)}x${Math.round(d * 10)}`;
    if (!this.kfs.has(name)) {
      const [from, mid, rest] = KINDS[kind];
      const sel0 = s > 0 ? `0%,${s}%` : '0%';
      this.kfs.set(
        name,
        `@keyframes ${name}{${sel0}{${from}}${+(s + d * 0.55).toFixed(2)}%{${mid}}${+(s + d).toFixed(2)}%,${CLEAR_FROM}%{${rest}}${CLEAR_TO}%,100%{${from}}}` +
          `.${name}{animation:${name} ${T}s ease-out infinite both}`
      );
    }
    return `a ${extraCls ? extraCls + ' ' : ''}${name}`;
  }

  cls(anim) {
    return anim ? ` class="${anim}"` : '';
  }

  rect(x, y, w, h, { fill, rx = 2, stroke, sw = 1, anim, op, extra = '' } = {}) {
    return (
      `<rect x="${+x.toFixed(2)}" y="${+y.toFixed(2)}" width="${+w.toFixed(2)}" height="${+h.toFixed(2)}" rx="${rx}"` +
      ` fill="${fill ?? 'none'}"${stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}` +
      `${op != null ? ` opacity="${op}"` : ''}${this.cls(anim)} ${extra}/>`
    );
  }

  /** Many static squares as one path (rounded via round-joined stroke). */
  staticSquares(cells, size, fill) {
    if (!cells.length) return '';
    const r = 1.4;
    const s = size - 2 * r;
    const d = cells.map(([x, y]) => `M${+(x + r).toFixed(1)} ${+(y + r).toFixed(1)}h${s}v${s}h${-s}z`).join('');
    return `<path d="${d}" fill="${fill}" stroke="${fill}" stroke-width="${2 * r}" stroke-linejoin="round"/>`;
  }

  text(x, y, str, { size = 14, weight = 400, fill, anchor = 'start', anim, extra = '' } = {}) {
    for (const ch of String(str)) this.chars[weight].add(ch);
    return (
      `<text x="${+x.toFixed(2)}" y="${+y.toFixed(2)}" font-size="${size}" font-weight="${weight}"` +
      ` fill="${fill ?? this.t.text}"${anchor !== 'start' ? ` text-anchor="${anchor}"` : ''}${this.cls(anim)} ${extra}>${esc(str)}</text>`
    );
  }

  g(inner, { anim, transform } = {}) {
    return `<g${transform ? ` transform="${transform}"` : ''}${this.cls(anim)}>${inner}</g>`;
  }

  sampleLabel() {
    this.sampleNote = true;
    const label = 'Sample data';
    const size = 12;
    const w = tw(label, size) + 20;
    return (
      this.rect(this.w - 24 - w, 20, w, 24, { fill: 'none', stroke: this.t.border, sw: 1.2, rx: 4 }) +
      this.text(this.w - 24 - w / 2, 36, label, { size, fill: this.t.sub, anchor: 'middle' })
    );
  }

  async build() {
    const faces = [];
    for (const w of [400, 700]) {
      const chars = [...this.chars[w]].join('');
      if (chars.length <= 1) continue;
      const sub = await subsetFont(loadFont(w), chars, { targetFormat: 'woff2' });
      faces.push(
        `@font-face{font-family:'JetBrains Mono';font-weight:${w};font-style:normal;src:url(data:font/woff2;base64,${sub.toString('base64')}) format('woff2')}`
      );
    }
    const css =
      faces.join('') +
      `text{font-family:${FONT}}` +
      `.a{transform-box:fill-box;transform-origin:center}.top{transform-origin:50% 0}` +
      [...this.kfs.values()].join('') +
      this.rawCss.join('') +
      `@media (prefers-reduced-motion:reduce){.a,.sw{animation:none!important}.sw{display:none}}`;
    const { w, h, t } = this;
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(this.title)}">` +
      `<title>${esc(this.title)}</title><style>${css}</style>` +
      (this.defs.length ? `<defs>${this.defs.join('')}</defs>` : '') +
      `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="14" fill="${t.card}" stroke="${t.border}"/>` +
      this.body.join('') +
      `</svg>\n`
    );
  }
}
