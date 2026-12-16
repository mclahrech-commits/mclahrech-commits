import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import sharp from 'sharp';
import { Card, ROOT, rng, seedOf, shades, wrap, clip, tw } from './core.mjs';
import { layoutText } from './font5x7.mjs';
import { icon } from './icons.mjs';

const mk = (ctx, mode, o) => new Card({ ...o, mode, theme: ctx.cfg.theme[mode] });

/* ------------------------------------------------------------------ header */
export async function header(ctx, mode) {
  const { cfg } = ctx;
  const p = cfg.profile;
  const c = mk(ctx, mode, { id: 'header', w: 1280, h: 420, T: 12, title: `${p.name}, ${p.role}, ${p.location}` });
  const sq = c.t.sq;
  const R = rng(seedOf(p.name));

  // --- face: photo -> 40x40 grid of rounded squares in 7 shades (animated, rippling in from the corner).
  // Source: profile/photo.png if present, else the avatar fetched from GitHub (profile/data/avatar.png).
  const N = 40, P = 9, S = 8, fx = 50, fy = 30;
  let file = path.join(ROOT, cfg.photo ?? 'profile/photo.png');
  if (!fs.existsSync(file)) file = path.join(ROOT, 'profile/data/avatar.png');
  const empty = [];
  if (fs.existsSync(file)) {
    const meta = await sharp(file).metadata();
    const W = meta.width, H = meta.height, m = Math.min(W, H);
    const f = cfg.photoCrop && cfg.photoCrop.size <= 1 ? cfg.photoCrop : { left: 0.1, top: 0.06, size: 0.81 };
    const cs = Math.round(f.size * m);
    const cl = Math.round((W - m) / 2 + f.left * m);
    const ct = Math.round((H - m) / 2 + f.top * m);
    const { data } = await sharp(file)
      .extract({ left: cl, top: ct, width: Math.min(cs, W - cl), height: Math.min(cs, H - ct) })
      .resize(N, N, { fit: 'cover', kernel: 'lanczos3' })
      .flatten({ background: '#ffffff' })
      .greyscale()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const ramp = shades(sq, 7);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const ox = cl + ((i + 0.5) / N) * cs, oy = ct + ((j + 0.5) / N) * cs;
        const outside = Math.hypot(ox - W / 2, oy - H / 2) > 0.49 * m; // outside the round avatar
        const ink = outside ? 0 : 1 - data[j * N + i] / 255;
        const v = Math.min(1, Math.pow(Math.min(1, ink * 1.5), 1.15));
        const lvl = v < 0.18 ? 0 : Math.max(1, Math.round(v * 6));
        const x = fx + i * P, y = fy + j * P;
        if (lvl === 0) empty.push([x, y]);
        else {
          const start = 0.1 + ((i + j) / (2 * N)) * 1.9 + R() * 0.2;
          c.add(c.rect(x, y, S, S, { fill: ramp[lvl], rx: 2.2, anim: c.anim('pop', start, 0.4) }));
        }
      }
    }
  } else {
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) empty.push([fx + i * P, fy + j * P]);
  }
  c.body.unshift(c.staticSquares(empty, S, sq[0]));

  // --- name grid: random contribution graph, then the name lights up
  const COLS = 47, ROWS = 11, GP = 16, GS = 13, gx = 455, gy = 64;
  const { cells, cols } = layoutText(p.name);
  const off = Math.max(0, Math.floor((COLS - cols) / 2));
  const top = 2;
  const lit = new Set(cells.map(([cx, cy]) => `${cx + off},${cy + top}`));
  const bgEmpty = [];
  const weights = [0.45, 0.4, 0.15]; // background stays muted: empty, light, a few mid squares
  for (let col = 0; col < COLS; col++) {
    for (let row = 0; row < ROWS; row++) {
      const x = gx + col * GP, y = gy + row * GP;
      let r = R(), lvl = 0, acc = 0;
      for (let k = 0; k < weights.length; k++) {
        acc += weights[k];
        if (r < acc) { lvl = k; break; }
        lvl = k;
      }
      if (lvl === 0) bgEmpty.push([x, y]);
      else c.add(c.rect(x, y, GS, GS, { fill: sq[Math.min(lvl, 2)], rx: 2.5, anim: c.anim('pop', 0.2 + (col / COLS) * 1.8 + R() * 0.25, 0.4) }));
    }
  }
  c.body.unshift(c.staticSquares(bgEmpty, GS, sq[0]));

  const litRects = [];
  for (const key of lit) {
    const [col, row] = key.split(',').map(Number);
    const x = gx + col * GP, y = gy + row * GP;
    litRects.push([x, y]);
    const start = 3.0 + ((col - off) / Math.max(1, cols)) * 1.7 + R() * 0.1;
    c.add(c.rect(x, y, GS, GS, { fill: sq[4], rx: 2.5, anim: c.anim('pop', start, 0.35) }));
  }

  // soft light sweep over the lit squares only
  const nameW = cols * GP;
  c.defs.push(
    `<clipPath id="nm">${litRects.map(([x, y]) => `<rect x="${x}" y="${y}" width="${GS}" height="${GS}" rx="2.5"/>`).join('')}</clipPath>`,
    `<linearGradient id="sg"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`
  );
  const dist = nameW + 180;
  c.rawCss.push(
    `@keyframes sweep{0%,50%{transform:translateX(0);opacity:0}51%{opacity:1}60%{transform:translateX(${dist}px);opacity:1}61%,100%{transform:translateX(${dist}px);opacity:0}}` +
      `.sw{animation:sweep 12s linear infinite both}`
  );
  c.add(
    `<g clip-path="url(#nm)"><rect class="sw" x="${gx + off * GP - 180}" y="${gy}" width="180" height="${ROWS * GP}" fill="url(#sg)"/></g>`
  );

  // --- text
  const gridBottom = gy + ROWS * GP;
  c.add(c.text(gx, gy - 14, `github.com/${cfg.github.username}`, { size: 13, fill: c.t.sub, anim: c.anim('fade', 0.8, 0.5) }));
  const lines = wrap(p.role, Math.floor((COLS * GP) / (24 * 0.6)));
  lines.forEach((ln, i) =>
    c.add(c.text(gx, gridBottom + 44 + i * 32, ln, { size: 24, weight: 700, anim: c.anim('fade', 1.0 + i * 0.15, 0.5) }))
  );
  const ly = gridBottom + 44 + lines.length * 32 + 6;
  c.add(c.rect(gx, ly - 11, 11, 11, { fill: sq[3], rx: 2.5, anim: c.anim('pop', 1.4, 0.4) }));
  c.add(c.text(gx + 24, ly, p.location, { size: 18, fill: c.t.sub, anim: c.anim('fade', 1.4, 0.5) }));
  return c.build();
}

