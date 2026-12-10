/**
 * Calavi Innov Space · candidatures bénévoles
 * Application web Google Apps Script reliée à un tableur Google Sheets.
 *
 * Le site n'envoie que les réponses du formulaire : aucune clé ni aucun identifiant
 * Google n'est exposé. Le tableur de destination est défini par la propriété de script
 * SHEET_ID (Paramètres du projet > Propriétés du script). Pour changer de tableur,
 * modifier SHEET_ID puis lancer setup().
 *
 * Mail aux candidats retenus : dans l'onglet « Candidatures », passer le statut à
 * « Retenue » puis cocher la case « Envoyer le mail ». Le mail part depuis le compte
 * du script, la date d'envoi s'inscrit dans « Mail envoyé le », et la case ne peut plus
 * renvoyer le même mail. Le texte du mail se modifie dans l'onglet « Modèle mail ».
 */

var SHEET_NAME = 'Candidatures';
var TEMPLATE_SHEET = 'Modèle mail';
var CLOSE_AT = new Date('2026-12-21T00:00:00+01:00'); // après le 20 décembre 2026
var STATUTS = ['Nouvelle candidature', 'En cours d\'examen', 'Entretien', 'Retenue', 'Non retenue'];
var POSTES = ['Graphisme', 'Community Management', 'Vidéaste', 'Motion Design', 'Chargé(e) de partenariats et de mobilisation des ressources'];
var NIVEAUX = ['Débutant', 'Intermédiaire', 'Avancé'];
var DISPOS = ['En semaine', 'Le week-end', 'En semaine et le week-end', 'Variable'];
var PRESENTIEL = ['Oui', 'Parfois', 'Non'];
var HEADERS = ['ID', 'Date', 'Prénom', 'Nom', 'E-mail', 'WhatsApp', 'Ville', 'Âge', 'LinkedIn / Portfolio',
  'Poste souhaité', 'Niveau', 'Compétences et outils', 'Lien réalisations', 'Motivation', 'Pourquoi CIS',
  'Disponibilité hebdo', 'Heures / semaine', 'Date de début', 'Présentiel Abomey-Calavi',
  'Consentement', 'Statut', 'Envoyer le mail', 'Mail envoyé le', 'Réf. envoi'];
var COL = {}; HEADERS.forEach(function (h, i) { COL[h] = i + 1; });

var DEFAULT_SUBJECT = 'Bienvenue dans l\'équipe bénévole de Calavi Innov Space';
var DEFAULT_BODY = [
  'Bonjour {prenom},',
  '',
  'Ta candidature pour le rôle « {poste} » a été retenue. Merci d\'avoir répondu à l\'appel à bénévoles de Calavi Innov Space.',
  '',
  'Première étape : rejoins la communauté WhatsApp de Calavi Innov Space. C\'est là que l\'équipe s\'organise et que passent les annonces.',
  'https://chat.whatsapp.com/IyusYgJqStSKMzBs351rtB',
  '',
  'Nous allons aussi te contacter dans les prochains jours pour fixer un premier échange avec l\'équipe : présentation du projet, de ton pôle et de notre façon de travailler ensemble.',
  '',
  'D\'ici là, si tu as une question, réponds simplement à ce mail ou écris-nous sur WhatsApp au +229 01 94 56 81 82.',
  '',
  'Ton identifiant de candidature : {id}',
  '',
  'À très vite,',
  'L\'équipe Calavi Innov Space'
].join('\n');

/* ---------- Réception des candidatures ---------- */

