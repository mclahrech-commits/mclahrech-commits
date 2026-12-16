import fs from 'node:fs';
import path from 'node:path';
import { ROOT, rng } from './core.mjs';

export const loadConfig = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'profile/config.json'), 'utf8'));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmtDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
};
export const monthOf = (iso) => Number(iso.slice(5, 7)) - 1;
export const MONTH_NAMES = MONTHS;
const weekdayOf = (iso) => new Date(iso + 'T00:00:00Z').getUTCDay();

// Fixed anchor so sample output is stable (no Date.now in rendering).
function sampleData(cfg) {
  const rand = rng(20261215);
  const end = Date.UTC(2026, 11, 12);
  const days = [];
  const start = end - 52 * 7 * 86400000 - 3 * 86400000;
  for (let t = start, i = 0; t <= end; t += 86400000, i++) {
    const iso = new Date(t).toISOString().slice(0, 10);
    const dow = weekdayOf(iso);
    const burst = Math.sin(i / 23) > 0.2;
    let count = 0;
    const p = (burst ? 0.78 : 0.34) * (dow === 0 || dow === 6 ? 0.8 : 1);
    if (rand() < p) count = 1 + Math.floor(Math.pow(rand(), 2) * 9);
    days.push({ date: iso, count, weekday: dow });
  }
  return {
    login: cfg.github.username,
    totals: { commits: 412, pullRequests: 38, issues: 17, stars: 9, repos: 6, followers: 6 },
    calendar: { total: days.reduce((s, d) => s + d.count, 0), days },
    languages: [
      { name: 'JavaScript', size: 40 },
      { name: 'Python', size: 30 },
      { name: 'HTML', size: 20 },
      { name: 'CSS', size: 10 }
    ]
  };
}

export function loadData(cfg) {
  const file = path.join(ROOT, 'profile/data/github.json');
  let raw = null;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {}
  const real = !!(raw && raw.calendar?.days?.length && raw.totals);
  const d = real ? raw : sampleData(cfg);
  if (real && !d.languages?.length) d.languages = [];
  return { d, sample: !real };
}

export function streaks(days) {
  let best = { len: 0, start: -1, end: -1 };
  let cur = 0;
  let curStart = -1;
  days.forEach((d, i) => {
    if (d.count > 0) {
      if (cur === 0) curStart = i;
      cur++;
      if (cur > best.len) best = { len: cur, start: curStart, end: i };
    } else cur = 0;
  });
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--;
  const end = i;
  let len = 0;
  while (i >= 0 && days[i].count > 0) {
    len++;
    i--;
  }
  return { best, current: { len, start: len ? i + 1 : -1, end: len ? end : -1 } };
}

/** Top-4 languages + Other as whole squares out of 100 (largest remainder). */
export function langSquares(languages) {
  const total = languages.reduce((s, l) => s + l.size, 0);
  if (!total) return [];
  const top = languages.slice(0, 4);
  const rest = languages.slice(4).reduce((s, l) => s + l.size, 0);
  const items = top.map((l) => ({ name: l.name, size: l.size }));
  if (rest > 0) items.push({ name: 'Other', size: rest });
  const raw = items.map((it) => (it.size / total) * 100);
  const n = raw.map(Math.floor);
  let left = 100 - n.reduce((a, b) => a + b, 0);
  raw
    .map((v, i) => [v - Math.floor(v), i])
    .sort((a, b) => b[0] - a[0])
    .forEach(([, i]) => {
      if (left-- > 0) n[i]++;
    });
  return items.map((it, i) => ({ name: it.name, n: n[i] }));
}
