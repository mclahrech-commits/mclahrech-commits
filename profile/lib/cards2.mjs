import { Card, rng, seedOf, wrap, clip, tw } from './core.mjs';
import { icon } from './icons.mjs';
import { fmtDate, monthOf, MONTH_NAMES, streaks, langSquares } from './data.mjs';

const mk = (ctx, mode, o) => new Card({ ...o, mode, theme: ctx.cfg.theme[mode] });

/* ------------------------------------------------------------------- stats */
export async function stats(ctx, mode) {
  const t = ctx.d.totals;
  const c = mk(ctx, mode, { id: 'stats', w: 630, h: 380, T: 12, title: 'GitHub stats: commits, pull requests, issues, stars and repositories' });
  const sq = c.t.sq;
  c.add(c.text(40, 48, 'Stats', { size: 22, weight: 700, anim: c.anim('fade', 0.2, 0.5) }));
  c.add(c.text(40, 68, 'commits, PRs, issues: last 12 months. log scale', { size: 12, fill: c.t.sub, anim: c.anim('fade', 0.3, 0.5) }));
  if (ctx.sample) c.add(c.sampleLabel());
  const items = [
    ['commits', t.commits], ['PRs', t.pullRequests], ['issues', t.issues], ['stars', t.stars], ['repos', t.repos]
  ];
  const max = Math.max(...items.map((i) => i[1]), 1);
  const base = 322, bw = 46, bh = 22, step = 26, maxBlocks = 8;
  c.add(c.rect(40, base + 4, 550, 2, { fill: c.t.border, rx: 1 }));
  items.forEach(([label, v], i) => {
    const cx = 95 + i * 110;
    const n = v > 0 ? Math.max(1, Math.round((maxBlocks * Math.log(1 + v)) / Math.log(1 + max))) : 0;
    for (let k = 0; k < n; k++) {
      const y = base - (k + 1) * step + (step - bh);
      c.add(c.rect(cx - bw / 2, y, bw, bh, { fill: sq[Math.min(4, 1 + Math.floor(k / 2))], rx: 4, anim: c.anim('drop', 0.4 + i * 0.3 + k * 0.1, 0.4) }));
    }
    const topY = base - n * step + (step - bh);
    c.add(c.text(cx, topY - 10, String(v), { size: 20, weight: 700, anchor: 'middle', anim: c.anim('fade', 0.6 + i * 0.3 + n * 0.1, 0.4) }));
    c.add(c.text(cx, base + 32, label, { size: 14, fill: c.t.sub, anchor: 'middle' }));
  });
  return c.build();
}

/* --------------------------------------------------------------- languages */
export async function languages(ctx, mode) {
  const c = mk(ctx, mode, { id: 'languages', w: 630, h: 380, T: 12, title: 'Most used languages, 10 by 10 grid where each square is 1 percent' });
  const sq = c.t.sq;
  c.add(c.text(40, 48, 'Languages', { size: 22, weight: 700, anim: c.anim('fade', 0.2, 0.5) }));
  c.add(c.text(40, 68, 'each square = 1% of code in public repos', { size: 12, fill: c.t.sub, anim: c.anim('fade', 0.3, 0.5) }));
  if (ctx.sample) c.add(c.sampleLabel());
  const items = langSquares(ctx.d.languages);
  const colors = [sq[4], sq[3], sq[2], sq[1], sq[0]];
  const cell = [];
  items.forEach((it, i) => { for (let k = 0; k < it.n; k++) cell.push(i); });
  const P = 28, S = 24, gx = 40, gy = 84;
  const empties = [];
  for (let idx = 0; idx < 100; idx++) {
    const x = gx + (idx % 10) * P, y = gy + Math.floor(idx / 10) * P;
    if (idx >= cell.length) { empties.push([x, y]); continue; }
    const col = colors[Math.min(cell[idx], 4)];
    const isOther = items[cell[idx]].name === 'Other';
    c.add(c.rect(x, y, S, S, { fill: col, rx: 4, stroke: isOther ? c.t.border : undefined, anim: c.anim('pop', 0.4 + idx * 0.028, 0.35) }));
  }
  c.body.unshift(c.staticSquares(empties, S, sq[0]));
  items.forEach((it, i) => {
    const y = 120 + i * 44;
    const inner =
      c.rect(352, y - 14, 16, 16, { fill: colors[Math.min(i, 4)], rx: 3, stroke: c.t.border }) +
      c.text(378, y, clip(it.name, 14), { size: 16 }) +
      c.text(590, y, `${it.n}%`, { size: 16, weight: 700, anchor: 'end' });
    c.add(c.g(inner, { anim: c.anim('fade', 0.6 + i * 0.25, 0.5) }));
  });
  if (!items.length) c.add(c.text(352, 130, 'no language data', { size: 14, fill: c.t.sub }));
  return c.build();
}

