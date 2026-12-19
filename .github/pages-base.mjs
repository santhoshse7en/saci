// Test deploy only: GitHub Pages serves this repo under /<repo>/, but the site's paths start at the domain root.
// Prefix every root-relative path that points at a top-level entry of the site with the base, in a copy made
// by the workflow (the committed site/dist is never changed). Usage: node .github/pages-base.mjs site/dist /saci
import fs from 'node:fs';
import path from 'node:path';

const [dir, base] = process.argv.slice(2);
if (!dir || !/^\/[\w.-]+$/.test(base ?? '')) { console.error('usage: pages-base.mjs <dir> /<base>'); process.exit(1); }

// Top-level names: folders and files, with .html dropped (/compare serves compare.html).
const names = fs.readdirSync(dir).map(n => n.replace(/\.html$/, '')).filter(n => n && n !== '404')
  .map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length);
const re = new RegExp(`(["'\`(=])/(${names.join('|')})(?=[/"'\`?#)\\s]|$)`, 'g');
const home = /\b(href|action)="\/"/g;

let files = 0, hits = 0;
const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
  const p = path.join(d, e.name);
  if (e.isDirectory()) { walk(p); continue; }
  if (!/\.(html|css|js|json|xml|webmanifest|txt)$/.test(e.name)) continue;
  const src = fs.readFileSync(p, 'utf8');
  let n = 0;
  const out = src.replace(re, (_, q, name) => { n++; return `${q}${base}/${name}`; }).replace(home, (_, a) => { n++; return `${a}="${base}/"`; });
  if (n) { fs.writeFileSync(p, out); files++; hits += n; }
} };
walk(dir);
console.log(`pages-base: ${hits} paths in ${files} files prefixed with ${base}`);
