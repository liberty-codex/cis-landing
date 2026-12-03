/**
 * Calavi Innov Space · réception des candidatures bénévoles
 * Application web Google Apps Script reliée à un tableur Google Sheets.
 *
 * Aucune clé ni identifiant n'est exposé dans le site : le formulaire n'envoie
 * que les réponses. Le tableur de destination est défini par la propriété
 * de script SHEET_ID (Paramètres du projet > Propriétés du script).
 * Pour changer de tableur, il suffit de modifier SHEET_ID puis de lancer setup().
 */

var SHEET_NAME = 'Candidatures';
var CLOSE_AT = new Date('2026-12-15T00:00:00+01:00'); // après le 14 décembre 2026
var STATUTS = ['Nouvelle candidature', 'En cours d\'examen', 'Entretien', 'Retenue', 'Non retenue'];
var POSTES = ['Graphisme', 'Community Management', 'Vidéaste', 'Motion Design', 'Chargé(e) de partenariats et de mobilisation des ressources'];
var NIVEAUX = ['Débutant', 'Intermédiaire', 'Avancé'];
var DISPOS = ['En semaine', 'Le week-end', 'En semaine et le week-end', 'Variable'];
var PRESENTIEL = ['Oui', 'Parfois', 'Non'];
var HEADERS = ['ID', 'Date', 'Nom et prénom', 'E-mail', 'WhatsApp', 'Ville', 'Âge', 'LinkedIn / Portfolio',
  'Poste souhaité', 'Niveau', 'Compétences et outils', 'Motivation', 'Lien réalisations',
  'Disponibilité hebdo', 'Heures / semaine', 'Présentiel Abomey-Calavi', 'Date de début', 'Pourquoi CIS',
  'Consentement', 'Statut', 'Réf. envoi'];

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
      sh.appendRow([id, new Date(), v.nom, v.email, v.whatsapp, v.ville, v.age, v.lien,
        v.poste, v.niveau, v.competences, v.motivation, v.realisations,
        v.dispo, v.heures, v.presentiel, v.debut, v.pourquoi,
        'Oui', STATUTS[0], ref].map(safe_));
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
  o.nom = clean_(d.nom, 120); if (o.nom.length < 3) e.push('nom');
  o.email = clean_(d.email, 160); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(o.email)) e.push('email');
  o.whatsapp = clean_(d.whatsapp, 25); var digits = o.whatsapp.replace(/\D/g, '');
  if (!/^\+?[\d\s.()-]+$/.test(o.whatsapp) || digits.length < 8 || digits.length > 15) e.push('whatsapp');
  o.ville = clean_(d.ville, 80);
  o.age = clean_(d.age, 3); if (o.age && !(/^\d+$/.test(o.age) && +o.age >= 13 && +o.age <= 99)) e.push('age');
  o.lien = clean_(d.lien, 300); if (o.lien && !/^https?:\/\/\S+\.\S{2,}$/i.test(o.lien)) e.push('lien');
  o.poste = clean_(d.poste, 120); if (POSTES.indexOf(o.poste) < 0) e.push('poste');
  o.niveau = clean_(d.niveau, 20); if (NIVEAUX.indexOf(o.niveau) < 0) e.push('niveau');
  o.competences = clean_(d.competences, 1000);
  o.motivation = clean_(d.motivation, 2000); if (o.motivation.length < 30) e.push('motivation');
  o.realisations = clean_(d.realisations, 300); if (o.realisations && !/^https?:\/\/\S+\.\S{2,}$/i.test(o.realisations)) e.push('realisations');
  o.dispo = clean_(d.dispo, 40); if (DISPOS.indexOf(o.dispo) < 0) e.push('dispo');
  o.heures = clean_(d.heures, 3); if (!(/^\d+$/.test(o.heures) && +o.heures >= 1 && +o.heures <= 60)) e.push('heures');
  o.presentiel = clean_(d.presentiel, 10); if (PRESENTIEL.indexOf(o.presentiel) < 0) e.push('presentiel');
  o.debut = clean_(d.debut, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(o.debut)) e.push('debut');
  o.pourquoi = clean_(d.pourquoi, 1500);
  if (d.consent !== true) e.push('consent');
  return { errors: e, email: o.email, nom: o.nom, whatsapp: o.whatsapp, ville: o.ville, age: o.age, lien: o.lien,
    poste: o.poste, niveau: o.niveau, competences: o.competences, motivation: o.motivation, realisations: o.realisations,
    dispo: o.dispo, heures: o.heures, presentiel: o.presentiel, debut: o.debut, pourquoi: o.pourquoi };
}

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

/** À lancer une fois depuis l'éditeur (et après tout changement de SHEET_ID). */
function setup() {
  var sh = sheet_();
  var ss = sh.getParent();
  ss.setSpreadsheetTimeZone('Africa/Porto-Novo');
  ['Feuille 1', 'Sheet1'].forEach(function (name) {
    var f = ss.getSheetByName(name);
    if (f && f.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(f);
  });
  if (sh.getLastRow() <= 1) PropertiesService.getScriptProperties().setProperty('COUNTER', '0');
  sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold').setBackground('#1B3FC4').setFontColor('#FFFFFF');
  sh.setFrozenRows(1);
  var col = HEADERS.indexOf('Statut') + 1;
  var rule = SpreadsheetApp.newDataValidation().requireValueInList(STATUTS, true).setAllowInvalid(false).build();
  sh.getRange(2, col, sh.getMaxRows() - 1, 1).setDataValidation(rule);
  sh.getRange(2, 2, sh.getMaxRows() - 1, 1).setNumberFormat('dd/MM/yyyy HH:mm');
  sh.autoResizeColumns(1, HEADERS.length);
}
