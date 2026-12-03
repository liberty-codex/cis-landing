(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* Nav : devient opaque une fois la scène quittée */
  const nav = $('[data-nav]');
  const navState = () => nav.classList.toggle('is-solid', scrollY > 60);
  addEventListener('scroll', navState, { passive: true }); navState();

  /* Réseau : positions depuis data-x / data-y, utiles même sans GSAP */
  const map = $('[data-net]');
  const nodes = map ? $$('.node', map) : [];
  nodes.forEach((n) => { n.style.setProperty('--x', n.dataset.x); n.style.setProperty('--y', n.dataset.y); n._o = { x: 0, y: 0, tx: 0, ty: 0, d: 0.4 + Math.random() * 0.9 }; });

  const pairs = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [0, 4], [1, 5], [2, 6], [3, 7]];
  const hasGsap = () => window.gsap && window.ScrollTrigger;
  if (!hasGsap()) { addEventListener('load', boot, { once: true }); } else boot();

  function boot() {
    drawNetwork();
    if (!hasGsap() || reduce) { countAll(true); return; }
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();

    /* 1 · Entrée en scène : les cadres arrivent de la profondeur, le titre se compose */
    const title = $('[data-split]');
    title.innerHTML = title.innerHTML.replace(/(<em>)?([^\s<]+)(<\/em>)?/g, (m, a, w, b) => `${a || ''}<span class="w" style="display:inline-block">${w}</span>${b || ''}`);
    const frames = $$('.hero__stage [data-depth]');
    gsap.timeline({ defaults: { ease: 'expo.out' } })
      .from(frames, { opacity: 0, scale: 0.6, rotate: (i) => (i % 2 ? 6 : -6), z: -200, duration: 1.6, stagger: 0.08 }, 0)
      .from($$('.w', title), { opacity: 0, x: -40, skewX: -8, duration: 1.1, stagger: 0.05 }, 0.2)
      .from(['.pill', '.hero__lead', '.hero__actions'], { opacity: 0, duration: 0.9, stagger: 0.08 }, 0.6);

    mm.add('(min-width: 901px)', () => {
      root.classList.remove('no-pin');

      /* Parallaxe au curseur : chaque cadre réagit selon sa profondeur */
      const movers = frames.map((el) => ({ el, d: +el.dataset.depth, x: gsap.quickTo(el, 'x', { duration: 1.2, ease: 'power3.out' }), y: gsap.quickTo(el, 'y', { duration: 1.2, ease: 'power3.out' }) }));
      const onMove = (e) => {
        const nx = e.clientX / innerWidth - 0.5, ny = e.clientY / innerHeight - 0.5;
        movers.forEach((m) => { m.x(nx * 40 * m.d); m.y(ny * 30 * m.d); });
      };
      $('.hero').addEventListener('pointermove', onMove);

      /* Au défilement, la scène s'ouvre : les cadres s'écartent à des vitesses différentes */
      frames.forEach((el) => {
        const d = +el.dataset.depth;
        gsap.to(el, { yPercent: -60 * d, scale: 1 + d * 0.08, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
      });
      gsap.to('.hero__copy', { y: -80, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: '.hero', start: '30% top', end: 'bottom top', scrub: true } });

      /* 4 · Approche : une scène épinglée, trois portes */
      const pin = $('[data-pillars]');
      const words = $$('.pillars__words li', pin), imgs = $$('.pillars__media img', pin), arts = $$('.pillars__texts article', pin), dots = $$('.pillars__progress i', pin);
      const setP = (i) => [words, imgs, arts, dots].forEach((g) => g.forEach((el, k) => el.classList.toggle('is-on', k === i)));
      setP(0);
      ScrollTrigger.create({ trigger: pin, start: 'top top', end: '+=220%', pin: true, scrub: true, onUpdate: (s) => setP(Math.min(2, Math.floor(s.progress * 3))) });

      /* 6 · Activités : la verticale devient horizontale */
      const track = $('.acts__track');
      const dist = () => track.scrollWidth - innerWidth;
      gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '[data-acts]', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 0.6, invalidateOnRefresh: true, onUpdate: (s) => $('.acts__bar').style.setProperty('--p', s.progress.toFixed(3)) } });
      $$('.act--img img').forEach((img) => gsap.fromTo(img, { scale: 1.15 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '[data-acts]', start: 'top top', end: () => '+=' + dist(), scrub: true } }));

      /* 7 · Parcours : les trois chemins se tracent depuis le même point */
      $$('.paths__svg path').forEach((p, i) => {
        const L = p.getTotalLength();
        gsap.fromTo(p, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: '[data-paths]', start: 'top 75%', end: 'bottom 55%', scrub: true } });
      });
      gsap.from('.path', { opacity: 0, x: 30, stagger: 0.15, scrollTrigger: { trigger: '[data-paths]', start: 'top 65%' } });
    });

    mm.add('(max-width: 900px)', () => { root.classList.add('no-pin'); });

    /* 3 · Pourquoi : la question en cours de lecture s'allume */
    $$('[data-focus-list] li').forEach((li) => ScrollTrigger.create({ trigger: li, start: 'top 60%', end: 'bottom 40%', toggleClass: 'is-on' }));

    /* Profondeurs au défilement (contribuer, jeunes femmes) */
    $$('[data-depth-scroll]').forEach((el) => gsap.to(el, { yPercent: +el.dataset.depthScroll * 100, ease: 'none', scrollTrigger: { trigger: el.closest('section'), start: 'top bottom', end: 'bottom top', scrub: true } }));

    /* 9 · Construction : la ligne avance, les étapes s'allument */
    const line = $('[data-line]');
    ScrollTrigger.create({ trigger: line, start: 'top 80%', end: 'bottom 50%', scrub: true, onUpdate: (s) => { line.style.setProperty('--p', s.progress.toFixed(3)); $$('li', line).forEach((li, i) => li.classList.toggle('is-on', s.progress >= i / 3 + 0.05)); } });
    line.style.setProperty('--p', 0);

    /* 2 · Règle graduée : les chiffres se mesurent à l'arrivée */
    ScrollTrigger.create({ trigger: '.ruler', start: 'top 80%', once: true, onEnter: () => countAll(false) });

    /* 5 · Réseau : les liens se tracent, puis suivent le curseur */
    ScrollTrigger.create({ trigger: map, start: 'top 75%', once: true, onEnter: () => gsap.fromTo('.net__lines line', { strokeDasharray: '400', strokeDashoffset: 400 }, { strokeDashoffset: 0, duration: 1.4, stagger: 0.03, ease: 'power2.out' }) });
    if (matchMedia('(min-width: 901px)').matches) {
      map.addEventListener('pointermove', (e) => {
        const r = map.getBoundingClientRect(); const nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
        nodes.forEach((n) => { n._o.tx = -nx * 30 * n._o.d; n._o.ty = -ny * 22 * n._o.d; });
      });
      map.addEventListener('pointerleave', () => nodes.forEach((n) => { n._o.tx = 0; n._o.ty = 0; }));
      gsap.ticker.add(() => {
        let moved = false;
        nodes.forEach((n) => { const o = n._o; const dx = (o.tx - o.x) * 0.08, dy = (o.ty - o.y) * 0.08; if (Math.abs(dx) + Math.abs(dy) > 0.01) { o.x += dx; o.y += dy; moved = true; n.style.translate = `${o.x.toFixed(1)}px ${o.y.toFixed(1)}px`; } });
        if (moved) drawNetwork(true);
      });
    }

    /* 11 · Finale : les visages des sections convergent autour de l'invitation */
    const orbit = $('[data-orbit]'); const pics = $$('img', orbit); let prog = 0, spin = 0;
    const place = () => {
      if (innerWidth <= 900) return; const w = orbit.clientWidth, h = orbit.clientHeight; const mobile = false;
      const rx = mobile ? w * 0.4 : Math.max(w * 0.44, 520), ry = mobile ? h * 0.44 : h * 0.43; const far = Math.max(w, h) * 0.85;
      pics.forEach((p, i) => {
        const a = (i / pics.length) * Math.PI * 2 + spin - Math.PI / 2;
        const kx = far + (rx - far) * prog, ky = far + (ry - far) * prog;
        p.style.transform = `translate(-50%,-50%) translate(${(Math.cos(a) * kx).toFixed(1)}px, ${(Math.sin(a) * ky).toFixed(1)}px) rotate(${((i % 2 ? 1 : -1) * 4 * (1 - prog)).toFixed(2)}deg)`;
        p.style.opacity = (0.25 + 0.75 * prog).toFixed(2);
      });
    };
    ScrollTrigger.create({ trigger: '.finale', start: 'top bottom', end: 'center center', scrub: true, onUpdate: (s) => { prog = s.progress; place(); } });
    gsap.ticker.add(() => { if (!ScrollTrigger.isInViewport(orbit)) return; spin += 0.0012; place(); });
    place();

    addEventListener('load', () => ScrollTrigger.refresh());
  }

  function countAll(instant) {
    $$('[data-count]').forEach((el) => {
      const t = +el.dataset.count; if (instant || !window.gsap) { el.textContent = t; return; }
      const o = { v: 0 }; window.gsap.to(o, { v: t, duration: 1.4, ease: 'power3.out', onUpdate: () => { el.textContent = Math.round(o.v); } });
    });
  }

  /* Lignes du réseau : du cœur vers chaque discipline, plus quelques passerelles entre elles */
  function drawNetwork(fast) {
    if (!map) return; const svg = $('.net__lines', map); const W = map.clientWidth, H = map.clientHeight;
    const core = $('.node--core', map); const items = nodes.filter((n) => n !== core && !n.classList.contains('node--soft'));
    const pos = (n) => ({ x: (+n.dataset.x / 100) * W + (n._o ? n._o.x : 0), y: (+n.dataset.y / 100) * H + (n._o ? n._o.y : 0) });
    const c = pos(core);
    if (!fast || !svg.childElementCount) {
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.innerHTML = items.map((n, i) => `<line data-a="c" data-b="${i}"></line>`).join('') + pairs.map(([a, b]) => `<line data-a="${a}" data-b="${b}"></line>`).join('');
    }
    $$('line', svg).forEach((l) => {
      const A = l.dataset.a === 'c' ? c : pos(items[+l.dataset.a]); const B = pos(items[+l.dataset.b]);
      l.setAttribute('x1', A.x.toFixed(1)); l.setAttribute('y1', A.y.toFixed(1)); l.setAttribute('x2', B.x.toFixed(1)); l.setAttribute('y2', B.y.toFixed(1));
    });
    if (!fast) items.forEach((n, i) => {
      const hot = (on) => { n.classList.toggle('is-hot', on); $$('line', svg).forEach((l) => { if (l.dataset.b == i || l.dataset.a == i) l.classList.toggle('is-hot', on); }); };
      n.onpointerenter = () => hot(true); n.onpointerleave = () => hot(false);
    });
  }
  addEventListener('resize', () => drawNetwork());
})();
