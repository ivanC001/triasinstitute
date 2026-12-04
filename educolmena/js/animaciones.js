'use strict';
/* EduColmena — animaciones de las páginas: aparición al llegar a cada bloque, contadores, línea de tiempo
   que se completa con el scroll y barra de lectura. Sin JavaScript, o con movimiento reducido, todo se ve quieto. */
(function () {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canObserve = 'IntersectionObserver' in window;

  /* aparición: [data-reveal] en un bloque, o [data-stagger] para que los hijos lleguen uno tras otro */
  document.querySelectorAll('[data-stagger]').forEach(group => {
    [...group.children].forEach((el, i) => {
      if (!el.hasAttribute('data-reveal')) el.setAttribute('data-reveal', '');
      el.style.setProperty('--d', `${Math.min(i * 80, 560)}ms`);
    });
  });
  const reveal = document.querySelectorAll('[data-reveal]');
  if (!reduce && canObserve && reveal.length) {
    root.classList.add('reveal-on');
    const io = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      io.unobserve(entry.target);
    }), { rootMargin: '0px 0px -6% 0px', threshold: 0.1 });
    reveal.forEach(el => io.observe(el));
    // seguridad: si algo queda sin mostrarse (pestaña en segundo plano, impresión), se muestra igual
    window.addEventListener('beforeprint', () => reveal.forEach(el => el.classList.add('is-in')));
  }

  /* contadores: el número final ya está escrito en el HTML; aquí solo se anima desde cero */
  const counters = document.querySelectorAll('[data-count]');
  if (!reduce && canObserve && counters.length) {
    const run = el => {
      const end = Number(el.dataset.count), t0 = performance.now(), dur = 1400;
      const step = now => {
        const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = String(Math.round(end * e));
        if (k < 1) requestAnimationFrame(step);
      };
      el.textContent = '0';
      requestAnimationFrame(step);
    };
    const io = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      run(entry.target);
      io.unobserve(entry.target);
    }), { threshold: 0.6 });
    counters.forEach(el => io.observe(el));
  }

  /* línea de tiempo y barra de lectura, atadas al scroll */
  const timelines = [...document.querySelectorAll('.timeline')];
  const bar = document.querySelector('.read-progress span');
  if (!timelines.length && !bar) return;
  let ticking = false;
  function update() {
    ticking = false;
    const vh = innerHeight;
    for (const tl of timelines) {
      const r = tl.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, (vh * 0.62 - r.top) / Math.max(1, r.height)));
      tl.style.setProperty('--progress', p.toFixed(3));
      tl.querySelectorAll(':scope > li').forEach(li => li.classList.toggle('is-done', li.getBoundingClientRect().top < vh * 0.62));
    }
    if (bar) {
      const max = document.documentElement.scrollHeight - vh;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max).toFixed(4) : 0})`;
    }
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
})();
