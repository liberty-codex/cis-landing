(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const desktop = matchMedia('(min-width: 901px)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* Navigation : se retire quand on descend, revient quand on remonte */
  const nav = $('#hnav');
  let lastY = scrollY;
  addEventListener('scroll', () => {
    const y = scrollY;
    nav.classList.toggle('is-hidden', y > lastY && y > 400 && !$('.hnav__menu[open]'));
    lastY = y;
  }, { passive: true });
  $$('.hnav__menu nav a').forEach((a) => a.addEventListener('click', () => $('.hnav__menu').removeAttribute('open')));

  /* Réseau de la communauté : chaque nœud révèle son rôle et ses liens */
  const nodes = $$('.node');
  const lines = $$('.nl');
  function pickNode(key) {
    nodes.forEach((n) => { const on = n.dataset.node === key; n.classList.toggle('is-on', on); n.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    $$('.ninfo').forEach((i) => { i.hidden = i.dataset.info !== key; });
    lines.forEach((l) => l.classList.toggle('is-on', l.dataset.a === key || l.dataset.b === key));
  }
  nodes.forEach((n) => {
    n.addEventListener('click', () => pickNode(n.dataset.node));
    if (fine) n.addEventListener('mouseenter', () => pickNode(n.dataset.node));
  });
  pickNode('membres');

  /* Galerie horizontale sans GSAP (mobile) : rien à faire, le défilement natif suffit */
  if (reduce || !window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  document.documentElement.classList.add('js-anim');

  /* 1. Ouverture : le titre monte ligne par ligne, les plans arrivent en décalé */
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.from('.stage__bg img', { scale: 1.18, duration: 2.2 }, 0)
    .from('.stage__title .ln > span', { yPercent: 110, duration: 1.3, stagger: 0.12 }, 0.2)
    .from('.stage__side > *', { y: 24, opacity: 0, duration: 1, stagger: 0.08 }, 0.7)
    .from('.stage .stage__status, .stage__cue', { opacity: 0, duration: 1 }, 0.9)
    .from('.stage__float', { y: 80, opacity: 0, duration: 1.4, stagger: 0.15 }, 0.5);

  /* Profondeur : les plans suivent légèrement le curseur */
  if (fine && desktop) {
    const layers = $$('.stage [data-depth]').map((el) => ({ el, d: +el.dataset.depth, x: gsap.quickTo(el, 'x', { duration: 1, ease: 'power3' }), y: gsap.quickTo(el, 'y', { duration: 1, ease: 'power3' }) }));
    $('.stage').addEventListener('pointermove', (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      const dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5;
      layers.forEach((l) => { l.x(-dx * 18 * l.d); l.y(-dy * 12 * l.d); });
    });
  }

  /* Au premier défilement, la scène recule et la photo glisse */
  gsap.to('#stageFrame', { scale: 0.94, borderRadius: 40, ease: 'none', scrollTrigger: { trigger: '.stage', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.stage__bg', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.stage', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.stage__float--a', { yPercent: -60, ease: 'none', scrollTrigger: { trigger: '.stage', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.stage__float--b', { yPercent: -120, ease: 'none', scrollTrigger: { trigger: '.stage', start: 'top top', end: 'bottom top', scrub: true } });

  /* 2. Objectifs : les chiffres se comptent quand ils entrent */
  $$('.aim').forEach((row) => {
    const c = $('.count', row); const to = +c.dataset.to; const o = { v: 0 };
    gsap.from(row, { opacity: 0, y: 40, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: row, start: 'top 85%' } });
    gsap.to(o, { v: to, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: row, start: 'top 85%' }, onUpdate: () => { c.textContent = Math.round(o.v); } });
  });

  /* 3. Approche : le titre se compose mot à mot, les blocs se déplient */
  const kin = $('.kinetic');
  kin.innerHTML = kin.textContent.split(' ').map((w) => `<span class="w" style="display:inline-block">${w}</span>`).join(' ');
  gsap.from('.kinetic .w', { yPercent: 60, opacity: 0, rotate: 4, duration: 1, stagger: 0.08, ease: 'expo.out', scrollTrigger: { trigger: '.appr', start: 'top 70%' } });
  gsap.from('.tile', { clipPath: 'inset(18% 10% 18% 10% round 18px)', duration: 1.4, stagger: 0.12, ease: 'expo.out', scrollTrigger: { trigger: '.bento', start: 'top 80%' } });
  $$('.tile__img img').forEach((img) => gsap.fromTo(img, { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: img.closest('.tile'), start: 'top bottom', end: 'bottom top', scrub: true } }));

  /* 4. Disciplines : le bandeau défile avec la page, la mosaïque se dévoile */
  gsap.fromTo('.marq', { xPercent: 0 }, { xPercent: -35, ease: 'none', scrollTrigger: { trigger: '.disc-sec', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.from('.disc', { opacity: 0, scale: 0.92, duration: 1, stagger: 0.06, ease: 'expo.out', scrollTrigger: { trigger: '.discs', start: 'top 80%' } });

  /* 5. Activités : défilement horizontal épinglé (ordinateur uniquement) */
  if (desktop) {
    const track = $('#hRow');
    const dist = () => track.scrollWidth - innerWidth + 40;
    gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: { trigger: '.hgal', pin: '.hgal__pin', start: 'top top', end: () => '+=' + dist(), scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1,
        onUpdate: (st) => { $('#hBar').style.width = (st.progress * 100) + '%'; } }
    });
  }

  /* 6. Communauté : les liens se tracent, les nœuds se posent */
  $$('.nl').forEach((l, i) => {
    const len = 200;
    gsap.fromTo(l, { attr: { 'stroke-dashoffset': len }, opacity: 0 }, { attr: { 'stroke-dashoffset': 0 }, opacity: 1, duration: 1.4, delay: i * 0.06, ease: 'power2.out', scrollTrigger: { trigger: '.net', start: 'top 75%' } });
  });
  gsap.from('.node', { scale: 0, opacity: 0, duration: 0.9, stagger: 0.1, ease: 'back.out(1.7)', clearProps: 'transform,opacity', scrollTrigger: { trigger: '.net', start: 'top 70%' } });
  gsap.from('.net__core', { scale: 0.4, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.net', start: 'top 75%' } });

  /* 7. Conclusion : le cadre s'ouvre, le mot « ensemble » prend toute la place */
  gsap.fromTo('#finFrame', { clipPath: 'inset(8% 6% 0% 6% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 28px)', ease: 'none', scrollTrigger: { trigger: '.finale', start: 'top bottom', end: 'top 20%', scrub: true } });
  gsap.fromTo('.finale__giant', { yPercent: 40, letterSpacing: '0.02em', opacity: 0 }, { yPercent: 0, letterSpacing: '-0.07em', opacity: 0.92, ease: 'none', scrollTrigger: { trigger: '.finale', start: 'top 80%', end: 'top 10%', scrub: true } });
  gsap.from('.finale__body > *', { y: 40, opacity: 0, duration: 1, stagger: 0.1, ease: 'expo.out', scrollTrigger: { trigger: '.finale__body', start: 'top 85%' } });

  addEventListener('load', () => ScrollTrigger.refresh());
})();
