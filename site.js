(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* Navigation flottante : se retire en descendant, revient en remontant */
  const nav = $('#hnav');
  if (nav) {
    let lastY = scrollY;
    addEventListener('scroll', () => {
      const y = scrollY;
      nav.classList.toggle('is-hidden', y > lastY && y > 400 && !$('.hnav__menu[open]'));
      lastY = y;
    }, { passive: true });
    $$('.hnav__menu nav a').forEach((a) => a.addEventListener('click', () => $('.hnav__menu').removeAttribute('open')));
  }

  /* Réseau de la communauté */
  const nodes = $$('.node');
  if (nodes.length) {
    const lines = $$('.nl');
    const pick = (key) => {
      nodes.forEach((n) => { const on = n.dataset.node === key; n.classList.toggle('is-on', on); n.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      $$('.ninfo').forEach((i) => { i.hidden = i.dataset.info !== key; });
      lines.forEach((l) => l.classList.toggle('is-on', l.dataset.a === key || l.dataset.b === key));
    };
    nodes.forEach((n) => {
      n.addEventListener('click', () => pick(n.dataset.node));
      if (fine) n.addEventListener('mouseenter', () => pick(n.dataset.node));
    });
    pick(nodes[0].dataset.node);
  }

  if (!document.body.classList.contains('site') || reduce) return;

  /* Pages intérieures : apparitions au défilement */
  const txt = '.sec h2, .sec .lead, .sec__head p, .rows li, .grid3 > *, .fam__list li, .ticks li, .faq details, .duo__item, .ledger > div, .figs > div, .stat, .closing, .role, .gains li, .ninfo:not([hidden]), .comm__txt > p, .appr__head > *, .disc-sec__head > *';
  const imgs = '.photo, .fam__pic, .tile, .disc, .net';
  $$(txt).forEach((el) => el.classList.add('rv'));
  $$(imgs).forEach((el) => el.classList.add('rv-img'));
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    const sibs = [...e.target.parentElement.children].filter((c) => c.classList.contains('rv') || c.classList.contains('rv-img'));
    e.target.style.transitionDelay = Math.min(sibs.indexOf(e.target), 6) * 70 + 'ms';
    e.target.classList.add('in'); io.unobserve(e.target);
  }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  $$('.rv, .rv-img').forEach((el) => io.observe(el));

  /* Scène d'en-tête : la photo glisse au défilement et suit le curseur */
  const bg = $('.phero__bg');
  if (bg) {
    let mx = 0, my = 0;
    const draw = () => {
      const y = Math.min(scrollY, innerHeight);
      bg.style.transform = `translate3d(${mx}px, ${y * 0.12 + my}px, 0) scale(1.06)`;
    };
    addEventListener('scroll', () => requestAnimationFrame(draw), { passive: true });
    if (fine) $('.phero').addEventListener('pointermove', (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      mx = -((e.clientX - r.left) / r.width - 0.5) * 18; my = -((e.clientY - r.top) / r.height - 0.5) * 12;
      requestAnimationFrame(draw);
    });
    draw();
  }
})();
