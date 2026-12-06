# 🤿 Carnet de plongée

Application web **mobile-first** pour tenir son carnet de plongée sous-marine.

**L'essentiel**
- **Tableau de bord** : temps total sous l'eau (`24h 30min`), record de profondeur, nombre de plongées, raccourcis, alertes d'expiration des documents.
- **Carnet** : création, consultation, modification et suppression de plongées. Date et heure, durée, profondeur, lieu, pays, GPS et carte, **photos**, binôme, club, notes, **faune observée** et **paramètres extensibles** :
  - *plongée* : type (bateau, nuit, épave…), rôle, paliers, profondeur moyenne ;
  - *équipement* : bouteille, stab, combinaison, lestage en kg décimaux, ordinateur ;
  - *gaz* : mélange, pressions de début et de fin ;
  - *conditions* : température, visibilité, courant, mer, météo.
- **Passeport virtuel** : chaque plongée appose **automatiquement un tampon** numéroté et daté, avec une encre qui dépend de la profondeur. Chaque nouveau pays ajoute un **visa** ; **26 badges** se débloquent tout seuls (nuit, épave, 40 m, 100 plongées…).
- **Coffre-fort de documents** : brevets, cartes de niveau, licence, certificat médical, assurance… Image ou PDF, dates, aperçu, téléchargement, **rappels au calendrier**.

