// Draws every card twice (light + dark) into profile/cards/ and writes README.md.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib/core.mjs';
import { loadConfig, loadData } from './lib/data.mjs';
import { cardList, readme } from './lib/site.mjs';

const cfg = loadConfig();
const { d, sample } = loadData(cfg);
const ctx = { cfg, d, sample };
const out = path.join(ROOT, 'profile/cards');
fs.mkdirSync(out, { recursive: true });

const keep = new Set();
for (const card of cardList(ctx)) {
  for (const mode of ['light', 'dark']) {
    const file = `${card.id}-${mode}.svg`;
    fs.writeFileSync(path.join(out, file), await card.build(mode));
    keep.add(file);
  }
}
for (const f of fs.readdirSync(out)) if (f.endsWith('.svg') && !keep.has(f)) fs.unlinkSync(path.join(out, f));

fs.writeFileSync(path.join(ROOT, 'README.md'), readme(ctx));
console.log(`Rendered ${keep.size} SVGs + README.md (${sample ? 'sample data' : 'real GitHub data'}).`);
