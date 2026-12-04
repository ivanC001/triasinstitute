'use strict';
/* EduColmena — portada de panal.
   La foto (o el video de la portada) se dibuja dentro de celdas hexagonales. Hacia el borde, las celdas se achican
   y dejan un reborde miel hasta fundirse con el fondo de la página. El puntero enciende un rastro de panal, completa
   las celdas del borde y separa las del centro; al bajar, la imagen se deshace desde abajo.
   Sin JavaScript (o sin canvas) queda la foto con un degradado. Con movimiento reducido, la imagen queda quieta. */
(function () {
  const hero = document.querySelector('[data-hive]');
  if (!hero) return;
  const canvas = hero.querySelector('.hive-hero__canvas');
  const mediaBox = hero.querySelector('.hive-hero__media');
  const img = hero.querySelector('.hive-hero__img');
  const video = hero.querySelector('.hive-hero__video');
  const pause = hero.querySelector('.hero__pause');
  const ctx = canvas && canvas.getContext && canvas.getContext('2d');
  if (!ctx || !mediaBox || !img) return;

  const HONEY = '248,187,22';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  let W = 0, H = 0, dpr = 1, R = 30, cells = [], media = { x: 0, y: 0, w: 0, h: 0 };
  let source = img, videoOn = false, videoReady = false, visible = true, scrollQ = 0;
  let pointer = null, lastMove = 0, started = 0, raf = 0, lastDraw = 0;

  /* ---------- la retícula ---------- */
  function build() {
    const box = canvas.getBoundingClientRect();   // el lienzo empieza bajo la cabecera
    const mb = mediaBox.getBoundingClientRect();
    W = box.width; H = box.height;
    media = { x: mb.left - box.left, y: mb.top - box.top, w: mb.width, h: mb.height };
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const wide = W >= 1024;
    R = W < 640 ? 17 : W < 1024 ? 22 : clamp(W / 50, 24, 34);
    const cw = Math.sqrt(3) * R, rh = 1.5 * R;
    const old = cells; cells = [];
    let k = 0;
    for (let row = -1, y = -R; y < H + R * 2; row++, y = row * rh) {
      for (let col = -1; col * cw < W + cw; col++) {
        const x = col * cw + (row & 1 ? cw / 2 : 0);
        const rnd = (Math.sin(k++ * 12.9898 + row * 78.233) * 43758.5453) % 1;
        const r1 = Math.abs(rnd);
        let base = 0, inMedia = false;
        if (y > media.y - R * 0.5 && y < media.y + media.h + R && x > media.x - R) {
          inMedia = true;
          const ph = wide ? smooth((x - media.x) / (media.w * 0.44)) : 1;
          const pv = smooth((media.y + media.h - y) / (media.h * (wide ? 0.3 : 0.42)));
          const pt = media.y < R ? 1 : smooth((y - media.y + R * 0.6) / (R * 1.2));   // pegada a la cabecera: borde recto
          base = Math.min(ph, pv, pt);
          const edge = 4 * base * (1 - base);
          base = clamp(base + (r1 - 0.5) * 0.6 * edge, 0, 1);
          if (base < 0.06) base = 0;
          if (base > 0.86) base = 1;   // celdas completas: sin rendijas entre ellas
        }
        // la imagen se arma desde la esquina superior derecha de su marco
        const dx = (media.x + media.w - x) / Math.max(1, media.w), dy = (y - media.y) / Math.max(1, media.h);
        const delay = 0.08 + 0.75 * clamp(Math.hypot(dx, dy) / 1.3, 0, 1) + r1 * 0.22;
        const prev = old[cells.length];
        cells.push({ x, y, base, inMedia, delay, s: prev && started ? prev.s : 0, g: 0 });
      }
    }
  }

  /* ---------- dibujo ---------- */
  function hex(x, y, r) {
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 180 * (60 * i - 90);
      const px = x + r * Math.cos(a), py = y + r * Math.sin(a);
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
  }
  function cover() {
    const sw = source.videoWidth || source.naturalWidth, sh = source.videoHeight || source.naturalHeight;
    if (!sw || !sh) return;
    const k = Math.max(media.w / sw, media.h / sh);
    const dw = sw * k, dh = sh * k;
    const fx = W >= 1024 ? 0.6 : 0.55, fy = 0.45;
    ctx.drawImage(source, media.x + (media.w - dw) * fx, media.y + (media.h - dh) * fy, dw, dh);
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // reborde miel de las celdas que se están fundiendo
    ctx.beginPath();
    for (const c of cells) if (c.s > 0.04 && c.s < 0.93) hex(c.x, c.y, R * Math.min(1, c.s + 0.14));
    ctx.fillStyle = `rgba(${HONEY},0.55)`;
    ctx.fill();
    // la imagen, recortada por las celdas
    ctx.save();
    ctx.beginPath();
    let any = false;
    for (const c of cells) if (c.s > 0.03) { hex(c.x, c.y, c.s > 0.97 ? R + 0.8 : R * c.s); any = true; }
    if (any) { ctx.clip(); cover(); }
    ctx.restore();
    // rastro del puntero: contornos de panal
    for (const band of [0.25, 0.5, 0.75, 1]) {
      ctx.beginPath();
      let n = 0;
      for (const c of cells) if (c.g > band - 0.25 && c.g <= band && c.g > 0.04) { hex(c.x, c.y, R * 0.94); n++; }
      if (!n) continue;
      ctx.strokeStyle = `rgba(${HONEY},${(0.25 + band * 0.75).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  /* ---------- animación ---------- */
  function tick(now) {
    raf = 0;
    const t = (now - started) / 1000;
    const active = pointer && now - lastMove < 1600;
    const reach = R * 5;
    let busy = !reduce && t < 1.8;
    for (const c of cells) {
      let p = c.base;
      if (scrollQ > 0) p *= clamp(1 - scrollQ * (0.35 + 1.4 * (c.y / H)), 0, 1);
      let g = c.g * 0.9;
      if (active) {
        const d = Math.hypot(c.x - pointer.x, c.y - pointer.y);
        if (d < reach) g = Math.max(g, 1 - d / reach);
      }
      c.g = g < 0.02 ? 0 : g;
      let target = p;
      if (c.inMedia && c.g) target = p < 0.94 ? p + (1 - p) * 0.85 * c.g : 1 - 0.17 * c.g;
      if (!reduce && t < c.delay) target = 0;
      const next = reduce ? target : c.s + (target - c.s) * 0.16;
      c.s = Math.abs(next - target) < 0.003 ? target : next;
      if (c.s !== target || c.g) busy = true;
    }
    if (visible) { draw(); lastDraw = now; }
    if (visible && (busy || videoOn)) schedule();
  }
  function schedule() {
    if (raf) return;
    raf = requestAnimationFrame(now => {
      // con el video como única razón, 30 cuadros por segundo alcanzan
      if (videoOn && now - lastDraw < 30 && !(pointer && now - lastMove < 1600)) { raf = 0; setTimeout(schedule, 30 - (now - lastDraw)); return; }
      tick(now);
    });
  }

  /* ---------- eventos ---------- */
  function onScroll() {
    if (reduce) return;
    const q = clamp(-hero.getBoundingClientRect().top / Math.max(1, H), 0, 1);
    if (Math.abs(q - scrollQ) > 0.002) { scrollQ = q; schedule(); }
  }
  function start() {
    build();
    started = performance.now();
    hero.classList.add('is-hive');
    if (reduce) { tick(started + 5000); return; }
    schedule();
    hero.addEventListener('pointermove', e => {
      const b = canvas.getBoundingClientRect();
      pointer = { x: e.clientX - b.left, y: e.clientY - b.top };
      lastMove = performance.now();
      schedule();
    }, { passive: true });
    hero.addEventListener('pointerleave', () => { pointer = null; schedule(); });
    window.addEventListener('scroll', onScroll, { passive: true });
  }
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (!started) return; build(); for (const c of cells) c.s = c.base; draw(); schedule(); }, 150);
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (video && videoReady) { if (visible && !(pause && pause.getAttribute('aria-pressed') === 'true')) video.play().catch(() => {}); else if (!visible) video.pause(); }
      if (visible) schedule();
    }).observe(hero);
  }

  /* ---------- video de la portada (solo inicio, pantallas de 640 px o más, sin ahorro de datos) ---------- */
  function startVideo() {
    const saveData = Boolean(navigator.connection && navigator.connection.saveData);
    if (!video || reduce || saveData || innerWidth < 640) return;
    video.innerHTML = `<source src="${video.dataset.webm}" type="video/webm"><source src="${video.dataset.mp4}" type="video/mp4">`;
    video.preload = 'auto';
    video.addEventListener('playing', () => { source = video; videoOn = true; videoReady = true; if (pause) pause.hidden = false; schedule(); });
    video.addEventListener('pause', () => { videoOn = false; });
    video.load();
    video.play().catch(() => { /* sin reproducción automática: queda la foto */ });
    if (pause) pause.addEventListener('click', () => {
      const stop = !video.paused;
      if (stop) video.pause(); else video.play();
      pause.setAttribute('aria-pressed', String(stop));
      pause.querySelector('span').textContent = stop ? 'Reproducir video' : 'Pausar video';
      pause.querySelector('use').setAttribute('href', stop ? '#i-play' : '#i-pause');
    });
  }

  const go = () => { start(); startVideo(); };
  if (img.complete && img.naturalWidth) go();
  else img.addEventListener('load', go, { once: true });
})();

/* ---------- Panal estático de fondo ----------
   Las secciones con data-hive-bg="top-right" o "bottom-left" (y data-hive-src con la foto) llevan, en esa esquina,
   la misma foto en celdas que se funden con el fondo y un contorno de panal alrededor. Se dibuja una vez (y al cambiar
   el tamaño de la ventana); no se mueve. En teléfonos no se dibuja, para no tapar el texto. */
(function () {
  const hosts = [...document.querySelectorAll('[data-hive-bg]')];
  if (!hosts.length) return;
  const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const hex = (g, x, y, r) => {
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 180 * (60 * i - 90);
      i ? g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)) : g.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
    }
    g.closePath();
  };
  const items = hosts.map(host => ({ host, canvas: host.querySelector(':scope > .hive-bg'), img: null })).filter(it => it.canvas && it.canvas.getContext);

  function paint(it) {
    const { host, canvas, img } = it;
    const W = host.clientWidth, H = host.clientHeight;
    const g = canvas.getContext('2d');
    if (W < 640) { canvas.width = 0; canvas.height = 0; return; }
    const ready = img && img.complete && img.naturalWidth;   // sin la foto todavía: se dibujan el reborde y el contorno
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const corner = host.dataset.hiveBg;
    const right = corner.includes('right'), top = corner.includes('top');
    const rw = Math.min(640, W * 0.44), rh = top ? Math.min(400, H * 0.5) : Math.min(320, H * 0.4);
    const ax = right ? W : 0, ay = top ? 0 : H;
    const R = W >= 1024 ? 26 : 20, cw = Math.sqrt(3) * R, step = 1.5 * R;
    const full = [], rim = [], ring = [];
    let k = 0;
    for (let row = -1, y = -R; y < H + R * 2; row++, y = row * step) {
      for (let col = -1; col * cw < W + cw; col++) {
        const x = col * cw + (row & 1 ? cw / 2 : 0);
        const d = Math.hypot((x - ax) / rw, (y - ay) / rh);
        k++;
        if (d > 1.4) continue;
        const r1 = Math.abs((Math.sin(k * 12.9898 + row * 78.233) * 43758.5453) % 1);
        let p = 1 - smooth((d - 0.28) / 0.72);
        p = clamp(p + (r1 - 0.5) * 0.6 * 4 * p * (1 - p), 0, 1);
        if (p > 0.86) full.push([x, y]);
        else if (p >= 0.08) rim.push([x, y, p]);
        else if (d < 1.32 && r1 > 0.3) ring.push([x, y, clamp(1.35 - d, 0.12, 0.5)]);
      }
    }
    // reborde miel de las celdas que se funden
    g.beginPath();
    for (const [x, y, p] of rim) hex(g, x, y, R * Math.min(1, p + 0.14));
    g.fillStyle = 'rgba(248,187,22,0.5)';
    g.fill();
    // la foto dentro de las celdas, ajustada a la zona de la esquina
    g.save();
    g.beginPath();
    for (const [x, y] of full) hex(g, x, y, R + 0.8);
    for (const [x, y, p] of rim) hex(g, x, y, R * p);
    g.clip();
    const bw = rw * 1.25, bh = rh * 1.25, bx = right ? W - bw : 0, by = top ? 0 : H - bh;
    if (ready) {
      const s = Math.max(bw / img.naturalWidth, bh / img.naturalHeight);
      g.drawImage(img, bx + (bw - img.naturalWidth * s) / 2, by + (bh - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
    } else { g.fillStyle = 'rgba(248,187,22,0.22)'; g.fillRect(bx, by, bw, bh); }
    g.restore();
    // contorno de panal alrededor
    g.lineWidth = 1.4;
    for (const alpha of [0.15, 0.3, 0.45]) {
      g.beginPath();
      let n = 0;
      for (const [x, y, a] of ring) if (a <= alpha && a > alpha - 0.15) { hex(g, x, y, R * 0.94); n++; }
      if (!n) continue;
      g.strokeStyle = `rgba(248,187,22,${alpha + 0.1})`;
      g.stroke();
    }
  }

  const load = it => {
    if (it.img) return;
    it.img = new Image();
    it.img.decoding = 'async';
    it.img.onload = () => paint(it);
    it.img.src = it.host.dataset.hiveSrc;
  };
  items.forEach(paint);   // el panal aparece de entrada; la foto se suma cuando carga
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      load(items.find(it => it.host === e.target));
      io.unobserve(e.target);
    }), { rootMargin: '400px 0px' });
    items.forEach(it => io.observe(it.host));
  } else items.forEach(load);
  let timer;
  window.addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => items.forEach(paint), 200); });
})();