function doGet() {
  return json_({ ok: true, service: 'CIS bénévoles' });
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents || e.postData.contents.length > 20000) return json_({ ok: false, error: 'bad_request' });
    var d = JSON.parse(e.postData.contents);

    // Protections contre les envois automatisés
    if (d.site_web) return json_({ ok: true, id: 'CIS-BEN-26-0000' }); // champ piège rempli : on ignore sans le dire
    if (!(d.elapsedMs > 8000)) return json_({ ok: false, error: 'validation', fields: ['timing'] });
    if (new Date() >= CLOSE_AT) return json_({ ok: false, error: 'closed' });

    var cache = CacheService.getScriptCache();
    var ref = clean_(d.clientRef, 64);
    if (ref) {
      var known = cache.get('ref:' + ref);
      if (known) return json_({ ok: true, id: known }); // même envoi reçu deux fois
    }

    var v = validate_(d);
    if (v.errors.length) return json_({ ok: false, error: 'validation', fields: v.errors });

    var emailKey = 'mail:' + v.email.toLowerCase();
    if (cache.get(emailKey)) return json_({ ok: false, error: 'rate' });

    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    var id;
    try {
      var sh = sheet_();
      var props = PropertiesService.getScriptProperties();
      var n = Number(props.getProperty('COUNTER') || '0') + 1;
      props.setProperty('COUNTER', String(n));
      id = 'CIS-BEN-26-' + ('000' + n).slice(-4);
      var row = [id, new Date(), v.prenom, v.nom, v.email, v.whatsapp, v.ville, v.age, v.lien,
        v.poste, v.niveau, v.competences, v.realisations, v.motivation, v.pourquoi,
        v.dispo, v.heures, v.debut, v.presentiel,
        'Oui', STATUTS[0], false, '', ref].map(safe_);
      sh.appendRow(row);
      sh.getRange(sh.getLastRow(), COL['Envoyer le mail']).insertCheckboxes();
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
    if (ref) cache.put('ref:' + ref, id, 21600);
    cache.put(emailKey, '1', 600);
    return json_({ ok: true, id: id });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'server' });
  }
}

function validate_(d) {
  var e = [], o = {};
  o.prenom = clean_(d.prenom, 60);
  o.nom = clean_(d.nom, 60);
  if (!o.prenom && o.nom.indexOf(' ') > 0) { // ancien format : « Nom et prénom » dans un seul champ
    o.prenom = o.nom.split(' ')[0]; o.nom = o.nom.split(' ').slice(1).join(' ');
  }
  if (o.prenom.length < 2) e.push('prenom');
  if (o.nom.length < 2) e.push('nom');
  o.email = clean_(d.email, 160); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(o.email)) e.push('email');
  o.whatsapp = clean_(d.whatsapp, 25); var digits = o.whatsapp.replace(/\D/g, '');
  if (!/^\+?[\d\s.()-]+$/.test(o.whatsapp) || digits.length < 8 || digits.length > 15) e.push('whatsapp');
  o.ville = clean_(d.ville, 80);
  o.age = clean_(d.age, 3); if (o.age && !(/^\d+$/.test(o.age) && +o.age >= 13 && +o.age <= 99)) e.push('age');
  o.lien = clean_(d.lien, 300); if (o.lien && !/^https?:\/\/\S+\.\S{2,}$/i.test(o.lien)) e.push('lien');
  o.poste = clean_(d.poste, 120); if (POSTES.indexOf(o.poste) < 0) e.push('poste');
  o.niveau = clean_(d.niveau, 20); if (NIVEAUX.indexOf(o.niveau) < 0) e.push('niveau');
  o.competences = clean_(d.competences, 1000);
  o.realisations = clean_(d.realisations, 300); if (o.realisations && !/^https?:\/\/\S+\.\S{2,}$/i.test(o.realisations)) e.push('realisations');
  o.motivation = clean_(d.motivation, 2000); if (o.motivation.length < 30) e.push('motivation');
  o.pourquoi = clean_(d.pourquoi, 1500);
  o.dispo = clean_(d.dispo, 40); if (DISPOS.indexOf(o.dispo) < 0) e.push('dispo');
  o.heures = clean_(d.heures, 3); if (!(/^\d+$/.test(o.heures) && +o.heures >= 1 && +o.heures <= 60)) e.push('heures');
  o.debut = clean_(d.debut, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(o.debut)) e.push('debut');
  o.presentiel = clean_(d.presentiel, 10); if (PRESENTIEL.indexOf(o.presentiel) < 0) e.push('presentiel');
  if (d.consent !== true) e.push('consent');
  o.errors = e;
  return o;
}

/* ---------- Mail aux candidats retenus ---------- */

