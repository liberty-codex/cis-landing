# Relier le formulaire bénévoles à Google Sheets

Le site n'envoie que les réponses du formulaire. Aucun identifiant Google, aucune clé ne se trouve dans le code public. La liaison passe par une application web Google Apps Script, qui écrit dans le tableur.

## 1. Créer le tableur

1. Sur Google Drive (compte calavi.innovspace@gmail.com), créer un tableur nommé par exemple « CIS · Candidatures bénévoles 2026 ».
2. Copier son identifiant : c'est la partie de l'adresse entre `/d/` et `/edit`.

## 2. Créer le script

1. Ouvrir https://script.google.com, puis « Nouveau projet ». Le nommer « CIS bénévoles ».
2. Remplacer le contenu de `Code.gs` par celui du fichier `apps-script/Code.gs` de ce dépôt. Enregistrer.
3. Paramètres du projet (roue dentée) > Propriétés du script > Ajouter :
   - Propriété : `SHEET_ID`
   - Valeur : l'identifiant copié à l'étape 1
4. Dans l'éditeur, choisir la fonction `setup` et cliquer sur « Exécuter ». Google demande d'autoriser l'accès au tableur : accepter avec le compte CIS. L'onglet « Candidatures » est créé avec ses colonnes et la liste des statuts.

## 3. Publier l'application web

1. « Déployer » > « Nouveau déploiement » > type « Application web ».
2. Exécuter en tant que : **Moi**. Qui a accès : **Tout le monde**.
3. Déployer, puis copier l'URL qui se termine par `/exec`.

## 4. Brancher le site

Dans `config.js`, remplacer `[URL DE L'APPLICATION WEB APPS SCRIPT]` par l'URL `/exec`, puis publier le site.

## Changer de tableur plus tard

Modifier la propriété `SHEET_ID`, puis relancer `setup()`. Ni le site ni l'URL ne changent. Si le code de `Code.gs` est modifié, faire « Gérer les déploiements » > modifier > « Nouvelle version » pour garder la même URL.

## Colonnes du tableur

ID · Date · Nom et prénom · E-mail · WhatsApp · Ville · Âge · LinkedIn / Portfolio · Poste souhaité · Niveau · Compétences et outils · Motivation · Lien réalisations · Disponibilité hebdo · Heures / semaine · Présentiel Abomey-Calavi · Date de début · Pourquoi CIS · Consentement · Statut · Réf. envoi

Le statut démarre à « Nouvelle candidature ». La liste déroulante propose : En cours d'examen, Entretien, Retenue, Non retenue.

## Protections en place

- Validation de chaque champ côté serveur (formats, longueurs, valeurs autorisées).
- Champ piège invisible et délai minimal de remplissage contre les robots.
- Une seule candidature par adresse e-mail toutes les 10 minutes.
- Un double clic ou un renvoi réseau ne crée pas de doublon (référence d'envoi unique).
- Les réponses commençant par `=`, `+`, `-` ou `@` sont neutralisées pour ne pas être lues comme des formules.
- Fermeture automatique après le 14 décembre 2026, côté site et côté serveur.
- Le message de confirmation ne s'affiche qu'après la réponse positive du serveur, avec l'identifiant de candidature (format CIS-BEN-26-0001).
