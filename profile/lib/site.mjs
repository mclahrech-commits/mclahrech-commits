import { esc } from './core.mjs';
import * as A from './cards1.mjs';
import * as B from './cards2.mjs';

/** Every card: id, size, alt text, builder. */
export function cardList(ctx) {
  const { cfg } = ctx;
  const list = [
    { id: 'header', alt: `${cfg.profile.name}, ${cfg.profile.role}, ${cfg.profile.location}`, build: (m) => A.header(ctx, m) },
    { id: 'about', alt: `git log of my projects: ${cfg.about.map((a) => a.message).join('; ')}`, build: (m) => A.about(ctx, m) },
    { id: 'stack', alt: `Stack: ${cfg.stack.map((s) => s.name).join(', ')}`, build: (m) => A.stack(ctx, m) },
    { id: 'stats', alt: 'GitHub stats: commits, pull requests, issues, stars and repositories as towers of blocks', build: (m) => B.stats(ctx, m) },
    { id: 'languages', alt: 'Most used languages as a 10 by 10 grid where each square is one percent', build: (m) => B.languages(ctx, m) },
    { id: 'streak', alt: 'Contribution graph for the last year with total contributions, current streak and longest streak', build: (m) => B.streak(ctx, m) },
    { id: 'projects-head', alt: 'Projects', build: (m) => B.projectsHead(ctx, m) }
  ];
  cfg.projects.forEach((p, i) =>
    list.push({ id: `project-${i}`, alt: `${p.name}: ${p.description}`, build: (m) => B.projectCard(ctx, m, i) })
  );
  cfg.links.forEach((l, i) => list.push({ id: `link-${i}`, alt: `Open ${l.label}`, build: (m) => B.linkCard(ctx, m, i) }));
  list.push({ id: 'footer', alt: 'git push origin main, Everything up-to-date', build: (m) => B.footer(ctx, m) });
  return list;
}

/**
 * README markup. mode 'auto' uses <picture> + prefers-color-scheme (what GitHub needs);
 * 'light' / 'dark' force one variant (used by the preview page).
 */
export function readme(ctx, { mode = 'auto', src = (id, m) => `profile/cards/${id}-${m}.svg` } = {}) {
  const { cfg } = ctx;
  const alts = Object.fromEntries(cardList(ctx).map((c) => [c.id, c.alt]));
  const pic = (id, width, href) => {
    const alt = esc(alts[id]);
    const body =
      mode === 'auto'
        ? `<picture><source media="(prefers-color-scheme: dark)" srcset="${src(id, 'dark')}"><img src="${src(id, 'light')}" width="${width}" alt="${alt}"></picture>`
        : `<img src="${src(id, mode)}" width="${width}" alt="${alt}">`;
    return href ? `<a href="${esc(href)}">${body}</a>` : body;
  };
  const projects = cfg.projects.map((p, i) => pic(`project-${i}`, '49%', p.url));
  const rows = [];
  for (let i = 0; i < projects.length; i += 2) rows.push(projects.slice(i, i + 2).join('\n'));
  return [
    '<div align="center">',
    pic('header', '100%'),
    pic('projects-head', '100%'),
    ...rows,
    pic('about', '100%'),
    pic('stack', '100%'),
    `${pic('stats', '49%')}\n${pic('languages', '49%')}`,
    pic('streak', '100%'),
    cfg.links.map((l, i) => pic(`link-${i}`, '23%', l.url)).join('\n'),
    pic('footer', '100%'),
    '</div>',
    ''
  ].join('\n\n');
}
