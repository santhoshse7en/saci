// The career walk (cinema.css .wlk-go): scroll position gives one number p, the film in front. Every poster's place follows from its
// distance to p, so the page scrolls as usual and nothing plays by itself. Only transform and opacity change. Off with reduced motion.
(() => {
  const box = document.querySelector('.wlk-go'); if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const stage = box.querySelector('.wlk-s'), films = [...box.querySelectorAll('.ap-ms>li')].map(li => ({ li, y: +li.dataset.y, p: li.querySelector('.wlk-p'), t: li.querySelector('.wlk-t') }));
  const cols = [...box.querySelectorAll('.wlk-y span')], line = box.querySelector('.wlk-l'), N = films.length;
  // distance from the front: [d, x of the poster's centre, y of its foot, scale, opacity]; x and y are shares of the stage
  const WIDE = [[-1, .5, 1.1, 1.3, 0], [-.55, .55, 1.02, 1.14, 0], [0, .63, .93, 1, 1], [1, .81, .83, .62, .5], [2, .905, .765, .42, .27], [3, .955, .725, .3, .15], [4, .985, .7, .23, .07], [5, 1, .69, .18, 0]];
  const TALL = [[-1, .1, .9, 1.25, 0], [-.55, .2, .84, 1.1, 0], [0, .42, .775, 1, 1], [1, .74, .69, .6, .5], [2, .88, .63, .4, .27], [3, .95, .595, .28, .15], [4, 1, .575, .2, 0]];
  const at = (S, d) => { if (d <= S[0][0]) return S[0]; for (let i = 1; i < S.length; i++) if (d <= S[i][0]) { const a = S[i - 1], b = S[i], k = (d - a[0]) / (b[0] - a[0]); return a.map((v, j) => v + (b[j] - v) * k); } return S.at(-1); };
  let W = 0, H = 0, pw = 0, digit = 0, S = WIDE, p = 0, to = 0, raf = 0, last = 0, seen = false;
  // each film holds the front for a moment before the next one steps up
  const goal = () => { const r = box.getBoundingClientRect(), x = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - H))) * (N - 1), i = Math.floor(x), k = Math.min(1, Math.max(0, (x - i - .18) / .64)); return i + k * k * (3 - 2 * k); };
  const draw = () => {
    films.forEach((f, i) => { const d = i - p, [, x, y, s, o] = at(S, d);
      f.p.style.transform = `translate3d(${(x * W - pw / 2).toFixed(1)}px,${((y - 1) * H).toFixed(1)}px,0) scale(${s.toFixed(4)})`; f.p.style.opacity = o.toFixed(3); f.p.style.zIndex = N - i; f.p.style.pointerEvents = o > .1 ? 'auto' : 'none';
      const v = Math.max(0, 1 - Math.abs(d) * 2.8); f.t.style.opacity = v.toFixed(3); f.t.style.transform = `translate3d(0,${(d * 40).toFixed(1)}px,0)`; f.t.classList.toggle('on', v > .5); });
    const i = Math.max(0, Math.min(N - 2, Math.floor(p))), y = films[i].y + (films[i + 1].y - films[i].y) * (p - i), up = Math.max(0, y % 10 - 9);
    cols.forEach((c, j) => { const unit = 10 ** (cols.length - 1 - j), n = unit === 1 ? y % 10 : Math.floor(y / unit) % 10 + (y % unit > unit - 1 ? up : 0); c.style.transform = `translate3d(0,${(-n * digit).toFixed(1)}px,0)`; });
    line.style.transform = `scaleX(${(p / (N - 1)).toFixed(4)})`;
  };
  const tick = t => { const dt = Math.min(.05, Math.max(0, t - last) / 1000); last = t; to = goal(); p += (to - p) * (1 - Math.exp(-dt * 11)); if (Math.abs(to - p) < .0015) p = to; draw(); raf = p === to || !seen ? 0 : requestAnimationFrame(tick); };
  const wake = () => { if (!raf && seen) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const size = () => { W = stage.clientWidth; H = stage.clientHeight; S = matchMedia('(max-width:760px)').matches ? TALL : WIDE; pw = films[0].p.offsetWidth; digit = parseFloat(getComputedStyle(cols[0]).fontSize); p = to = goal(); draw(); };
  new IntersectionObserver(e => { seen = e[0].isIntersecting; wake(); }).observe(box);
  addEventListener('scroll', wake, { passive: true }); new ResizeObserver(size).observe(stage);
  // Tab moves the walk to the film whose link has the focus
  films.forEach((f, i) => f.li.addEventListener('focusin', () => { if (Math.abs(i - goal()) < .5) return; const r = box.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + i / (N - 1) * (r.height - H), behavior: 'instant' }); }));
})();
// The clicked poster or portrait carries into the next page: only as this page leaves does it take the name of that page's hero picture
// (cinema.css), and it gives the name back afterwards, so a page returned to is unchanged.
(() => {
  let to = null; const root = document.documentElement;
  addEventListener('click', e => { to = e.target.closest?.('a[href]') ?? to; if (e.target.closest?.('#gind')) root.classList.add('cut'); }, true); // a new industry shows at once
  addEventListener('pageswap', e => {
    const img = to?.isConnected && e.viewTransition && e.activation?.entry?.url === to.href && /\/(movie|actors|directors|studios|cinema)\/./.test(to.pathname) ? to.querySelector('img') ?? to.parentElement.querySelector(':scope>img') : null;
    if (!img) return; const r = img.getBoundingClientRect(); if (r.width < 32 || r.bottom < 0 || r.top > innerHeight) return;
    document.querySelectorAll('.cs-por .pf-por,.mv-side .poster').forEach(x => { x.style.viewTransitionName = 'none'; }); img.style.viewTransitionName = 'lead';
    e.viewTransition.finished.finally(() => document.querySelectorAll('[style*="view-transition-name"]').forEach(x => { x.style.viewTransitionName = ''; }));
  });
})();