/* ------------------------------------------------------------------ streak */
export async function streak(ctx, mode) {
  const days = ctx.d.calendar.days;
  const total = ctx.d.calendar.total ?? days.reduce((s, d) => s + d.count, 0);
  const st = streaks(days);
  const c = mk(ctx, mode, { id: 'streak', w: 1280, h: 320, T: 14, title: 'Contribution graph of the last year with total, current and longest streak' });
  const sq = c.t.sq;
  c.add(c.text(40, 46, 'Contributions', { size: 22, weight: 700, anim: c.anim('fade', 0.2, 0.5) }));
  c.add(c.text(220, 46, 'last 12 months', { size: 14, fill: c.t.sub, anim: c.anim('fade', 0.3, 0.5) }));
  if (ctx.sample) c.add(c.sampleLabel());

  const gx = 40, gy = 104, P = 15, S = 12;
  const first = days[0].weekday ?? new Date(days[0].date + 'T00:00:00Z').getUTCDay();
  const max = Math.max(...days.map((d) => d.count), 1);
  const lvl = (n) => (n === 0 ? 0 : Math.min(4, Math.ceil((4 * n) / max)));
  const pos = days.map((d, i) => {
    const wd = d.weekday ?? new Date(d.date + 'T00:00:00Z').getUTCDay();
    return { col: Math.floor((i + first) / 7), row: wd };
  });
  const empties = [];
  let lastMonth = -1;
  days.forEach((d, i) => {
    const { col, row } = pos[i];
    const x = gx + col * P, y = gy + row * P;
    const l = lvl(d.count);
    if (l === 0) empties.push([x, y]);
    else c.add(c.rect(x, y, S, S, { fill: sq[l], rx: 2.5, anim: c.anim('pop', 0.3 + col * 0.035 + row * 0.01, 0.35) }));
    const m = monthOf(d.date);
    if (row === 0 && m !== lastMonth && col < 51) {
      c.add(c.text(x, gy - 10, MONTH_NAMES[m], { size: 11, fill: c.t.sub }));
      lastMonth = m;
    }
  });
  c.body.unshift(c.staticSquares(empties, S, sq[0]));

  // longest streak lights up one day at a time
  const len = st.best.len;
  if (len > 0) {
    const step = Math.min(0.06, 4 / len);
    for (let k = 0; k < len; k++) {
      const { col, row } = pos[st.best.start + k];
      c.add(c.rect(gx + col * P - 0.5, gy + row * P - 0.5, S + 1, S + 1, { fill: sq[3], rx: 2.5, stroke: c.t.text, sw: 1.3, anim: c.anim('pop', 3 + k * step, 0.3) }));
    }
  }

  // legend + note
  c.add(c.text(gx, 262, 'Less', { size: 12, fill: c.t.sub }));
  sq.forEach((col, i) => c.add(c.rect(gx + 40 + i * 17, 252, S, S, { fill: col, rx: 2.5 })));
  c.add(c.text(gx + 40 + 5 * 17 + 6, 262, 'More', { size: 12, fill: c.t.sub }));
  c.add(c.text(gx + 190, 262, 'outlined squares: longest streak', { size: 12, fill: c.t.sub }));

  // numbers
  const range = (a, b) => (a < 0 ? 'no active streak' : a === b ? fmtDate(days[a].date) : `${fmtDate(days[a].date)} - ${fmtDate(days[b].date)}`);
  const blocks = [
    [String(total), 'total contributions', `${fmtDate(days[0].date)} - ${fmtDate(days[days.length - 1].date)}`],
    [`${st.current.len} ${st.current.len === 1 ? 'day' : 'days'}`, 'current streak', range(st.current.start, st.current.end)],
    [`${len} ${len === 1 ? 'day' : 'days'}`, 'longest streak', range(st.best.start, st.best.end)]
  ];
  blocks.forEach(([num, label, dates], i) => {
    const y = 108 + i * 74;
    const inner =
      c.text(900, y, num, { size: 34, weight: 700, fill: sq[3] }) +
      c.text(900, y + 22, label, { size: 14 }) +
      c.text(900, y + 40, dates, { size: 12, fill: c.t.sub });
    c.add(c.g(inner, { anim: c.anim('fade', 1.2 + i * 0.5, 0.6) }));
  });
  return c.build();
}

