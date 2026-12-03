(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const desktop = matchMedia('(min-width: 901px)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (reduce || !window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  /* Ouverture : le titre monte ligne par ligne, les plans arrivent en décalé */
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.from('.stage__bg img', { scale: 1.18, duration: 2.2 }, 0)
    .from('.stage__title .ln > span', { yPercent: 110, duration: 1.3, stagger: 0.12 }, 0.2)
    .from('.stage__side > *', { y: 24, opacity: 0, duration: 1, stagger: 0.08 }, 0.7)
    .from('.stage .stage__status, .stage__cue', { opacity: 0, duration: 1 }, 0.9);

  /* Profondeur : la photo suit légèrement le curseur */
  if (fine && desktop) {
    const bg = document.querySelector('.stage [data-depth]');
    const d = +bg.dataset.depth;
    const qx = gsap.quickTo(bg, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(bg, 'y', { duration: 1, ease: 'power3' });
    document.querySelector('.stage').addEventListener('pointermove', (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      qx(-((e.clientX - r.left) / r.width - 0.5) * 18 * d); qy(-((e.clientY - r.top) / r.height - 0.5) * 12 * d);
    });
  }

  /* Au premier défilement, la scène recule et la photo glisse */
  gsap.to('#stageFrame', { scale: 0.94, borderRadius: 40, ease: 'none', scrollTrigger: { trigger: '.stage', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.stage__bg', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.stage', start: 'top top', end: 'bottom top', scrub: true } });

  /* Conclusion : le cadre s'ouvre, le mot « ensemble » prend toute la place */
  gsap.fromTo('#finFrame', { clipPath: 'inset(8% 6% 0% 6% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 28px)', ease: 'none', scrollTrigger: { trigger: '.finale', start: 'top bottom', end: 'top 20%', scrub: true } });
  gsap.fromTo('.finale__giant', { yPercent: 40, letterSpacing: '0.02em', opacity: 0 }, { yPercent: 0, letterSpacing: '-0.07em', opacity: 0.92, ease: 'none', scrollTrigger: { trigger: '.finale', start: 'top 80%', end: 'top 10%', scrub: true } });
  gsap.from('.finale__body > *', { y: 40, opacity: 0, duration: 1, stagger: 0.1, ease: 'expo.out', scrollTrigger: { trigger: '.finale__body', start: 'top 85%' } });

  addEventListener('load', () => ScrollTrigger.refresh());
})();