**Pour aller plus loin**
- **Mode hors ligne** : l'application et vos données restent consultables sans réseau, sur le bateau par exemple. Une plongée saisie hors ligne est envoyée et tamponnée dès le retour du réseau.
- **Carte des sites** (OpenStreetMap), **aquarium** de la faune observée, **statistiques** : plongées par mois, zones de profondeur, **consommation d'air** en L/min.
- **Validation par un moniteur** : un QR code ouvre une page où le directeur de plongée signe au doigt, sans créer de compte.
- **Export** du carnet en **PDF** (imprimable, avec les signatures) et en CSV.
- **Mon historique** : reprenez un ancien carnet sans tout ressaisir (nombre de plongées et heures « avant ce carnet », **import CSV** depuis un tableur ou une autre appli, **saisie rapide** ligne par ligne).
- **Sécurité** : intervalle de surface et plongées **successives** (repère MN90), compte à rebours **« pas d'avion avant… »**, **fiche d'urgence hors ligne** (196 CROSS, 112, 15, contacts, infos médicales que vous choisissez d'y mettre), **calculs Nitrox** (MOD, PpO2, meilleur mélange) et alerte sur chaque plongée.
- **Formation** : **prérogatives** FFESSM / PADI / CMAS selon votre niveau, alerte si une plongée les dépasse, **objectifs de formation** validés par le moniteur via le même QR code.
- **Matériel** : inventaire avec **révisions** (détendeur, TIV, requalification…), rappels par e-mail et au calendrier.
- **Binômes** : liez vos carnets par un code et **envoyez une plongée commune** : elle s'ajoute au carnet de l'autre, avec son tampon.
- Les petits plus : **note** de 1 à 5 étoiles, **sites favoris** avec vos notes, **check-list du sac**, **mode sombre** (clair / sombre / auto).
- **Bonus facultatif** : import depuis un **ordinateur de plongée** (Garmin Descent `.fit`, ou UDDF), avec le graphique du **profil**. Le carnet fonctionne exactement pareil sans ordinateur.
- Comptes Supabase (e-mail + mot de passe, Google en option), RLS stricte, **suppression de compte**, rappels d'expiration par **e-mail** (option serveur).

![Aperçu mobile : tableau de bord, fiche de plongée, visas, statistiques, badges](docs/apercu-mobile.jpg)

<details>
<summary>Aperçu sur ordinateur</summary>

![Fiche de plongée sur ordinateur](docs/apercu-ordinateur.jpg)

</details>

*Captures réalisées avec des données de démonstration.*

**Stack** : Vite · React 19 · TypeScript · Tailwind CSS 4 · TanStack Query (cache persistant) · React Router · PWA (Workbox) · Supabase (Auth, PostgreSQL, Storage, Realtime, Edge Functions).

L'architecture détaillée (schéma SQL, RLS, Storage, tampons, hors ligne, validation) est dans [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## 1. Créer le projet Supabase (10 min)

1. Créez un projet sur [supabase.com](https://supabase.com) (offre gratuite suffisante). À la création, dans *Data access* : laissez **Enable Data API** coché, **décochez** *Grant API access to new tables automatically* et cochez *Enable RLS on new tables automatically*. Les scripts donnent eux-mêmes les droits nécessaires.
2. **Base de données** : dans *SQL Editor › New query*, exécutez **dans l'ordre** :
   1. [`supabase/migrations/20261202000000_init.sql`](supabase/migrations/20261202000000_init.sql) : tables, RLS, tampons, statistiques, buckets Storage ;
   2. [`supabase/migrations/20261202100000_features.sql`](supabase/migrations/20261202100000_features.sql) : pays, faune, profils, validation moniteur, rappels, suppression de compte ;
   3. [`supabase/migrations/20261203100000_logbook_plus.sql`](supabase/migrations/20261203100000_logbook_plus.sql) : historique, note, fiche d'urgence, matériel, objectifs de formation, sites favoris, binômes et partage ;
   4. [`supabase/migrations/20261206100000_admin_stats.sql`](supabase/migrations/20261206100000_admin_stats.sql) : statistiques du site réservées à l'administrateur.

   Les scripts peuvent être relancés sans risque.
3. **Authentification** : *Authentication › URL Configuration*
   - **Site URL** : l'adresse de production, par exemple `https://<utilisateur>.github.io/<depot>/`.
   - **Redirect URLs** : ajoutez `http://localhost:5173/**` et `https://<utilisateur>.github.io/<depot>/**` (ou votre domaine Vercel/Netlify).
   - Conseillé : dans *Authentication › Providers › Email*, fixez la longueur minimale du mot de passe à 8.
4. **Clés** : dans *Project Settings › API Keys*, notez l'**URL du projet** (`https://xxxx.supabase.co`, sans `/rest/v1/`) et la **Publishable key** (`sb_publishable_…`). Sur un ancien projet, utilisez la clé **anon public**.
   > ⚠️ N'utilisez **jamais** la clé `service_role` / `secret` dans l'application : elle contourne la RLS.

*Avec la CLI Supabase : `supabase link --project-ref <ref>` puis `supabase db push`.*

### (Optionnel) Connexion avec Google

Dans *Authentication › Providers › Google*, renseignez l'ID client et le secret OAuth Google, puis mettez `VITE_AUTH_GOOGLE=true`.

---

## 2. Lancer en local

Prérequis : Node.js 20.19 ou plus récent.

```bash
git clone https://github.com/<utilisateur>/<depot>.git
cd <depot>
cp .env.example .env.local      # puis renseignez VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY
npm install
npm run dev                     # http://localhost:5173
```

Pour tester sur votre téléphone sur le même Wi-Fi : `npm run dev -- --host`, puis ouvrez l'adresse « Network » affichée. La géolocalisation demande HTTPS, sauf sur `localhost`. Le mode hors ligne (service worker) n'est actif qu'en build de production : `npm run build && npm run preview`.

| Commande | Rôle |
|----------|------|
| `npm run dev` | serveur de développement |
| `npm run build` | vérification TypeScript + build de production dans `dist/` (avec service worker) |
| `npm run preview` | sert le build localement |
| `npm run lint` | ESLint |
| `npm test` | tests unitaires (Vitest) : formats, badges, consommation, import `.fit`/UDDF, rappels… |
| `supabase/tests/run.sh` | tests SQL des migrations sur un PostgreSQL local (RLS, tampons, validation, rappels) |

---

## 3. Déployer

Aucune clé n'est versionnée : `.env*` est ignoré par git, et les valeurs sont fournies au service d'hébergement.

### Option A : GitHub Pages (workflow inclus)

1. Dans *Settings › Pages › Build and deployment › Source*, choisissez **GitHub Actions**.
2. Dans *Settings › Secrets and variables › Actions › New repository secret*, créez `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Poussez sur `main`, ou relancez le workflow dans l'onglet *Actions*. L'application est publiée sur `https://<utilisateur>.github.io/<depot>/`.

Tant que les secrets sont absents, le workflow vérifie le code (lint, tests, build) sans déployer.
Variables facultatives (onglet *Variables*) : `VITE_AUTH_GOOGLE=true`, et `VITE_BASE_PATH=/` si vous utilisez un domaine personnalisé.

### Option B : Vercel

Dans *Add New › Project*, importez le dépôt (framework détecté : Vite), ajoutez les variables `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`, puis cliquez sur *Deploy*. `vercel.json` gère déjà les URL de l'application.

### Option C : Netlify

Importez le dépôt avec la commande de build `npm run build` et le dossier `dist`, puis ajoutez les deux variables. Le fichier `public/_redirects` gère les URL de l'application.

> Après le déploiement, pensez à ajouter l'URL de production dans les **Redirect URLs** Supabase (étape 1.3).

---

## 4. Options côté serveur (facultatives)

L'application est complète sans ces réglages. Ils ajoutent des e-mails automatiques et des e-mails à votre image.

### Rappels d'expiration par e-mail

Une Edge Function envoie un e-mail à J-30, J-7 et le jour J pour les documents qui expirent (certificat médical, licence…) et pour les **révisions du matériel**. Une personne qui a les deux reçoit un seul e-mail. Chaque rappel ne part qu'une fois. Chacun peut les désactiver dans *Profil › Rappels*. Les **rappels au calendrier** (`.ics`, depuis *Documents* et *Matériel*) fonctionnent, eux, sans aucune configuration.

> Après une mise à jour de [`index.ts`](supabase/functions/expiry-reminders/index.ts), redéployez la fonction (même procédure) pour qu'elle prenne en compte les nouveautés.

1. Créez un compte sur [resend.com](https://resend.com) (gratuit jusqu'à 100 e-mails/jour) et une **clé API**. Sans domaine vérifié, Resend n'envoie qu'à l'adresse de votre compte Resend : c'est suffisant pour un usage personnel.
2. Dans Supabase, ouvrez *Edge Functions › Deploy a new function › Via Editor*. Nommez-la `expiry-reminders`, collez le contenu de [`supabase/functions/expiry-reminders/index.ts`](supabase/functions/expiry-reminders/index.ts) (fichier autonome), **décochez « Verify JWT »**, puis déployez.
   *Avec la CLI : `supabase functions deploy expiry-reminders --no-verify-jwt`.*
3. Dans *Edge Functions › Secrets*, ajoutez :
   - `RESEND_API_KEY` : votre clé Resend ;
   - `REMINDER_FROM` : par exemple `Carnet de plongée <onboarding@resend.dev>` ;
   - `APP_URL` : l'adresse de l'application ;
   - `CRON_SECRET` : une longue chaîne aléatoire de votre choix.
4. Planifiez un appel quotidien : collez [`supabase/cron.example.sql`](supabase/cron.example.sql) dans le *SQL Editor* après avoir remplacé `<PROJECT_REF>` et `<CRON_SECRET>`. Autre solution : *Integrations › Cron › Create job*, type « Supabase Edge Function », avec l'en-tête `x-cron-secret`.

Sans `RESEND_API_KEY`, la fonction tourne en simulation : elle liste les e-mails qu'elle aurait envoyés.

### E-mails de connexion en français

Les modèles sont dans [`supabase/templates/`](supabase/templates/) :
- `confirmation.html` pour « Confirm signup » ;
- `recovery.html` pour « Reset password » ;
- `email-change.html` pour « Change email address ».

Collez-les dans *Authentication › Emails › Templates* ; le sujet conseillé est indiqué en tête de chaque fichier.
> Depuis juin 2026, un **projet gratuit** qui utilise l'e-mail par défaut de Supabase ne peut plus modifier ses modèles : branchez d'abord un SMTP (ci-dessous).

### Inviter d'autres plongeurs

Le service d'e-mail par défaut de Supabase n'envoie **qu'aux membres de l'équipe du projet** (votre organisation Supabase), à raison de **2 messages par heure**. Les autres personnes ne reçoivent ni le lien de confirmation ni celui de réinitialisation.

- **Pour quelques proches, sans rien configurer** : créez leur compte vous-même dans *Authentication › Users › Add user › Create new user*, avec un mot de passe et « Auto Confirm User » coché. Ils peuvent se connecter tout de suite. En cas d'oubli, changez leur mot de passe au même endroit.
- **Pour des inscriptions libres** : branchez un SMTP dans *Authentication › Emails › SMTP Settings*, par exemple Resend : hôte `smtp.resend.com`, port `465`, utilisateur `resend`, mot de passe = votre clé API. L'expéditeur doit être une adresse d'un **domaine vérifié** chez Resend (un nom de domaine coûte une dizaine d'euros par an). Ajustez ensuite la limite d'envoi dans *Authentication › Rate Limits*.

### Statistiques du site (administrateur)

Une page *Plus › Statistiques du site* affiche des chiffres globaux : comptes créés, comptes actifs, plongées enregistrées, inscriptions par mois, fonctions utilisées et **espace occupé** par rapport aux limites de l'offre gratuite. Elle ne montre ni e-mail ni contenu de carnet.

Elle n'apparaît que pour les comptes listés dans la table `app_admins`. Pour vous y ajouter, exécutez une fois dans le *SQL Editor* :

```sql
insert into public.app_admins (user_id)
select id from auth.users where email = 'vous@exemple.fr'
on conflict do nothing;
```

Personne ne peut s'ajouter depuis l'application : la table n'est modifiable que depuis le tableau de bord Supabase, et la base refuse les statistiques à tout autre compte.

### Limites de l'offre gratuite de Supabase

50 000 utilisateurs actifs par mois, base de 500 Mo, **1 Go de fichiers**, **5 Go de trafic par mois**, 2 projets. Pour un carnet de plongée, ce sont les **photos** qui comptent : environ 400 Ko chacune une fois compressées, soit environ 2 500 photos au total. Un projet gratuit est **mis en pause après une semaine sans activité** : il se réactive depuis le tableau de bord, et vos données sont conservées. L'offre Pro (25 $/mois) lève ces limites.

---

## 5. Utilisation

### Hors ligne

Ouvrez l'application une fois avec du réseau : elle se met en cache sur l'appareil, pages, données déjà vues et photos consultées. Sans réseau :
- tout reste consultable ;
- les nouvelles plongées sont gardées sur l'appareil, photos comprises, et marquées « en attente » dans le carnet ;
- dès le retour du réseau, elles sont envoyées automatiquement et le tampon est apposé.

Modifier ou supprimer une plongée demande une connexion.

### Importer depuis un ordinateur de plongée (bonus)

Dans le formulaire « Nouvelle plongée », touchez **Importer depuis un ordinateur**. Tout est pré-rempli et reste modifiable : date, heure locale, durée, profondeurs, température, gaz, pressions, GPS et **profil**.
- **Garmin Descent** : sur [connect.garmin.com](https://connect.garmin.com), ouvrez l'activité, puis ⚙️ › *Exporter le fichier d'origine*. Le `.zip` est accepté tel quel.
- **Autres marques** : exportez au format **UDDF** depuis Subsurface, Shearwater Cloud, MacDive…
- Pour essayer sans ordinateur : [`docs/exemples/exemple-garmin-descent.fit`](docs/exemples/exemple-garmin-descent.fit).

La lecture des `.fit` utilise le [Garmin FIT SDK](https://developer.garmin.com/fit/) (licence FIT Protocol), chargé seulement à l'usage.

### Faire valider une plongée par un moniteur

Sur la fiche d'une plongée, touchez **Générer le QR code**. Le moniteur le scanne, vérifie la plongée, indique son nom et sa qualification, puis **signe au doigt**. La signature apparaît en direct sur votre fiche et figure dans l'export PDF. Le lien est valable 7 jours et ne peut servir qu'une fois.

Même principe pour un **objectif de formation** (*Plus › Formation*) : touchez l'objectif, puis **Générer le QR code**.

### Reprendre un ancien carnet

*Plus › Mon historique* :
- **Avant ce carnet** : indiquez simplement le nombre de plongées et le temps total déjà effectués. Ils s'ajoutent aux totaux de l'accueil et aux badges, et la numérotation continue à la suite.
- **Importer un tableur** : un fichier CSV (Excel, Numbers, Google Sheets, export d'une autre application). Les colonnes sont reconnues automatiquement (date, heure, durée, profondeur, site, lieu, binôme, mélange…) ; un aperçu signale les lignes invalides et les doublons avant l'import. Un modèle est téléchargeable sur la page.
- **Saisie rapide** : date, site, profondeur et durée, ligne par ligne. Le reste se complète plus tard.

### Sécurité, binômes et matériel

- **Pas d'avion** : après la dernière plongée, l'accueil affiche l'heure à partir de laquelle prendre l'avion (12 h, 18 h si plusieurs plongées ou plusieurs jours, 24 h après des paliers obligatoires). Ce sont des repères indicatifs : votre ordinateur et votre formation font foi.
- **Urgence** (bouton *SOS* de l'accueil) : numéros d'urgence, gestes à faire, personnes à prévenir et dernière plongée, consultables **sans réseau**. Chaque information médicale est facultative.
- **Binômes** : échangez vos codes dans *Plus › Binômes*. Seuls le nom, le niveau et le club sont visibles. Une plongée partagée transmet le lieu, la date, la profondeur, la durée, les conditions et la faune, jamais les photos, notes ou documents.
- **Matériel** : chaque équipement a ses révisions et leur périodicité (préremplies, modifiables). Le bouton *Fait* enregistre la révision du jour.

---

## 6. Faire évoluer l'application

### Ajouter un paramètre technique (sans migration SQL)

Ajoutez une entrée dans [`src/lib/technical-fields.ts`](src/lib/technical-fields.ts) :

```ts
{
  key: 'hood',
  label: 'Cagoule',
  group: 'equipment',
  icon: Shirt,                 // icône lucide-react
  kind: 'choice',              // 'choice' (une valeur), 'tags' (plusieurs) ou 'number'
  options: ['Aucune', '3 mm', '5 mm', '7 mm'],
},
// champ numérique :
{ key: 'tank_volume_l', label: 'Volume bouteille', group: 'equipment', icon: Cylinder,
  kind: 'number', unit: 'L', min: 1, max: 30, step: 1 },
```

Le formulaire, la fiche de plongée, la page de validation et l'export CSV s'adaptent automatiquement. La valeur est enregistrée dans la colonne JSONB `dives.technical`.

### Ajouter un badge ou une espèce

Les badges sont dans [`src/lib/badges.ts`](src/lib/badges.ts) (une règle par badge), les espèces suggérées dans [`src/lib/species.ts`](src/lib/species.ts).

### Ajouter un club (avec son logo)

Les clubs proposés dans *Profil › Club* sont déclarés dans [`src/lib/clubs.ts`](src/lib/clubs.ts). Pour en ajouter un, déposez son logo carré, de préférence **sans fond** (PNG ou WebP transparent, environ 512 px), dans `src/assets/clubs/`, puis ajoutez une entrée avec son nom court, son nom complet et ses autres écritures. Le logo n'apparaît que pour ce club : profil, couverture du passeport, plongées faites avec lui. Un club saisi librement s'affiche sans logo.

### Ajouter un logo au choix

Les logos proposés dans *Profil › Apparence* sont déclarés dans [`src/lib/logos.ts`](src/lib/logos.ts). Pour en ajouter un, par exemple `requin` :
1. Déposez le SVG carré (512 × 512, coins arrondis) dans `src/assets/logos/` et ajoutez-le à la liste `LOGOS`.
2. Exportez la même image **sans coins arrondis** en PNG 180, 192 et 512 px : `public/icons/requin-180.png`, `requin-192.png`, `requin-512.png`.
3. Copiez `public/manifest-passeport.webmanifest` en `public/manifest-requin.webmanifest` et remplacez `passeport` par `requin` dans les chemins des icônes.

Le logo par défaut est `DEFAULT_LOGO` (« Carnet & bouteilles »).

### Modifier le schéma

Ajoutez un nouveau fichier dans `supabase/migrations/` (sans modifier les existants), exécutez-le, puis régénérez les types :

```bash
npx supabase gen types typescript --project-id <ref> --schema public > src/lib/database.types.ts
```

Si vous ajoutez une colonne à `dives`, recréez la vue `dive_log` pour qu'elle l'expose (voir le début de la migration 2).

---

## 7. Sécurité en bref

- RLS activée sur toutes les tables, avec `user_id = auth.uid()` partout.
- **Binômes** : un lien ne se crée qu'avec le code de l'autre (fonction RPC) et l'on ne voit d'un binôme que son nom, son niveau et son club. Une plongée partagée est une copie figée : le destinataire l'accepte ou la refuse, sans jamais accéder au carnet de l'expéditeur.
- Le passeport et les tampons sont en **lecture seule** pour le client : seuls les triggers SQL écrivent.
- **Validation moniteur** : le plongeur ne peut ni modifier ni fabriquer une signature. Le moniteur, sans compte, n'accède qu'à la plongée liée à son jeton secret (deux fonctions RPC), signe une seule fois et avant expiration. La signature n'est que du tracé vectoriel, contrôlé côté base.
- Les buckets Storage sont **privés**, chaque utilisateur est cloisonné dans son dossier `{user_id}/…`, et les fichiers sont servis par des URL signées d'une heure.
- À la déconnexion, le cache hors ligne (données et fichiers) est effacé de l'appareil.
- La clé publique Supabase est faite pour être exposée dans le navigateur. Seule la clé `service_role` est secrète, et seule l'Edge Function des rappels l'utilise (fournie par Supabase).

Toutes ces règles sont testées sur PostgreSQL (`supabase/tests/run.sh`).
