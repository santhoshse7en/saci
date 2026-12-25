// Test deploy only: GitHub Pages serves this repo under /<repo>/, but the site's paths start at the domain root.
// Prefix every root-relative path that points at a top-level entry of the site with the base, in a copy made
// by the workflow (the committed site/dist is never changed). With a third argument, the site's own address in
// canonical links, share images, structured data, sitemap.xml and robots.txt becomes that origin plus the base.
// Usage: node .github/pages-base.mjs site/dist /saci https://<owner>.github.io
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const [dir, base, origin] = process.argv.slice(2);
if (!dir || !/^\/[\w.-]+$/.test(base ?? '')) { console.error('usage: pages-base.mjs <dir> /<base> [https://<host>]'); process.exit(1); }
if (origin && !/^https:\/\/[\w.-]+$/.test(origin)) { console.error('pages-base: the origin must look like https://<host>'); process.exit(1); }
const BUILT = 'https://kollywood-analysis.pages.dev'; // default SITE_URL of the build (pipeline/12_site.mjs in the source repo)

// Top-level names: folders and files, with .html dropped (/compare serves compare.html).
const names = fs.readdirSync(dir).map(n => n.replace(/\.html$/, '')).filter(n => n && n !== '404')
  .map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length);
const re = new RegExp(`(["'\`(=])/(${names.join('|')})(?=[/"'\`?#)\\s]|$)`, 'g');
const home = /\b(href|action)="\/"/g;

// The Films page adds the base to the film paths in its list itself (site/assets/filmspage.js), so that file stays as built.
const skip = new Set([path.join(dir, 'data/cat/lists/archive.json')]);

let files = 0, hits = 0, urls = 0;
const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
  const p = path.join(d, e.name);
  if (e.isDirectory()) { walk(p); continue; }
  if (!/\.(html|css|js|json|xml|webmanifest|txt)$/.test(e.name) || skip.has(p)) continue;
  const src = fs.readFileSync(p, 'utf8');
  let n = 0;
  const out = src.replace(re, (_, q, name) => { n++; return `${q}${base}/${name}`; }).replace(home, (_, a) => { n++; return `${a}="${base}/"`; })
    .replaceAll(BUILT, s => { if (!origin) return s; n++; urls++; return origin + base; });
  if (n) { fs.writeFileSync(p, out); files++; hits += n; }
} };
walk(dir);
console.log(`pages-base: ${hits - urls} paths in ${files} files prefixed with ${base}`);
if (origin) console.log(`pages-base: ${urls} addresses changed from ${BUILT} to ${origin}${base}`);

// Catalogue records without a pre-rendered page (functions/ on Cloudflare): see pages-catalogue.js.
const here = path.dirname(fileURLToPath(import.meta.url)), lib = path.join(here, '../pipeline/lib'), assets = path.join(dir, 'assets');
for (const m of ['catapi.mjs', 'routes.mjs']) fs.copyFileSync(path.join(lib, m), path.join(assets, m));
const shim = fs.readFileSync(path.join(here, 'pages-catalogue.js'), 'utf8').replace("'__BASE__'", JSON.stringify(base));
fs.writeFileSync(path.join(assets, 'pages-catalogue.js'), shim);
const ver = createHash('sha256').update(shim).digest('hex').slice(0, 8);
const insert = (file, before, attr) => {
  const p = path.join(dir, file), src = fs.readFileSync(p, 'utf8');
  if (src.split(before).length !== 2) throw new Error(`pages-base: expected one "${before}" in ${file}`);
  fs.writeFileSync(p, src.replace(before, s => `<script src="${base}/assets/pages-catalogue.js?v=${ver}"${attr}></script>${s}`));
};
insert('404.html', '<title>', ' data-404');
for (const k of ['film', 'person', 'company', 'browse']) insert(`cinema/${k}.html`, `<script src="${base}/assets/catalog.js`, ' defer');
// The Films page reads its list through the same gate. A site build from before its redesign has no filmspage.js.
const films = `<script src="${base}/assets/filmspage.js`, hasFilms = fs.readFileSync(path.join(dir, 'films.html'), 'utf8').includes(films);
if (hasFilms) insert('films.html', films, ' defer');
console.log(`pages-base: catalogue fallback added to 404.html, 4 templates${hasFilms ? ' and films.html' : ' (films.html has no film list script, left alone)'}`);
