{
  document.documentElement.classList.add('js');
  const CFG = window.CIS_CONFIG || {};
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const form = $('#form');
  const steps = $$('.fstep', form);
  const dots = $$('[data-step-dot]', form);
  const prev = $('#prev'), next = $('#next'), send = $('#send');
  const live = $('#step-live');
  const startedAt = Date.now();
  let current = 1, sending = false;
  const clientRef = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));

  /* Apparitions discrètes au défilement */
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 });
  $$('.reveal').forEach((el) => io.observe(el));

  /* Période de candidature */
  const closed = CFG.closeAt && Date.now() > Date.parse(CFG.closeAt);
  if (closed) { $('#closed').hidden = false; send.disabled = true; }

  /* « Choisir ce rôle » : présélectionne le poste et amène au formulaire */
  $$('[data-pick]').forEach((b) => b.addEventListener('click', () => {
    $('#poste').value = b.dataset.pick;
    $$('.role').forEach((r) => r.classList.toggle('is-picked', r.dataset.role === b.dataset.pick));
    validateField('poste');
    $('#candidature').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    setTimeout(() => $('#nom').focus({ preventScroll: true }), 600);
  }));
  $('#poste').addEventListener('change', (e) => $$('.role').forEach((r) => r.classList.toggle('is-picked', r.dataset.role === e.target.value)));

  /* Règles de validation, identiques côté serveur */
  const URL_RE = /^https?:\/\/[^\s.]+\.[^\s]{2,}$/i;
  const rules = {
    nom: (v) => (v.length < 3 ? 'Indique ton nom et ton prénom.' : ''),
    email: (v) => (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? 'Cette adresse e-mail ne semble pas valide.' : ''),
    whatsapp: (v) => { const d = v.replace(/[^\d]/g, ''); return d.length < 8 || d.length > 15 || !/^\+?[\d\s.()-]+$/.test(v) ? 'Indique un numéro WhatsApp valide, avec l\'indicatif.' : ''; },
    ville: () => '',
    age: (v) => (v && (+v < 13 || +v > 99 || !Number.isInteger(+v)) ? 'Indique un âge entre 13 et 99 ans.' : ''),
    lien: (v) => (v && !URL_RE.test(v) ? 'Le lien doit commencer par http:// ou https://' : ''),
    poste: (v) => (!v ? 'Choisis le rôle qui t\'intéresse.' : ''),
    niveau: (v) => (!v ? 'Choisis ton niveau d\'expérience.' : ''),
    competences: () => '',
    motivation: (v) => (v.length < 30 ? `Encore ${30 - v.length} caractère${30 - v.length > 1 ? 's' : ''} au minimum.` : ''),
    realisations: (v) => (v && !URL_RE.test(v) ? 'Le lien doit commencer par http:// ou https://' : ''),
    dispo: (v) => (!v ? 'Indique quand tu es disponible.' : ''),
    heures: (v) => (!v || +v < 1 || +v > 60 ? 'Indique un nombre d\'heures entre 1 et 60.' : ''),
    presentiel: (v) => (!v ? 'Réponds à cette question.' : ''),
    debut: (v) => (!v ? 'Indique une date de début.' : ''),
    pourquoi: () => '',
    consent: (v) => (!v ? 'Ton accord est nécessaire pour envoyer la candidature.' : '')
  };
  const stepFields = { 1: ['nom', 'email', 'whatsapp', 'ville', 'age', 'lien'], 2: ['poste', 'niveau', 'competences', 'motivation', 'realisations'], 3: ['dispo', 'heures', 'presentiel', 'debut', 'pourquoi'], 4: ['consent'] };
  const val = (name) => {
    const el = form.elements[name];
    if (!el) return '';
    if (el instanceof RadioNodeList) return el.value || '';
    if (el.type === 'checkbox') return el.checked;
    return (el.value || '').trim();
  };
  function validateField(name, show = true) {
    const msg = rules[name] ? rules[name](val(name)) : '';
    const err = $('#' + name + '-err');
    const box = (err && err.closest('.f')) || null;
    const el = form.elements[name];
    if (show && err) err.textContent = msg;
    if (box) { box.classList.toggle('is-bad', !!msg && show); box.classList.toggle('is-ok', !msg && !!val(name) && show); }
    if (el && el.setAttribute) el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  }
  Object.keys(rules).forEach((name) => {
    const el = form.elements[name]; if (!el) return;
    const list = el instanceof RadioNodeList ? [...el] : [el];
    list.forEach((x) => {
      x.addEventListener('blur', () => { if (val(name) !== '' || x.type === 'radio') validateField(name); });
      x.addEventListener('input', () => { const box = $('#' + name + '-err')?.closest('.f'); if (box && box.classList.contains('is-bad')) validateField(name); });
      x.addEventListener('change', () => validateField(name));
    });
  });
  function validateStep(n) {
    const bad = stepFields[n].filter((f) => !validateField(f));
    if (bad.length) {
      const first = form.elements[bad[0]];
      const target = first instanceof RadioNodeList ? first[0] : first;
      target && target.focus();
      return false;
    }
    return true;
  }

  /* Navigation entre les étapes */
  function go(n) {
    steps.forEach((s) => { s.hidden = +s.dataset.step !== n; });
    dots.forEach((d) => { const k = +d.dataset.stepDot; d.classList.toggle('is-on', k === n); d.classList.toggle('is-done', k < n); });
    $('#bar').style.width = (n * 25) + '%';
    prev.hidden = n === 1; next.hidden = n === 4; send.hidden = n !== 4;
    current = n;
    if (n === 4) buildRecap();
    live.textContent = `Étape ${n} sur 4`;
    const legend = $('.step__t', steps[n - 1]); legend.setAttribute('tabindex', '-1'); legend.focus({ preventScroll: true });
    const top = form.getBoundingClientRect().top + scrollY - 90; if (scrollY > top) scrollTo({ top, behavior: 'smooth' });
  }
  next.addEventListener('click', () => { if (validateStep(current)) go(current + 1); });
  prev.addEventListener('click', () => go(current - 1));
  form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && current < 4) { e.preventDefault(); next.click(); } });

  /* Récapitulatif avec retour possible à chaque étape */
  const labels = { nom: 'Nom et prénom', email: 'E-mail', whatsapp: 'WhatsApp', ville: 'Ville ou commune', age: 'Âge', lien: 'LinkedIn ou portfolio', poste: 'Poste souhaité', niveau: 'Niveau d\'expérience', competences: 'Compétences et outils', motivation: 'Présentation et motivation', realisations: 'Réalisations', dispo: 'Disponibilité hebdomadaire', heures: 'Heures par semaine', presentiel: 'Présentiel à Abomey-Calavi', debut: 'Date de début', pourquoi: 'Pourquoi CIS' };
  const titles = { 1: 'Informations personnelles', 2: 'Profil et compétences', 3: 'Disponibilité et engagement' };
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function fmt(name, v) { if (name === 'debut' && v) { const [y, m, d] = v.split('-'); return `${d}/${m}/${y}`; } return v; }
  function buildRecap() {
    $('#recap').innerHTML = [1, 2, 3].map((n) => `<section><header><h3>${titles[n]}</h3><button type="button" data-edit="${n}">Modifier</button></header><dl>${stepFields[n].map((f) => `<dt>${labels[f]}</dt><dd>${esc(fmt(f, val(f)) || '·')}</dd>`).join('')}</dl></section>`).join('');
    $$('[data-edit]').forEach((b) => b.addEventListener('click', () => go(+b.dataset.edit)));
  }

  /* Envoi vers Google Sheets, via l'application web Apps Script */
  const alertBox = $('#alert');
  function showError(html) { alertBox.innerHTML = html; alertBox.hidden = false; }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sending || closed) return;
    alertBox.hidden = true;
    if (!validateStep(4)) return;
    for (const n of [1, 2, 3]) if (!stepFields[n].every((f) => validateField(f, false))) { go(n); validateStep(n); return; }
    if (!CFG.endpoint || CFG.endpoint.startsWith('[')) { showError('Le formulaire n\'est pas encore relié au tableur. Merci de réessayer un peu plus tard, ou d\'écrire à l\'équipe sur <a href="https://wa.me/2290194568182">WhatsApp</a>.'); return; }

    const data = { clientRef, elapsedMs: Date.now() - startedAt, site_web: val('site_web') };
    Object.keys(labels).forEach((k) => { data[k] = val(k); });
    data.consent = val('consent') === true;

    sending = true; send.classList.add('is-loading'); send.setAttribute('aria-busy', 'true'); $('.lbl', send).textContent = 'Envoi en cours…';
    try {
      const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 20000);
      const res = await fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(data), signal: ctrl.signal });
      clearTimeout(t);
      const out = await res.json();
      if (!out || !out.ok) throw Object.assign(new Error('refused'), { server: out });
      $('#done-id').textContent = out.id;
      const dlg = $('#done'); dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', '');
      form.reset(); $$('.f', form).forEach((f) => f.classList.remove('is-ok', 'is-bad')); $$('.role').forEach((r) => r.classList.remove('is-picked'));
      go(1);
    } catch (err) {
      const s = err.server;
      if (s && s.error === 'validation' && s.fields) {
        showError('Certaines réponses doivent être corrigées : ' + s.fields.map((f) => labels[f] || f).join(', ') + '.');
      } else if (s && s.error === 'closed') {
        showError('Les candidatures sont closes depuis le 14 décembre 2026.');
      } else if (s && s.error === 'rate') {
        showError('Une candidature vient déjà d\'être envoyée avec ces coordonnées. Patiente quelques minutes avant de réessayer.');
      } else {
        showError('L\'envoi n\'a pas abouti. Vérifie ta connexion et réessaie. Tes réponses sont conservées. Si le problème continue, écris-nous sur <a href="https://wa.me/2290194568182">WhatsApp</a> ou à <a href="mailto:calavi.innovspace@gmail.com">calavi.innovspace@gmail.com</a>.');
      }
    } finally {
      sending = false; send.classList.remove('is-loading'); send.removeAttribute('aria-busy'); $('.lbl', send).textContent = 'Envoyer ma candidature';
    }
  });
  $('#done-close').addEventListener('click', () => $('#done').close());
}