/* ---------------------------------------------------------------- projects */
export async function projectsHead(ctx, mode) {
  const c = mk(ctx, mode, { id: 'projects-head', w: 1280, h: 120, T: 12, title: 'Projects' });
  const sq = c.t.sq;
  c.add(c.text(40, 62, 'Projects', { size: 28, weight: 700, anim: c.anim('fade', 0.2, 0.5) }));
  c.add(c.text(40, 92, '$ ls ~/projects   (click a card to open the repo)', { size: 14, fill: c.t.sub, anim: c.anim('fade', 0.4, 0.5) }));
  const R = rng(seedOf('projects'));
  const empties = [];
  for (let col = 0; col < 24; col++) {
    for (let row = 0; row < 5; row++) {
      const x = 880 + col * 14, y = 26 + row * 14;
      const l = Math.floor(Math.pow(R(), 1.4) * 5);
      if (l === 0) empties.push([x, y]);
      else c.add(c.rect(x, y, 11, 11, { fill: sq[l], rx: 2.5, anim: c.anim('pop', 0.3 + col * 0.06 + R() * 0.2, 0.35) }));
    }
  }
  c.body.unshift(c.staticSquares(empties, 11, sq[0]));
  return c.build();
}

export async function projectCard(ctx, mode, i) {
  const pr = ctx.cfg.projects[i];
  const c = mk(ctx, mode, { id: `project-${i}`, w: 630, h: 240, T: 12, title: `${pr.name}: ${pr.description}` });
  const sq = c.t.sq;
  const R = rng(seedOf(pr.name));
  // 2x2 repo glyph
  [[0, 0, 1], [1, 0, 3], [0, 1, 3], [1, 1, 4]].forEach(([a, b, k], n) =>
    c.add(c.rect(40 + a * 13, 34 + b * 13, 10, 10, { fill: sq[k], rx: 2.5, anim: c.anim('pop', 0.2 + n * 0.1, 0.35) }))
  );
  c.add(c.text(80, 56, clip(pr.name, 30), { size: 22, weight: 700, fill: c.t.text, anim: c.anim('fade', 0.4, 0.5) }));
  // decorative strip, top right
  const empties = [];
  for (let col = 0; col < 6; col++) for (let row = 0; row < 3; row++) {
    const x = 520 + col * 11, y = 30 + row * 11;
    const l = Math.floor(Math.pow(R(), 1.3) * 5);
    if (l === 0) empties.push([x, y]);
    else c.add(c.rect(x, y, 8, 8, { fill: sq[l], rx: 2, anim: c.anim('pop', 0.3 + col * 0.12 + R() * 0.2, 0.35) }));
  }
  c.body.unshift(c.staticSquares(empties, 8, sq[0]));
  wrap(pr.description, 56, 3).forEach((ln, k) =>
    c.add(c.text(40, 102 + k * 24, ln, { size: 15, anim: c.anim('fade', 0.7 + k * 0.2, 0.5) }))
  );
  c.add(c.rect(40, 167, 12, 12, { fill: sq[3], rx: 3, anim: c.anim('pop', 1.4, 0.35) }));
  c.add(c.text(60, 178, pr.language, { size: 14, anim: c.anim('fade', 1.4, 0.5) }));
  let x = 40;
  pr.tags.slice(0, 3).forEach((tag, k) => {
    const w = tw(tag, 13) + 20;
    const inner = c.rect(x, 194, w, 26, { fill: sq[0], rx: 5, stroke: c.t.border, sw: 1.2 }) + c.text(x + w / 2, 212, tag, { size: 13, fill: c.t.sub, anchor: 'middle' });
    c.add(c.g(inner, { anim: c.anim('pop', 1.7 + k * 0.2, 0.4) }));
    x += w + 10;
  });
  return c.build();
}

