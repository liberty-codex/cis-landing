{
  const CFG = window.CIS_CONFIG || {};
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const form = $('#form');
  const steps = $$('.fstep', form);
  const dots = $$('[data-step-dot]', form);
  const prev = $('#prev'), next = $('#next'), send = $('#send');
  const live = $('#step-live'), count = $('#count');
  const TOTAL = steps.length;
  const startedAt = Date.now();
  const DRAFT_KEY = 'cis-benevole-brouillon';
  let current = 1, sending = false;
  const clientRef = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));

  /* Période de candidature */
  const END = Date.parse(CFG.closeAt || '');
  let closed = false;
  const shut = () => {
    closed = true; send.disabled = true;
    form.hidden = true; $('#closed').hidden = false;
    $('#cd-n').hidden = true; $('#cd-k').hidden = true; $('#cd-end').hidden = false;
  };
  const pad = (n) => String(n).padStart(2, '0');
  const tick = () => {
    const left = END - Date.now();
    if (!(left > 0)) { shut(); return false; }
    const s = Math.floor(left / 1000);
    const u = { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 };
    for (const k in u) { const el = $(`[data-u="${k}"]`); if (el) el.textContent = k === 'd' ? u.d : pad(u[k]); }
    return true;
  };
  if (!isNaN(END) && tick()) { const timer = setInterval(() => { if (!tick()) clearInterval(timer); }, 1000); }

  /* Règles de validation (les mêmes sont appliquées par le serveur) */
  const URL_RE = /^https?:\/\/[^\s.]+\.[^\s]{2,}$/i;
  const rules = {
    prenom: (v) => (v.length < 2 ? 'Indique ton prénom.' : ''),
    nom: (v) => (v.length < 2 ? 'Indique ton nom.' : ''),
    email: (v) => (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? 'Cette adresse e-mail ne semble pas valide.' : ''),
    whatsapp: (v) => { const d = v.replace(/[^\d]/g, ''); return d.length < 8 || d.length > 15 || !/^\+?[\d\s.()-]+$/.test(v) ? 'Indique un numéro WhatsApp valide, avec l\'indicatif.' : ''; },
    ville: () => '',
    age: (v) => (v && (+v < 13 || +v > 99 || !Number.isInteger(+v)) ? 'Indique un âge entre 13 et 99 ans.' : ''),
    lien: (v) => (v && !URL_RE.test(v) ? 'Le lien doit commencer par http:// ou https://' : ''),
    poste: (v) => (!v ? 'Choisis le rôle qui t\'intéresse.' : ''),
    niveau: (v) => (!v ? 'Choisis ton niveau d\'expérience.' : ''),
    competences: () => '',
    realisations: (v) => (v && !URL_RE.test(v) ? 'Le lien doit commencer par http:// ou https://' : ''),
    motivation: (v) => (v.length < 30 ? `Encore ${30 - v.length} caractère${30 - v.length > 1 ? 's' : ''} au minimum.` : ''),
    pourquoi: () => '',
    dispo: (v) => (!v ? 'Indique quand tu es disponible.' : ''),
    heures: (v) => (!v || +v < 1 || +v > 60 ? 'Indique un nombre d\'heures entre 1 et 60.' : ''),
    debut: (v) => (!v ? 'Indique une date de début.' : ''),
    presentiel: (v) => (!v ? 'Réponds à cette question.' : ''),
    consent: (v) => (!v ? 'Ton accord est nécessaire pour envoyer la candidature.' : '')
  };
  const stepFields = {
    1: ['prenom', 'nom', 'email', 'whatsapp', 'ville', 'age', 'lien'],
    2: ['poste', 'niveau', 'competences', 'realisations'],
    3: ['motivation', 'pourquoi', 'dispo', 'heures', 'debut', 'presentiel'],
    4: ['consent']
  };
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
    const box = err && err.closest('.f');
    const el = form.elements[name];
    if (show && err) err.textContent = msg;
    if (box) { box.classList.toggle('is-bad', !!msg && show); box.classList.toggle('is-ok', !msg && !!val(name) && show); }
    if (el && el.setAttribute) el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  }
  Object.keys(rules).forEach((name) => {
    const el = form.elements[name]; if (!el) return;
    (el instanceof RadioNodeList ? [...el] : [el]).forEach((x) => {
      x.addEventListener('blur', () => { if (val(name) !== '' && x.type !== 'radio') validateField(name); });
      x.addEventListener('input', () => { const box = $('#' + name + '-err')?.closest('.f'); if (box && box.classList.contains('is-bad')) validateField(name); });
      x.addEventListener('change', () => { validateField(name); saveDraft(); });
    });
  });
  function validateStep(n) {
    const bad = stepFields[n].filter((f) => !validateField(f));
    if (bad.length) {
      const first = form.elements[bad[0]];
      const target = first instanceof RadioNodeList ? first[0] : first;
      if (target) target.focus();
      return false;
    }
    return true;
  }

  /* Étapes */
  function go(n) {
    steps.forEach((s) => { s.hidden = +s.dataset.step !== n; });
    dots.forEach((d) => { const k = +d.dataset.stepDot; d.classList.toggle('is-on', k === n); d.classList.toggle('is-done', k < n); });
    prev.hidden = n === 1; next.hidden = n === TOTAL; send.hidden = n !== TOTAL;
    count.textContent = `${n} / ${TOTAL}`;
    current = n;
    if (n === TOTAL) buildRecap();
    live.textContent = `Étape ${n} sur ${TOTAL}`;
    const legend = $('.step__t', steps[n - 1]); legend.setAttribute('tabindex', '-1'); legend.focus({ preventScroll: true });
    const top = form.getBoundingClientRect().top + scrollY - 90;
    if (scrollY > top) scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  next.addEventListener('click', () => { if (validateStep(current)) go(current + 1); });
  prev.addEventListener('click', () => go(current - 1));
  form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && current < TOTAL) { e.preventDefault(); next.click(); } });

  /* Brouillon gardé sur l'appareil jusqu'à l'envoi */
  const draftFields = Object.keys(rules).filter((k) => k !== 'consent');
  function saveDraft() {
    try { const d = {}; draftFields.forEach((k) => { d[k] = val(k); }); localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch (e) { /* stockage indisponible */ }
  }
  function restoreDraft() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch (e) { d = null; }
    if (!d) return;
    let any = false;
    draftFields.forEach((k) => {
      const el = form.elements[k]; if (!el || !d[k]) return;
      if (el instanceof RadioNodeList) { const r = [...el].find((x) => x.value === d[k]); if (r) { r.checked = true; any = true; } }
      else { el.value = d[k]; any = true; }
    });
    if (any) $('#draft').hidden = false;
  }
  form.addEventListener('input', () => { clearTimeout(saveDraft.t); saveDraft.t = setTimeout(saveDraft, 400); });
  restoreDraft();

  /* Récapitulatif */
  const labels = { prenom: 'Prénom', nom: 'Nom', email: 'E-mail', whatsapp: 'WhatsApp', ville: 'Ville ou commune', age: 'Âge', lien: 'LinkedIn ou portfolio', poste: 'Poste souhaité', niveau: 'Niveau d\'expérience', competences: 'Compétences et outils', realisations: 'Réalisations', motivation: 'Présentation et motivation', pourquoi: 'Pourquoi CIS', dispo: 'Disponibilité hebdomadaire', heures: 'Heures par semaine', debut: 'Date de début', presentiel: 'Présentiel à Abomey-Calavi' };
  const titles = { 1: 'Informations personnelles', 2: 'Ton rôle', 3: 'Motivation et disponibilité' };
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (name, v) => { if (name === 'debut' && v) { const [y, m, d] = v.split('-'); return `${d}/${m}/${y}`; } return v; };
  function buildRecap() {
    $('#recap').innerHTML = [1, 2, 3].map((n) => `<section><header><h3>${titles[n]}</h3><button type="button" data-edit="${n}">Modifier</button></header><dl>${stepFields[n].map((f) => `<dt>${labels[f]}</dt><dd>${esc(fmt(f, val(f)) || '·')}</dd>`).join('')}</dl></section>`).join('');
    $$('[data-edit]').forEach((b) => b.addEventListener('click', () => go(+b.dataset.edit)));
  }

  /* Envoi vers Google Sheets (application web Apps Script) */
  const alertBox = $('#alert');
  const showError = (html) => { alertBox.innerHTML = html; alertBox.hidden = false; };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sending || closed) return;
    alertBox.hidden = true;
    if (!validateStep(TOTAL)) return;
    for (const n of [1, 2, 3]) if (!stepFields[n].every((f) => validateField(f, false))) { go(n); validateStep(n); return; }
    if (!CFG.endpoint || CFG.endpoint.startsWith('[')) { showError('Le formulaire n\'est pas encore relié au tableur. Merci de réessayer un peu plus tard.'); return; }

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
      $('#done-mail').textContent = data.email;
      const dlg = $('#done'); dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', '');
      try { localStorage.removeItem(DRAFT_KEY); } catch (err) { /* rien */ }
      form.reset(); $('#draft').hidden = true; $$('.f', form).forEach((f) => f.classList.remove('is-ok', 'is-bad'));
      go(1);
    } catch (err) {
      const s = err.server;
      if (s && s.error === 'validation' && s.fields) showError('Certaines réponses doivent être corrigées : ' + s.fields.map((f) => labels[f] || f).join(', ') + '.');
      else if (s && s.error === 'closed') showError('Les candidatures sont closes depuis le 20 décembre 2026.');
      else if (s && s.error === 'rate') showError('Une candidature vient déjà d\'être envoyée avec ces coordonnées. Patiente quelques minutes avant de réessayer.');
      else showError('L\'envoi n\'a pas abouti. Vérifie ta connexion et réessaie : tes réponses sont conservées. Si le problème continue, écris-nous sur <a href="https://wa.me/2290194568182">WhatsApp</a> ou à <a href="mailto:calavi.innovspace@gmail.com">calavi.innovspace@gmail.com</a>.');
    } finally {
      sending = false; send.classList.remove('is-loading'); send.removeAttribute('aria-busy'); $('.lbl', send).textContent = 'Envoyer ma candidature';
    }
  });
  $('#done-close').addEventListener('click', () => $('#done').close());
}