// Déclencheur installé par installerDeclencheur() : réagit quand on coche « Envoyer le mail ».
function onEditInstalled(e) {
  var r = e && e.range;
  if (!r || r.getSheet().getName() !== SHEET_NAME) return;
  if (r.getColumn() !== COL['Envoyer le mail'] || r.getRow() < 2) return;
  for (var i = 0; i < r.getNumRows(); i++) {
    var row = r.getRow() + i;
    if (r.getSheet().getRange(row, COL['Envoyer le mail']).getValue() === true) sendWelcome_(row);
  }
}

// Menu « CIS » du tableur : envoie le mail à tous les retenus qui ne l'ont pas encore reçu.
function envoyerAuxRetenus() {
  var sh = sheet_(), last = sh.getLastRow(), sent = 0;
  for (var row = 2; row <= last; row++) {
    var statut = sh.getRange(row, COL['Statut']).getValue();
    var deja = sh.getRange(row, COL['Mail envoyé le']).getValue();
    if (statut === 'Retenue' && !deja) { if (sendWelcome_(row)) sent++; }
  }
  try { SpreadsheetApp.getUi().alert(sent + ' mail(s) envoyé(s).'); } catch (e) { console.log(sent + ' mail(s) envoyé(s).'); }
}

function sendWelcome_(row) {
  var sh = sheet_();
  var box = sh.getRange(row, COL['Envoyer le mail']);
  var stamp = sh.getRange(row, COL['Mail envoyé le']);
  var statut = sh.getRange(row, COL['Statut']).getValue();
  if (stamp.getValue()) { box.setValue(true); return false; } // déjà envoyé : jamais deux fois
  if (statut !== 'Retenue') { box.setValue(false); box.setNote('Le mail ne part que si le statut est « Retenue ».'); return false; }
  var email = String(sh.getRange(row, COL['E-mail']).getValue()).trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { box.setValue(false); box.setNote('Adresse e-mail invalide.'); return false; }
  var t = template_();
  var vars = {
    prenom: sh.getRange(row, COL['Prénom']).getValue(),
    nom: sh.getRange(row, COL['Nom']).getValue(),
    poste: sh.getRange(row, COL['Poste souhaité']).getValue(),
    id: sh.getRange(row, COL['ID']).getValue()
  };
  var fill = function (s) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return vars[k] !== undefined ? vars[k] : m; }); };
  try {
    MailApp.sendEmail({ to: email, subject: fill(t.subject), body: fill(t.body), name: 'Calavi Innov Space', replyTo: 'calavi.innovspace@gmail.com' });
  } catch (err) {
    box.setValue(false); box.setNote('Envoi impossible : ' + err.message);
    console.error(err);
    return false;
  }
  stamp.setValue(new Date()).setNumberFormat('dd/MM/yyyy HH:mm');
  box.setValue(true).clearNote();
  return true;
}

function template_() {
  var ss = sheet_().getParent();
  var t = ss.getSheetByName(TEMPLATE_SHEET);
  if (!t) return { subject: DEFAULT_SUBJECT, body: DEFAULT_BODY };
  return { subject: t.getRange('B1').getValue() || DEFAULT_SUBJECT, body: t.getRange('B2').getValue() || DEFAULT_BODY };
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('CIS').addItem('Envoyer le mail à tous les retenus', 'envoyerAuxRetenus').addToUi();
}

/* ---------- Outils ---------- */

function clean_(v, max) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
}

// Empêche qu'une réponse commençant par = + - @ soit lue comme une formule
function safe_(v) {
  return (typeof v === 'string' && /^[=+\-@\t\r]/.test(v)) ? "'" + v : v;
}