/* ------------------------------------------------------------------- links */
export async function linkCard(ctx, mode, i) {
  const l = ctx.cfg.links[i];
  const c = mk(ctx, mode, { id: `link-${i}`, w: 300, h: 92, T: 12, title: `Open ${l.label}` });
  const sq = c.t.sq;
  let sub = l.url.replace(/^mailto:/, '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  sub = clip(sub, 22);
  c.add(c.g(
    c.rect(18, 18, 56, 56, { fill: sq[0], rx: 10, stroke: c.t.border, sw: 1.2 }) + icon(l.icon, 31, 31, 30, c.t.text),
    { anim: c.anim('pop', 0.3 + i * 0.1, 0.45) }
  ));
  c.add(c.text(90, 44, l.label, { size: 20, weight: 700, anim: c.anim('fade', 0.5 + i * 0.1, 0.5) }));
  c.add(c.text(90, 66, sub, { size: 12, fill: c.t.sub, anim: c.anim('fade', 0.6 + i * 0.1, 0.5) }));
  [[0, 1], [1, 3], [2, 4]].forEach(([k, lv]) =>
    c.add(c.rect(272, 24 + k * 16, 10, 10, { fill: sq[lv], rx: 2.5, anim: c.anim('pop', 0.8 + k * 0.15 + i * 0.1, 0.35) }))
  );
  return c.build();
}

/* ------------------------------------------------------------------ footer */
export async function footer(ctx, mode) {
  const c = mk(ctx, mode, { id: 'footer', w: 1280, h: 170, T: 12, title: 'git push origin main, Everything up-to-date' });
  const sq = c.t.sq;
  c.add(c.text(40, 52, '$', { size: 22, weight: 700, fill: sq[3] }));
  c.add(c.text(68, 52, 'git push origin main', { size: 22, anim: c.anim('fade', 0.3, 0.6) }));
  const N = 48, P = 24, S = 18, bx = 40, by = 76;
  const empties = [];
  for (let i = 0; i < N; i++) empties.push([bx + i * P, by]);
  c.body.unshift(c.staticSquares(empties, S, sq[0]));
  for (let i = 0; i < N; i++) {
    c.add(c.rect(bx + i * P, by, S, S, { fill: sq[1 + Math.min(3, Math.floor((i / N) * 4))], rx: 3, anim: c.anim('pop', 1.2 + i * 0.05, 0.3) }));
  }
  c.add(c.rect(40, 126, 14, 14, { fill: sq[3], rx: 3, anim: c.anim('pop', 3.8, 0.4) }));
  c.add(c.text(66, 139, 'Everything up-to-date', { size: 20, weight: 700, anim: c.anim('fade', 3.8, 0.6) }));
  return c.build();
}