/* ------------------------------------------------------------------- about */
export async function about(ctx, mode) {
  const { cfg } = ctx;
  const items = cfg.about;
  const rowH = 56, y0 = 112;
  const h = y0 + (items.length - 1) * rowH + 52;
  const c = mk(ctx, mode, { id: 'about', w: 1280, h, T: 12, title: 'git log of what I am building and learning' });
  const sq = c.t.sq;
  [3, 2, 1].forEach((k, i) => c.add(c.rect(40 + i * 18, 32, 11, 11, { fill: sq[k], rx: 2.5 })));
  c.add(c.text(112, 43, '$ git log --graph --decorate', { size: 16, fill: c.t.sub, anim: c.anim('fade', 0.2, 0.5) }));

  const nodeX = 68;
  const cy = (i) => y0 + i * rowH - 6;
  if (items.length > 1) {
    c.add(c.rect(nodeX - 2, cy(0), 4, cy(items.length - 1) - cy(0), { fill: sq[2], rx: 1, anim: c.anim('grow', 0.5, items.length * 0.55, 'top') }));
  }
  const msgX = 380;
  items.forEach((it, i) => {
    const s = 0.5 + i * 0.55;
    const hash = crypto.createHash('sha1').update(it.message).digest('hex').slice(0, 7);
    c.add(c.rect(nodeX - 8, cy(i) - 8, 16, 16, { fill: i === 0 ? sq[3] : sq[2], rx: 3, anim: c.anim('pop', s, 0.4) }));
    let inner = c.text(110, y0 + i * rowH, hash, { size: 18, weight: 700, fill: sq[3] });
    if (i === 0) inner += c.text(110 + tw(hash, 18) + 14, y0 + i * rowH, '(HEAD -> main)', { size: 18, weight: 700, fill: sq[4] });
    inner += c.text(msgX, y0 + i * rowH, clip(it.message, 76), { size: 16 });
    inner += c.text(1240, y0 + i * rowH, it.tag ?? it.date, { size: 15, fill: c.t.sub, anchor: 'end' });
    c.add(c.g(inner, { anim: c.anim('fade', s + 0.1, 0.5) }));
  });
  return c.build();
}

/* ------------------------------------------------------------------- stack */
export async function stack(ctx, mode) {
  const { cfg } = ctx;
  const tools = cfg.stack.slice(0, 16);
  const per = 8, tile = 120, gap = 14;
  const rows = Math.ceil(tools.length / per);
  const h = 92 + rows * tile + (rows - 1) * gap + 40;
  const c = mk(ctx, mode, { id: 'stack', w: 1280, h, T: 12, title: `Stack: ${tools.map((t) => t.name).join(', ')}` });
  const sq = c.t.sq;
  const gridW = per * tile + (per - 1) * gap;
  const x0 = (1280 - gridW) / 2;
  c.add(c.text(x0, 48, 'Stack', { size: 22, weight: 700, anim: c.anim('fade', 0.2, 0.5) }));
  c.add(c.text(x0 + 100, 48, '$ cat stack.json', { size: 14, fill: c.t.sub, anim: c.anim('fade', 0.3, 0.5) }));
  tools.forEach((t, i) => {
    const x = x0 + (i % per) * (tile + gap);
    const y = 76 + Math.floor(i / per) * (tile + gap);
    const inner =
      c.rect(x, y, tile, tile, { fill: sq[0], rx: 10, stroke: c.t.border, sw: 1.2 }) +
      icon(t.icon, x + tile / 2 - 22, y + 20, 44, c.t.text) +
      c.text(x + tile / 2, y + tile - 16, clip(t.name, 12), { size: 14, weight: 700, anchor: 'middle' });
    c.add(c.g(inner, { anim: c.anim('flip', 0.4 + i * 0.17, 0.5) }));
  });
  return c.build();
}