function sheet_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!id) throw new Error('SHEET_ID manquant dans les propriétés du script');
  var ss = SpreadsheetApp.openById(id);
  return ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- Installation (à lancer depuis l'éditeur) ---------- */

/** Prépare les onglets. À relancer après tout changement de SHEET_ID. */
function setup() {
  var sh = sheet_();
  var ss = sh.getParent();
  ss.setSpreadsheetTimeZone('Africa/Porto-Novo');
  ['Feuille 1', 'Sheet1'].forEach(function (name) {
    var f = ss.getSheetByName(name);
    if (f && f.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(f);
  });
  if (sh.getLastRow() <= 1) PropertiesService.getScriptProperties().setProperty('COUNTER', '0');
  if (sh.getMaxColumns() < HEADERS.length) sh.insertColumnsAfter(sh.getMaxColumns(), HEADERS.length - sh.getMaxColumns());
  sh.getRange(1, 1, 1, sh.getMaxColumns()).clearDataValidations();
  sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold').setBackground('#1B3FC4').setFontColor('#FFFFFF');
  sh.setFrozenRows(1);
  var rows = sh.getMaxRows() - 1;
  sh.getRange(2, 1, rows, HEADERS.length).clearDataValidations();
  sh.getRange(2, COL['Statut'], rows, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUTS, true).setAllowInvalid(false).build());
  sh.getRange(2, COL['Date'], rows, 1).setNumberFormat('dd/MM/yyyy HH:mm');
  sh.getRange(1, COL['Envoyer le mail'], 1, 2).setBackground('#FF6B1A').setFontColor('#121A2B');
  sh.autoResizeColumns(1, HEADERS.length);

  var t = ss.getSheetByName(TEMPLATE_SHEET) || ss.insertSheet(TEMPLATE_SHEET);
  if (!t.getRange('B1').getValue()) {
    t.getRange('A1:B2').setValues([['Objet', DEFAULT_SUBJECT], ['Message', DEFAULT_BODY]]);
    t.getRange('A4').setValue('Variables utilisables : {prenom} {nom} {poste} {id}. Modifier le texte en B1 et B2, il sera utilisé pour les prochains envois.');
    t.getRange('A1:A2').setFontWeight('bold');
    t.setColumnWidth(1, 110); t.setColumnWidth(2, 640);
    t.getRange('B2').setWrap(true).setVerticalAlignment('top');
  }
}

/** Remet en ordre les lignes reçues avec l'ancien format et retire les lignes de test. */
function reparer() {
  var sh = sheet_();
  var max = sh.getMaxRows();
  var vals = sh.getRange(2, 1, max - 1, HEADERS.length).getValues();
  var keep = [];
  vals.forEach(function (r) {
    if (!r[0]) return;
    if (String(r[3]).indexOf('@') > 0 && String(r[4]).indexOf('@') < 0) {
      var full = String(r[2]).trim(), sp = full.indexOf(' ');
      var prenom = sp > 0 ? full.slice(0, sp) : full, nom = sp > 0 ? full.slice(sp + 1) : '';
      keep.push([r[0], r[1], prenom, nom, r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[12], r[11], r[17], r[13], r[14], r[16], r[15], r[18], r[19] || STATUTS[0], false, '', r[20]]);
    } else if (/^test-/i.test(String(r[4])) || String(r[2]) === 'TEST') {
      return;
    } else {
      keep.push(r);
    }
  });
  sh.getRange(2, 1, max - 1, sh.getMaxColumns()).clearContent().removeCheckboxes();
  if (keep.length) {
    sh.getRange(2, 1, keep.length, HEADERS.length).setValues(keep);
    sh.getRange(2, COL['Envoyer le mail'], keep.length, 1).insertCheckboxes();
    keep.forEach(function (r, i) { sh.getRange(2 + i, COL['Envoyer le mail']).setValue(r[COL['Envoyer le mail'] - 1] === true); });
  }
  var n = 0; keep.forEach(function (r) { var k = Number(String(r[0]).slice(-4)); if (k > n) n = k; });
  PropertiesService.getScriptProperties().setProperty('COUNTER', String(n));
  sh.getRange(2, COL['Date'], max - 1, 1).setNumberFormat('dd/MM/yyyy HH:mm');
  console.log(keep.length + ' ligne(s) gardée(s), compteur à ' + n);
}

/** À lancer une fois pour autoriser l'envoi de mails (n'envoie rien). */
function autoriserMail() {
  console.log('Mails encore possibles aujourd\'hui : ' + MailApp.getRemainingDailyQuota());
}

/** Installe le déclencheur qui envoie le mail quand on coche la case. À lancer une fois. */
function installerDeclencheur() {
  ScriptApp.getProjectTriggers().forEach(function (tr) {
    if (['onEditInstalled', 'onOpen'].indexOf(tr.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(tr);
  });
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  ScriptApp.newTrigger('onEditInstalled').forSpreadsheet(id).onEdit().create();
  ScriptApp.newTrigger('onOpen').forSpreadsheet(id).onOpen().create();
}
