// Catalogue data gate: one record or one list page per request, bot screen and per-client throttle (pipeline/lib/catapi.mjs).
// Refusals are logged as JSON lines for Cloudflare Workers Logs / Logpush (event: catalogue_refused | catalogue_throttled).
import { handle, limiter } from '../../../pipeline/lib/catapi.mjs';
const allow = limiter(), files = new Map();
export const onRequest = async ({ request, env }) => {
  const io = {
    asset: async p => { if (files.has(p)) return files.get(p); const r = await env.ASSETS.fetch(new URL(p, request.url)); const v = r.ok ? await r.json() : null; if (files.size > 48) files.clear(); files.set(p, v); return v; },
    log: e => console.log(JSON.stringify({ ...e, ip: request.headers.get('cf-connecting-ip'), ua: (request.headers.get('user-agent') ?? '').slice(0, 160), at: new Date().toISOString() })),
  };
  return (await handle(request, io, allow)) ?? new Response('Not found', { status: 404 });
};
