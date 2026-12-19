// Home: India Top 3 highlights card. Native scroll-snap does the sliding (and swipe on touch). Autoplay is the active
// category pill's 5 s fill animation (home.css): when it ends the card slides on, so hover or focus simply pauses the
// animation. A click, swipe or sideways scroll stops it and it resumes after a quiet spell. No autoplay with reduced motion.
(() => {
  const root = document.querySelector('.hcar'); if (!root || root.dataset.on) return; root.dataset.on = '1';
  const vp = root.querySelector('.hcar-vp'), slides = [...root.querySelectorAll('.hcar-s')], dots = [...root.querySelectorAll('.hcar-dot')];
  if (!vp || slides.length < 2) return;
  root.querySelectorAll('.hcar-btn[hidden], .hcar-dot[hidden]').forEach(b => { b.hidden = false; });
  const still = matchMedia('(prefers-reduced-motion: reduce)'), IDLE = 10000;
  let cur = 0, auto = !still.matches, wake = 0;
  const mark = i => dots.forEach((d, j) => { d.classList.remove('run');
    if (i === j) { d.setAttribute('aria-current', 'true'); if (auto) { void d.offsetWidth; d.classList.add('run'); } } else d.removeAttribute('aria-current'); });
  const go = i => { cur = (i + slides.length) % slides.length; vp.scrollTo({ left: slides[cur].offsetLeft - slides[0].offsetLeft, behavior: still.matches ? 'auto' : 'smooth' }); mark(cur); };
  const pause = () => { auto = false; clearTimeout(wake); dots.forEach(d => d.classList.remove('run')); if (!still.matches) wake = setTimeout(() => { auto = true; mark(cur); }, IDLE); };
  dots.forEach((d, i) => { d.addEventListener('click', () => { pause(); go(i); }); d.addEventListener('animationend', () => { if (auto && i === cur) go(cur + 1); }); });
  root.querySelector('[data-car=prev]').addEventListener('click', () => { pause(); go(cur - 1); });
  root.querySelector('[data-car=next]').addEventListener('click', () => { pause(); go(cur + 1); });
  const hold = on => root.classList.toggle('is-held', on);
  root.addEventListener('mouseenter', () => hold(true)); root.addEventListener('mouseleave', () => hold(root.contains(document.activeElement)));
  root.addEventListener('focusin', () => hold(true)); root.addEventListener('focusout', e => { if (!root.contains(e.relatedTarget)) hold(root.matches(':hover')); });
  vp.addEventListener('pointerdown', pause, { passive: true });
  vp.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) pause(); }, { passive: true });
  let raf = 0; vp.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const i = Math.round(vp.scrollLeft / vp.clientWidth); if (i !== cur && slides[i]) { cur = i; mark(i); } }); }, { passive: true });
  still.addEventListener?.('change', () => { auto = !still.matches; mark(cur); });
  mark(0);
})();
