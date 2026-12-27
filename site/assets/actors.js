// Actors, Directors and Studios pages: search, filters, sorting, career facts and the compare tray for the ranking (markup:
// pipeline/lib/actorspage.mjs, directorspage.mjs, studiospage.mjs).
// The table arrives complete and in rank order; this only shows, hides and reorders its rows. Filters live in the URL and
// carry across industries; "home" applies to All India only, where the picker is shown.
(() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const KEYS = ['q', 'home', 'era', 'born', 'span', 'size', 'make', 'conf', 'min', 'sort'], TOP = 25, NUM = new Set(['r', 's', 'k', 'f', 'w', 'm', 'y', 't', 'a']);
  const ONE = $('.dr-hero') ? 'director' : $('.st-hero') ? 'studio' : 'actor', MANY = `${ONE}s`, CAT = { actor: 'stars', director: 'directors', studio: 'production' }[ONE];
  const st = Object.fromEntries(KEYS.map(k => [k, new URLSearchParams(location.search).get(k) ?? '']));
  const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f.'’]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const boards = [];
  // Written once typing pauses: browsers cap history updates and then ignore (Chrome) or throw on (Safari) further ones.
  let saveT = 0;
  const write = () => { saveT = 0; const u = new URL(location.href); for (const k of KEYS) st[k] ? u.searchParams.set(k, st[k]) : u.searchParams.delete(k); try { history.replaceState(null, '', u); } catch { /* over the cap: the filters still work, the link catches up next time */ } };
  const save = () => { clearTimeout(saveT); saveT = setTimeout(write, 250); };
  addEventListener('pagehide', () => { if (saveT) write(); });
  const sortOf = () => { const [k, d] = st.sort.split('-'); const key = NUM.has(k) || k === 'n' ? k : 'r'; return [key, d === 'asc' ? 1 : d === 'desc' ? -1 : key === 'r' || key === 'n' ? 1 : -1]; };

  // ---------- the hero row (Directors, Studios): touch scrolls it natively; here the arrows, a mouse drag and the edge fades ----------
  $$('[data-row]').forEach(row => {
    const ctl = row.parentElement.querySelector('.dr-ctl'), go = ctl ? $$('.dr-go', ctl) : [], calm = matchMedia('(prefers-reduced-motion: reduce)');
    const say = () => { const max = row.scrollWidth - row.clientWidth, x = row.scrollLeft, over = max > 4; row.classList.toggle('on', over); row.classList.toggle('mid', x > 4); row.classList.toggle('end', x > max - 4); if (ctl) { ctl.hidden = !over; go[0].disabled = x <= 4; go[1].disabled = x > max - 4; } };
    row.addEventListener('scroll', say, { passive: true }); new ResizeObserver(say).observe(row);
    go.forEach(b => b.addEventListener('click', () => row.scrollBy({ left: Number(b.dataset.go) * row.clientWidth * .7, behavior: calm.matches ? 'auto' : 'smooth' })));
    let x0 = null, s0 = 0, moved = false;
    row.addEventListener('pointerdown', e => { moved = false; if (e.pointerType === 'mouse' && !e.button) { x0 = e.clientX; s0 = row.scrollLeft; } });
    addEventListener('pointermove', e => { if (x0 === null) return; const dx = e.clientX - x0; if (!moved && Math.abs(dx) < 7) return; moved = true; row.classList.add('drag'); row.scrollLeft = s0 - dx; });
    const up = () => { x0 = null; row.classList.remove('drag'); }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
    row.addEventListener('click', e => { if (moved && e.detail) { moved = false; e.preventDefault(); } }, true); // the end of a drag is not a press
    row.addEventListener('dragstart', e => e.preventDefault());
  });

  function setup(block) {
    const table = $('.ar-t', block); if (!table || table.dataset.ready) return; table.dataset.ready = '1';
    const body = table.tBodies[0], rows = [...body.rows], limited = $$('[data-limited] li', block).map(l => l.textContent.trim());
    const tools = $('.ar-tools', block), count = $('[data-count]', block), chips = $('.ar-chips', block), none = $('.ar-none', block), allBtn = $('[data-all]', block);
    const ths = $$('th[data-sort]', table), ctl = k => tools && $(`[data-k="${k}"]`, tools);
    let all = false, facts = [], order = rows, sorted = 'r1';
    rows.forEach((r, i) => { r.dataset.i = i + 1; }); // place in the published order: unique, unlike a shared rank
    // Career facts, fetched once when a row is first opened; files keep rank order (data-per: rows in each numbered file).
    const PER = Number(table.dataset.per) || rows.length;
    const loadFacts = r => { const n = Math.floor((Number(r.dataset.i) - 1) / PER); return facts[n] ??= fetch(table.dataset.facts.replace('{n}', n)).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(x => { const t = document.createElement('template'); t.innerHTML = x.html; return [...t.content.children]; }).catch(e => { facts[n] = null; throw e; }).then(l => l[(Number(r.dataset.i) - 1) % PER]); };
    const names = new Map(rows.map(r => [r, norm(r.dataset.n)]));
    // A value this industry's list does not offer (e.g. a decade nobody debuted in) is not applied here.
    const val = k => { const c = ctl(k); return !c ? '' : c.tagName === 'SELECT' && ![...c.options].some(o => o.value === st[k]) ? '' : st[k]; };
    // Part of a name, or initials and joined words from the start of a word ("ntr", "mohan lal").
    const nameHit = (n, q) => { if (n.includes(q)) return true; const w = n.split(' '), j = q.replace(/ /g, ''); return w.some((_, i) => w.slice(i).join('').startsWith(j)); };
    const detailOf = r => r.nextElementSibling?.classList.contains('ar-row2') ? r.nextElementSibling : null;

    const draw = () => {
      const q = norm(val('q')), f = { h: val('home'), d: val('era'), b: val('born'), l: val('span'), z: val('size'), g: val('make'), c: val('conf') }, min = Number(val('min')) || 0, [key, dir] = sortOf();
      const on = !!(q || min || Object.values(f).some(Boolean));
      const v = r => key === 'n' ? names.get(r) : r.dataset[key] === '' ? null : Number(r.dataset[key]);
      const moved = sorted !== key + dir; sorted = key + dir;
      if (moved) order = [...rows].sort((a, b) => { const x = v(a), y = v(b); if (x === y) return a.dataset.i - b.dataset.i; if (x == null) return 1; if (y == null) return -1; return (x < y ? -1 : 1) * dir; });
      let hits = 0, shown = 0;
      for (const r of order) {
        const ok = (!q || nameHit(names.get(r), q)) && Object.entries(f).every(([k, x]) => !x || r.dataset[k] === x) && Number(r.dataset.f) >= min; if (ok) hits++;
        r.hidden = !ok || (!on && !all && hits > TOP); if (!r.hidden) shown++;
        const d = detailOf(r); if (moved) body.append(r); if (d) { d.hidden = r.hidden; if (moved) body.append(d); }
      }
      table.classList.toggle('flat', key !== 'r' || dir !== 1);
      ths.forEach(h => h.dataset.sort === key ? h.setAttribute('aria-sort', dir === 1 ? 'ascending' : 'descending') : h.removeAttribute('aria-sort'));
      table.closest('.ar-tw').hidden = !hits; none.hidden = !!hits;
      if (!hits) { const lim = q && limited.filter(n => nameHit(norm(n), q));
        $('[data-none]', none).textContent = lim?.length ? `${lim.join(', ')} ${lim.length === 1 ? 'is' : 'are'} not ranked yet: too few films have a confirmed worldwide gross.` : `No ranked ${ONE} matches these filters. ${MANY[0].toUpperCase()}${MANY.slice(1)} without enough researched films are not ranked.`; }
      if (count) count.textContent = on ? `${hits} of ${rows.length} ${MANY} match` : shown < rows.length ? `Showing ${shown} of ${rows.length} ${MANY}` : `${rows.length} ranked ${MANY}`;
      allBtn.hidden = on || all || rows.length <= TOP; allBtn.textContent = `Show all ${rows.length} ${MANY}`;
      if (!tools) return;
      for (const k of KEYS) { const c = ctl(k); if (!c || document.activeElement === c && k === 'q') continue; c.value = k === 'sort' ? (key === 'r' ? '' : key) : val(k); }
      const act = ['home', 'era', 'born', 'span', 'size', 'make', 'conf', 'min'].filter(k => val(k)), ft = $('.ar-ft', tools); ft.textContent = act.length ? `Filters (${act.length})` : 'Filters';
      chips.replaceChildren(...[...(q ? ['q'] : []), ...act].map(k => { const b = document.createElement('button'), c = ctl(k), l = k === 'q' ? `“${st.q}”` : `${c.previousElementSibling.textContent}: ${c.selectedOptions[0].textContent.replace(/ \(\d+\)$/, '')}`;
        b.type = 'button'; b.dataset.drop = k; b.setAttribute('aria-label', `Remove filter ${l}`); b.append(l, Object.assign(document.createElement('span'), { textContent: ' ×', ariaHidden: 'true' })); return b; }),
        ...(on ? [Object.assign(document.createElement('button'), { type: 'button', className: 'ar-clr', textContent: 'Clear all' })] : []));
      $('.ar-clr', chips)?.setAttribute('data-clear', '');
    };
    const change = () => { save(); boards.forEach(b => b()); };

    ths.forEach(h => { const b = document.createElement('button'); b.type = 'button'; b.append(...h.childNodes); h.append(b);
      b.addEventListener('click', () => { const [k, d] = sortOf(), n = h.dataset.sort; st.sort = n !== k ? (n === 'r' ? '' : n) : `${n}-${d === 1 ? 'desc' : 'asc'}`; change(); }); });
    tools?.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; st[k] = e.target.value; change(); });
    $('.ar-ft', block)?.addEventListener('click', e => { const o = e.currentTarget.getAttribute('aria-expanded') !== 'true'; e.currentTarget.setAttribute('aria-expanded', String(o)); tools.classList.toggle('open', o); });
    allBtn.addEventListener('click', () => { all = true; const next = order.find(r => r.hidden); draw(); $('a', next ?? rows[0])?.focus({ preventScroll: true }); });
    block.addEventListener('click', e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.drop) { st[t.dataset.drop] = ''; if (t.dataset.drop === 'q') ctl('q').value = ''; change(); ($('button', chips) ?? ctl('q')).focus(); }
      else if (t.hasAttribute('data-clear')) { for (const k of KEYS) if (k !== 'sort') st[k] = ''; if (tools) ctl('q').value = ''; change(); ctl('q')?.focus(); }
      else if (t.classList.contains('ar-exp')) {
        const r = t.closest('tr'), open = t.getAttribute('aria-expanded') !== 'true'; t.setAttribute('aria-expanded', String(open));
        if (!open) { detailOf(r)?.remove(); t.removeAttribute('aria-controls'); return; }
        const d = document.createElement('tr'), c = document.createElement('td'); d.className = 'ar-row2'; d.id = `ar-x-${block.dataset.ind}-${r.dataset.i}`; t.setAttribute('aria-controls', d.id); d.setAttribute('role', 'row'); c.setAttribute('role', 'cell'); c.colSpan = r.cells.length;
        c.innerHTML = `<p class="muted small" role="status">Loading ${ONE === "studio" ? "films" : "career facts"}…</p>`; d.append(c); r.after(d);
        loadFacts(r).then(x => c.replaceChildren(x.cloneNode(true))).catch(() => { c.innerHTML = `<p class="muted small" role="status">${ONE === 'studio' ? 'Films' : 'Career facts'} could not be loaded. Close and open the row to try again.</p>`; });
      }
    });
    boards.push(draw); draw();
  }

  // ---------- compare tray: two actors, kept while the industry or the filters change ----------
  const picks = []; let tray = null;
  const live = Object.assign(document.createElement('p'), { className: 'sr' }); live.setAttribute('role', 'status'); document.body.append(live);
  const say = t => { live.textContent = t; };
  // Where focus goes once a pick is removed: the actor still picked, else that actor's Compare button, else the search box.
  const back = id => { const f = (tray.hidden ? null : $('.ar-slots button', tray)) ?? $$('.ar-cmp').find(b => b.dataset.cmpId === id && b.offsetParent) ?? $$('.ar-q input').find(x => x.offsetParent); f?.focus({ preventScroll: true }); };
  const drawTray = () => {
    if (!tray) { tray = document.createElement('div'); tray.className = 'ar-tray'; tray.setAttribute('role', 'region'); tray.setAttribute('aria-label', `Compare two ${MANY}`); document.body.append(tray);
      tray.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const gone = picks[Number(b.dataset.i ?? 0)]; if (b.dataset.i) picks.splice(Number(b.dataset.i), 1); else picks.length = 0; drawTray(); say(`${gone.n} removed from comparison.`); back(gone.id); }); }
    tray.hidden = !picks.length; document.body.classList.toggle('ar-traying', !!picks.length);
    tray.replaceChildren();
    const slots = document.createElement('div'); slots.className = 'ar-slots';
    for (const i of [0, 1]) { const p = picks[i], s = document.createElement(p ? 'button' : 'span'); s.className = 'ar-slot'; if (p) { s.type = 'button'; s.dataset.i = i; s.setAttribute('aria-label', `Remove ${p.n} from comparison`); if (p.img) s.append(Object.assign(new Image(28, 28), { src: p.img, alt: '' })); s.append(p.n, Object.assign(document.createElement('span'), { textContent: '×', ariaHidden: 'true' })); } else s.textContent = `Pick another ${ONE}`; slots.append(s); }
    tray.append(slots);
    if (picks.length === 2) tray.append(Object.assign(document.createElement('a'), { className: 'btn btn-gold', textContent: 'Compare', href: `/compare?cat=${CAT}&vs=${picks.map(p => encodeURIComponent(p.id)).join(',')}#cmp-${CAT}` }));
    else tray.append(Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-soft', textContent: 'Cancel' }));
    $$('.ar-cmp').forEach(b => { const on = picks.some(p => p.id === b.dataset.cmpId); b.setAttribute('aria-pressed', String(on)); b.disabled = !on && picks.length === 2; b.title = b.disabled ? `Two ${MANY} are picked. Remove one to change the pair.` : ''; b.firstElementChild.textContent = on ? '✓' : '+'; });
  };
  document.addEventListener('click', e => { const b = e.target.closest('.ar-cmp'); if (!b) return; const i = picks.findIndex(p => p.id === b.dataset.cmpId), r = b.closest('tr');
    if (i >= 0) picks.splice(i, 1); else if (picks.length < 2) picks.push({ id: b.dataset.cmpId, n: r.dataset.n, img: $('img', r)?.src }); drawTray();
    say(i >= 0 ? `${r.dataset.n} removed from comparison.` : picks.length === 2 ? `${picks[0].n} and ${picks[1].n} are ready to compare.` : `${r.dataset.n} picked. Pick another ${ONE} to compare.`);
    if (i < 0 && picks.length === 2 && e.detail === 0) $('a', tray).focus({ preventScroll: true }); }); // picked by keyboard: go to the link, which sits at the end of the page

  // ---------- career-pattern table: fetched when it is first opened ----------
  const app = window.SACIinit;
  const lazy = root => $$('.ar-lazy', root).forEach(d => { if (d.dataset.ready) return; d.dataset.ready = '1'; let busy = false;
    d.addEventListener('toggle', () => { if (!d.open || !d.dataset.src || busy) return; busy = true; const box = d.lastElementChild;
      fetch(d.dataset.src).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(x => { box.innerHTML = x.html; d.removeAttribute('data-src'); app?.(box); })
        .catch(() => { box.innerHTML = '<p class="muted" role="status">The table could not be loaded. Close and open it to try again.</p>'; }).finally(() => { busy = false; }); }); });

  // ---------- photos that fail to load: the same initials an actor without a photo gets ----------
  const noPhoto = img => { const n = img.closest('tr')?.dataset.n ?? $('.dr-nm,.si-cn,a', img.closest('.ar-p,.dr-fa,.si-cls li') ?? img.parentElement)?.textContent ?? '';
    const s = document.createElement('span'), logo = img.closest('.av-lg'); s.className = img.closest('.dr-ph') ? 'dr-in' : `${logo ? 'av' : img.className} av-i`; s.setAttribute('aria-hidden', 'true'); s.textContent = n.split(/\s+/).filter(w => /^\p{L}/u.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?'; (logo ?? img).replaceWith(s); };
  const main = $('#main'), photo = 'img.av,.dr-ph img,.av-lg img';
  main.addEventListener('error', e => { if (e.target.matches?.(photo)) noPhoto(e.target); }, true);
  $$(photo, main).forEach(i => { if (i.complete && i.currentSrc && !i.naturalWidth) noPhoto(i); });

  const init = root => { (root.matches?.('.si-ind') ? [root] : $$('.si-ind', root)).forEach(setup); lazy(root); if (picks.length) drawTray(); };
  window.SACIinit = root => { app?.(root); init(root); };
  init(document);
})();
