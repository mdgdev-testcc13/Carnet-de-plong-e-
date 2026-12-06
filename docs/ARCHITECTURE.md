# Architecture

Ce document décrit l'organisation du code, le schéma de base de données Supabase, la sécurité (RLS + Storage), le flux de tamponnage automatique du passeport, le mode hors ligne, la validation par un moniteur et les rappels d'expiration.

---

## 1. Vue d'ensemble

```mermaid
flowchart LR
  subgraph Navigateur["Navigateur (mobile ou ordinateur)"]
    UI["React 19 + Tailwind 4<br/>pages & composants"]
    RQ["TanStack Query<br/>cache + invalidations"]
    SDK["supabase-js"]
    UI --> RQ --> SDK
  end
  subgraph Supabase
    AUTH["Auth<br/>e-mail / mot de passe, Google"]
    API["API REST (PostgREST)"]
    DB[("PostgreSQL<br/>RLS + triggers + vues")]
    ST["Storage<br/>buckets privés"]
    RT["Realtime"]
    API --> DB
    DB -- changements --> RT
  end
  SDK --> AUTH
  SDK --> API
  SDK --> ST
  RT -- websocket --> SDK
```

- **Aucun serveur applicatif** : le navigateur parle directement à Supabase. La sécurité repose entièrement sur la **Row Level Security** côté base et sur les politiques Storage ; la clé publique embarquée dans le site ne donne accès à rien sans session.
- Les **statistiques** et la **numérotation** des plongées sont calculées par des vues SQL, les **tampons** par des triggers : la logique métier sensible ne dépend pas du client.

---

## 2. Arborescence

```
.
├── .github/workflows/deploy.yml   CI (lint, tests, build) + déploiement GitHub Pages
├── docs/ARCHITECTURE.md           ce document
├── public/                        favicon, icônes PWA, manifest, _redirects (Netlify)
├── supabase/
│   ├── migrations/
│   │   ├── 20261202000000_init.sql      tables, RLS, triggers de tampons, vues, buckets
│   │   ├── 20261202100000_features.sql  pays/faune, profils, validation, rappels, suppression de compte
│   │   ├── 20261203100000_logbook_plus.sql  historique, note, urgence, matériel, formation, favoris, binômes
│   │   └── 20261206100000_admin_stats.sql   statistiques du site (administrateur)
│   ├── functions/expiry-reminders/      Edge Function des rappels e-mail (+ tests)
│   ├── templates/                       e-mails d'authentification en français
│   ├── tests/                           tests SQL (PostgreSQL local + bouchons Supabase)
│   └── cron.example.sql                 planification quotidienne des rappels
├── src/
│   ├── main.tsx                   point d'entrée (providers, cache persistant, routeur)
│   ├── routes.tsx                 routes + gardes d'authentification (+ /validate/:token public)
│   ├── pageLoaders.ts             pages chargées à la demande + préchargement (hors ligne)
│   ├── index.css                  thème Tailwind (couleurs océan, papier du passeport, animations, mode sombre)
│   ├── lib/                       logique sans React
│   │   ├── supabase.ts            client Supabase, noms des buckets, appUrl()
│   │   ├── database.types.ts      types de la base (régénérables via la CLI Supabase)
│   │   ├── types.ts               types métier (Dive, PassportStamp, DiveDocument…)
│   │   ├── technical-fields.ts    ★ registre des paramètres techniques (choix, tags, nombres)
│   │   ├── diveService.ts         enregistrement d'une plongée (partagé en ligne / hors ligne)
│   │   ├── offline/               file d'attente IndexedDB, synchro, persistance du cache
│   │   ├── importers/             ★ bonus : lecture .fit (Garmin) et UDDF, profil
│   │   ├── badges.ts · visas.ts   badges et visas calculés depuis le carnet
│   │   ├── species.ts             catalogue d'espèces, aquarium
│   │   ├── countries.ts           pays, drapeaux, géocodage inverse
│   │   ├── consumption.ts         consommation d'air (L/min)
│   │   ├── pdf.ts · ics.ts        export PDF du carnet, rappels calendrier
│   │   ├── documents.ts           catégories de documents, calcul d'expiration
│   │   ├── stamps.ts              encres des tampons
│   │   ├── storage.ts             chemins, envoi, suppression, URL signées
│   │   ├── images.ts              compression des photos côté navigateur
│   │   ├── format.ts              durées (« 24h 30min »), profondeurs, dates FR
│   │   ├── export.ts              export CSV du carnet
│   │   ├── csvImport.ts           import CSV (colonnes reconnues, dates/durées/pieds, doublons)
│   │   ├── safety.ts              intervalle de surface, successives, « pas d'avion », numéros d'urgence
│   │   ├── nitrox.ts              MOD, PpO2, meilleur mélange, profondeur équivalente air
│   │   ├── prerogatives.ts        prérogatives par niveau, alerte de profondeur, objectifs types
│   │   ├── gear.ts                types de matériel, périodicités, échéances de révision
│   │   ├── theme.ts               thème clair / sombre / auto (classe `dark` sur <html>)
│   │   ├── errors.ts              messages d'erreur en français
│   │   ├── queryClient.ts         cache TanStack Query + clés
│   │   └── *.test.ts              tests unitaires (Vitest)
│   ├── hooks/                     accès aux données (une famille de hooks par domaine)
│   │   ├── useAuth.tsx            session, déconnexion, récupération de mot de passe
│   │   ├── useDives.ts            carnet, fiche, photos, création/modification/suppression
│   │   ├── useStats.ts            statistiques du tableau de bord
│   │   ├── usePassport.ts         passeport + tampons
│   │   ├── useDocuments.ts        coffre-fort de documents
│   │   ├── useProfile.ts          profil du plongeur, historique « avant ce carnet »
│   │   ├── useGear · useTraining  matériel, objectifs de formation
│   │   ├── useEmergency.ts        fiche d'urgence (gardée en cache sans limite, pour le hors-ligne)
│   │   ├── useFavorites.ts        sites favoris + notes
│   │   ├── useBuddies.ts          binômes liés, plongées partagées
│   │   ├── useTheme.ts            choix du thème, synchronisé avec le compte
│   │   ├── useAdmin.ts            rôle administrateur, statistiques du site
│   │   ├── useSignedUrls.ts       URL temporaires des fichiers privés
│   │   ├── useRealtimeSync.ts     synchronisation multi-appareils
│   │   ├── useOutbox.ts           plongées en attente + envoi automatique
│   │   └── useOnline.ts           état du réseau
│   ├── components/
│   │   ├── ui/                    briques génériques (Button, Field, Modal, Toast, ChipSelect…)
│   │   ├── layout/                AppLayout, barre du bas (mobile), barre latérale (ordinateur)
│   │   ├── PassportStamp.tsx      ★ tampon SVG (3 formes, encre, texture)
│   │   ├── StampRevealModal.tsx   animation « coup de tampon » après l'enregistrement
│   │   ├── PhotoGallery.tsx       grille + visionneuse plein écran
│   │   ├── PhotoPicker.tsx        sélection de photos avec aperçus
│   │   ├── DocumentCard.tsx       carte façon « wallet »
│   │   ├── charts/                graphiques SVG (colonnes, courbe, profil de plongée)
│   │   ├── VisaStamp · BadgeSeal  visas et badges du passeport
│   │   ├── SiteMap.tsx            carte Leaflet / OpenStreetMap
│   │   ├── SignaturePad.tsx       signature au doigt (tracé SVG)
│   │   ├── ValidationSection.tsx  QR code de validation + signature reçue
│   │   ├── ImportSheet.tsx        import depuis un ordinateur (bonus)
│   │   ├── NoFlyCard · DiveInsights · NitroxHint   sécurité : avion, intervalle, gaz, prérogatives
│   │   ├── ShareDiveSection.tsx   envoi d'une plongée à un binôme
│   │   ├── StarRating.tsx         note de 1 à 5
│   │   ├── SpeciesPicker · CountrySelect · OfflineBanner · ErrorBoundary
│   │   └── StatCard.tsx, DiveListItem.tsx, Brand.tsx, SignedImage.tsx
│   └── pages/
│       ├── auth/                  connexion, inscription, mot de passe oublié / nouveau
│       ├── DashboardPage.tsx      tableau de bord (heures, record, nb de plongées)
│       ├── LogbookPage.tsx        carnet groupé par mois + recherche
│       ├── DiveDetailPage.tsx     fiche de plongée
│       ├── DiveFormPage.tsx       création / modification
│       ├── PassportPage.tsx       passeport : tampons, visas, badges
│       ├── MapPage.tsx · AquariumPage.tsx · StatsPage.tsx
│       ├── ValidatePage.tsx       page publique de signature du moniteur
│       ├── DocumentsPage.tsx      coffre-fort
│       ├── MorePage.tsx           menu « Plus » (mobile)
│       ├── ImportPage.tsx         historique : avant ce carnet, import CSV, saisie rapide
│       ├── EmergencyPage.tsx      fiche d'urgence hors ligne
│       ├── GearPage.tsx · TrainingPage.tsx · BuddiesPage.tsx
│       ├── ChecklistPage.tsx · NitroxPage.tsx · SitesPage.tsx
│       ├── AdminPage.tsx          statistiques du site (administrateur uniquement)
│       └── ProfilePage.tsx        profil, apparence, export, mot de passe, déconnexion
├── .env.example                   variables à renseigner (jamais de secret versionné)
├── vercel.json                    réécritures SPA pour Vercel
└── vite.config.ts                 base configurable (GitHub Pages), découpage des bundles
```

---

## 3. Schéma de base de données

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "1 profil"
  AUTH_USERS ||--|| PASSPORTS : "1 passeport"
  AUTH_USERS ||--o{ DIVES : "plongées"
  AUTH_USERS ||--o{ DOCUMENTS : "documents"
  DIVES ||--o{ DIVE_PHOTOS : "photos"
  DIVES ||--|| PASSPORT_STAMPS : "1 tampon"
  DIVES ||--o| DIVE_PROFILES : "profil (bonus)"
  DIVES ||--o{ DIVE_VALIDATIONS : "validations"
  DOCUMENTS ||--o{ DOCUMENT_REMINDERS : "rappels envoyés"
  AUTH_USERS ||--o| EMERGENCY_CARDS : "fiche d'urgence"
  AUTH_USERS ||--o{ GEAR : "matériel"
  GEAR ||--o{ GEAR_REMINDERS : "rappels envoyés"
  AUTH_USERS ||--o{ TRAINING_SKILLS : "objectifs"
  AUTH_USERS ||--o{ FAVORITE_SITES : "favoris"
  AUTH_USERS ||--o{ BUDDY_LINKS : "binômes"
  DIVES ||--o{ DIVE_SHARES : "partages"

  PROFILES {
    uuid id PK "= auth.users.id"
    text display_name
    text certification_level
    text club
    int prior_dives "historique avant le carnet"
    int prior_minutes
    jsonb packing_list "check-list du sac"
    text buddy_code "code binôme"
  }
  GEAR {
    uuid id PK
    text kind "regulator, bcd, tank…"
    text name
    jsonb maintenance "[{label, last_done, interval_months}]"
  }
  TRAINING_SKILLS {
    uuid id PK
    text level
    text label
    timestamptz validated_at "signé via QR"
    text signature_svg
  }
  DIVE_SHARES {
    uuid id PK
    uuid from_user FK
    uuid to_user FK
    jsonb snapshot "copie figée de la plongée"
    text status "pending, accepted, declined"
  }
  DIVES {
    uuid id PK
    uuid user_id FK
    timestamp started_at "heure locale du site"
    int duration_min "1 à 1440"
    numeric max_depth_m "0 à 350"
    text site_name
    text location
    float latitude
    float longitude
    text map_url
    text buddy
    text dive_center
    text notes
    jsonb technical "paramètres extensibles"
    text country_code "ISO : visas"
    text_array species "faune : aquarium"
    smallint rating "1 à 5"
  }
  DIVE_PROFILES {
    uuid dive_id PK
    jsonb samples "[[s, m, °C], …] ≤ 2000"
    text source "ex. Garmin Descent Mk3i"
  }
  DIVE_VALIDATIONS {
    uuid id PK
    uuid dive_id FK
    uuid token "secret du QR code"
    timestamptz expires_at
    timestamptz signed_at
    text signer_name
    text signature_svg "tracé SVG"
  }
  DOCUMENT_REMINDERS {
    uuid document_id PK
    text kind PK "d30, d7, d0"
    date expires_on PK
  }
  DIVE_PHOTOS {
    uuid id PK
    uuid dive_id FK
    uuid user_id FK
    text storage_path "user/dive/uuid.jpg"
    int position
  }
  DOCUMENTS {
    uuid id PK
    uuid user_id FK
    text title
    text category "certification, specialty, card, license, medical, insurance, other"
    text issuer
    text reference
    date issued_on
    date expires_on
    text storage_path "user/uuid.ext"
  }
  PASSPORTS {
    uuid user_id PK
    text passport_number "CP-XXXXXXXX"
    timestamptz issued_at
    int last_stamp_number "compteur monotone"
  }
  PASSPORT_STAMPS {
    uuid id PK
    uuid user_id FK
    uuid dive_id FK "unique"
    int stamp_number "unique par utilisateur"
    timestamptz stamped_at
    text site_name "copie imprimée"
    text shape "round, rect, hex"
    text ink "selon la profondeur"
    smallint rotation_deg
  }
```

**Vues de lecture** (`security_invoker = on` → la RLS des tables s'applique) :

| Vue          | Rôle |
|--------------|------|
| `dive_log`   | toutes les colonnes de `dives` + `dive_number` (rang chronologique **+ `prior_dives`**), `photo_count`, `cover_path` |
| `dive_stats` | `total_dives` et `total_minutes` (historique inclus), `logged_dives`, `prior_dives`, `prior_minutes`, `max_depth_m`, `last_dive_at` + la plongée record (`record_dive_id`, `record_site_name`, `record_started_at`) |

### Choix de conception

- **`started_at` est un `timestamp` sans fuseau** : c'est l'heure murale du site. Une plongée à 9 h en Égypte reste « 9 h » quand on consulte le carnet depuis Paris.
- **`technical jsonb`** : les paramètres techniques (bouteille, stab, combinaison, lestage, gaz, pressions, température, visibilité) sont stockés en clé → valeur. Le frontend les décrit dans `src/lib/technical-fields.ts`. Ajouter un champ ne demande **aucune migration**. Les clés inconnues du registre sont conservées et affichées telles quelles, rien n'est perdu. Une contrainte SQL illustre comment valider une clé (`weight_kg` numérique entre 0 et 40 kg).
- **Le numéro de plongée** (`dive_number`) est calculé, jamais stocké : il reste juste si l'on saisit une ancienne plongée après coup.
- **Le numéro de tampon** (`stamp_number`) est l'ordre d'obtention : il est stocké et **jamais réattribué**.

---

## 4. Sécurité

### Row Level Security

| Table | Lecture | Création | Modification | Suppression |
|-------|---------|----------|--------------|-------------|
| `profiles` | soi | trigger d'inscription | soi | — |
| `dives` | soi | soi | soi | soi |
| `dive_photos` | soi | soi, sur **sa** plongée, chemin dans **son** dossier | idem | soi |
| `documents` | soi | soi, chemin dans **son** dossier | idem | soi |
| `passports` | soi | trigger uniquement | trigger uniquement | — |
| `passport_stamps` | soi | trigger uniquement | trigger uniquement | cascade |
| `dive_profiles` | soi | soi, sur **sa** plongée | soi | soi |
| `dive_validations` | soi | soi, demande **vierge** sur sa plongée | RPC `sign_validation` uniquement | soi |
| `document_reminders` | service (Edge Function) | service | — | cascade |

**Fonctions RPC**

| Fonction | Appelable par | Rôle |
|----------|---------------|------|
| `get_validation_request(token)` | anon, authenticated | résumé de la plongée liée au jeton (rien d'autre) |
| `sign_validation(token, …)` | anon, authenticated | signe une fois, avant expiration ; tracé SVG contrôlé par expression régulière |
| `due_document_reminders()` | service_role | rappels J-30 / J-7 / J0 à envoyer aujourd'hui |
| `delete_my_account()` | authenticated | supprime l'utilisateur courant (cascade sur toutes ses données) |

« soi » = `user_id = auth.uid()`. Le rôle `anon` n'a aucun accès. Les tampons ne peuvent **pas être forgés** depuis le client : aucune politique d'écriture et privilèges `INSERT/UPDATE/DELETE` révoqués ; seuls les triggers `security definer` écrivent.

### Storage

| Bucket | Public | Taille max | Types | Arborescence |
|--------|--------|-----------|-------|--------------|
| `dive-photos` | non | 15 Mo | `image/*` | `{user_id}/{dive_id}/{uuid}.jpg` |
| `documents` | non | 20 Mo | `image/*`, `application/pdf` | `{user_id}/{uuid}.{ext}` |

Les politiques sur `storage.objects` imposent que le **premier dossier du chemin soit l'identifiant de l'utilisateur connecté**. Les fichiers sont affichés via des **URL signées valables 1 h**.

Ces règles ont été vérifiées sur un PostgreSQL local : un second utilisateur ne voit, ne modifie et ne supprime rien des données du premier, ne peut ni écrire dans son dossier Storage ni lier une photo à sa plongée, et personne ne peut créer de tampon à la main.

---

## 5. Flux de tamponnage automatique

```mermaid
sequenceDiagram
  autonumber
  actor P as Plongeur
  participant F as Formulaire (React)
  participant DB as PostgreSQL
  participant T as Trigger apply_passport_stamp
  participant S as Storage

  P->>F: Remplit la plongée + photos, « Enregistrer »
  F->>DB: INSERT dives (id généré côté client)
  DB->>T: AFTER INSERT
  T->>DB: UPSERT passports : last_stamp_number + 1 (verrou de ligne)
  T->>DB: INSERT passport_stamps (n°, copie des infos, forme, encre, inclinaison)
  DB-->>F: OK
  loop chaque photo
    F->>F: compression (2048 px, JPEG)
    F->>S: upload {user}/{dive}/{uuid}.jpg
  end
  F->>DB: INSERT dive_photos
  F->>DB: SELECT passport_stamps WHERE dive_id = …
  F-->>P: Animation « Nouveau tampon ! » (StampRevealModal)
  F->>F: invalidation du cache : carnet, stats, tampons
```

Règles :

1. **Une plongée = un tampon**, apposé dans la même transaction que l'insertion de la plongée.
2. **Numérotation atomique** : le compteur `passports.last_stamp_number` est incrémenté par un `INSERT … ON CONFLICT DO UPDATE … RETURNING`. Deux enregistrements simultanés (téléphone + ordinateur) obtiennent deux numéros distincts.
3. **Apparence figée** : forme (`round` / `rect` / `hex`) et inclinaison (−9° à +9°) sont dérivées d'un hash de l'identifiant de la plongée. Elles ne changent jamais.
4. **Encre selon la profondeur** : lagon ≤ 6 m, turquoise ≤ 12 m, bleu ≤ 20 m, indigo ≤ 40 m, carmin au-delà.
5. **Correction** : si la date, le site, le lieu, la profondeur ou la durée sont modifiés, le trigger `sync_passport_stamp` met le tampon à jour (numéro et date d'apposition inchangés).
6. **Suppression** : le tampon disparaît avec la plongée (cascade). Son numéro n'est pas réattribué.

Dans l'interface, le passeport se parcourt par **ordre d'obtention** ou par **date de plongée** (une page par année). Chaque tampon ouvre la fiche de la plongée, et chaque fiche renvoie vers son tampon (`/passport#stamp-<id>`).

---

## 6. Données côté client

- **TanStack Query** met en cache chaque ressource (`dives`, `stats`, `stamps`, `documents`, `profile`). Toute mutation invalide les clés concernées, donc tableau de bord, carnet et passeport se mettent à jour immédiatement.
- **Realtime** : `useRealtimeSync` écoute les changements sur `dives`, `documents` et `dive_shares` (plongées reçues d'un binôme) et rafraîchit le cache, avec un délai anti-rafale par ressource. Une plongée saisie sur le téléphone apparaît sur l'ordinateur sans recharger la page.
- **Photos** compressées dans le navigateur avant l'envoi (≈ 5 Mo → ≈ 400 Ko), puis envoyées une à une avec une progression.
- **Pages chargées à la demande** (`React.lazy`) et bibliothèques dans des fichiers séparés, pour un premier affichage rapide sur mobile.
- **Mode sombre** : `theme.ts` pose la classe `dark` sur `<html>` avant le premier rendu (pas de flash). `index.css` redéfinit les variables de couleur sous `html.dark` ; les composants n'ont pas de variantes `dark:` à maintenir. Le choix est gardé sur l'appareil et dans `user_metadata.theme`.

---

## 7. Mode hors ligne

```mermaid
flowchart TB
  subgraph Appareil
    SW["Service worker (Workbox)<br/>app précachée + photos/tuiles vues"]
    IDB1[("IndexedDB<br/>cache des requêtes")]
    IDB2[("IndexedDB<br/>file d'attente")]
    App["Application"]
  end
  App -- lecture --> IDB1
  App -- "plongée créée sans réseau" --> IDB2
  IDB2 -- "retour du réseau<br/>(événement online, toutes les 60 s)" --> Sync["syncOutbox()"]
  Sync --> DB[("Supabase")]
  DB -- "trigger : tampon apposé" --> Sync
```

- **Application** : `vite-plugin-pwa` précache le HTML, le JS, le CSS, les polices et les icônes. Les modules lourds et facultatifs (import `.fit`, PDF) sont chargés en ligne, à la demande.
- **Données** : le cache TanStack Query est persisté dans IndexedDB (7 jours). Le carnet, le passeport, les documents et les URL signées restent lisibles hors ligne. Le service worker sert les photos déjà vues en ignorant le jeton de l'URL signée.
- **Création hors ligne** : la plongée, ses photos et son profil sont placés dans une file IndexedDB. L'identifiant est généré côté client, donc un renvoi après coupure est sans effet (erreur 23505 ignorée), et les photos repartent une par une.
- **Déconnexion** : le cache persistant et les caches du service worker sont effacés.

## 8. Validation par un moniteur

```mermaid
sequenceDiagram
  autonumber
  actor P as Plongeur
  actor M as Moniteur (sans compte)
  participant DB as PostgreSQL
  P->>DB: INSERT dive_validations (demande vierge, jeton aléatoire)
  P-->>M: QR code /validate/<jeton>
  M->>DB: rpc get_validation_request(jeton)
  DB-->>M: résumé de la plongée
  M->>DB: rpc sign_validation(jeton, nom, qualification, tracé)
  DB->>DB: signe si non signée et non expirée (une seule fois)
  DB-->>P: Realtime → signature affichée en direct
```

Les **objectifs de formation** utilisent le même jeton : `dive_validations` porte soit `dive_id`, soit `skill_id`. `get_validation_request` renvoie `kind = 'dive' | 'skill'` et `sign_validation` recopie la signature sur l'objectif (`training_skills.validated_at`, `validator_name`…).

## 9. Rappels d'expiration

Le cron quotidien (`pg_cron` + `pg_net`, ou l'intégration Cron) appelle l'Edge Function `expiry-reminders`, protégée par l'en-tête `x-cron-secret`. Elle lit `due_document_reminders()` et `due_gear_reminders()` (révisions du matériel, réservée au `service_role`), envoie **un seul e-mail par personne** via Resend, puis journalise chaque rappel dans `document_reminders` / `gear_reminders`, qui servent d'anti-doublon. Renouveler un document ou marquer une révision « faite » réarme ses rappels. Sans clé Resend, la fonction tourne en simulation.

## 10. Import depuis un ordinateur (bonus)

`src/lib/importers` convertit un fichier en `ImportedDive`. Ce type sert seulement à pré-remplir le formulaire : rien n'est enregistré sans validation de l'utilisateur.
- `.fit` : lu par le Garmin FIT SDK. L'heure locale vient de `activity.localTimestamp`, et le GPS de `session.startPosition*`, converti depuis les semicercles.
- `.zip` : décompressé avec `fflate`.
- UDDF : analysé avec `DOMParser`.

Le profil est réduit à 600 points au plus, en gardant la profondeur max exacte, puis stocké dans `dive_profiles` et dessiné par `ProfileChart`. Les tests fabriquent un vrai `.fit` avec l'encodeur Garmin pour vérifier la lecture.

## 11. Binômes et plongées partagées

```mermaid
sequenceDiagram
  autonumber
  actor A as Alice
  actor B as Bruno
  participant DB as PostgreSQL
  B-->>A: code binôme (hors appli)
  A->>DB: rpc add_buddy(code) → buddy_links (paire triée)
  A->>DB: rpc share_dive(plongée, Bruno) → dive_shares (copie figée)
  DB-->>B: Realtime → « Alice a partagé une plongée »
  B->>DB: rpc respond_dive_share(accepter)
  DB->>DB: INSERT dives pour Bruno → trigger : tampon
```

- `my_buddies()` ne renvoie que le nom, le niveau et le club ; `profiles` reste invisible d'un compte à l'autre.
- `share_dive` vérifie le lien et la propriété de la plongée, puis copie le lieu, la date, la profondeur, la durée, les conditions et la faune. Les photos, notes, documents et le matériel ne sont jamais copiés.
- Le destinataire lit ses propositions (`to_user = auth.uid()`) et ne peut que les accepter ou les refuser : la plongée créée lui appartient, sans lien vers le carnet de l'expéditeur.

## 12. Règles de sécurité (indicatives)

Calculs côté client, sans réseau, testés dans `safety.test.ts`, `nitrox.test.ts` et `prerogatives.test.ts` :
- **Intervalle** : ≤ 15 min, plongée consécutive ; ≤ 12 h, successive (repère des tables MN90).
- **Avion** (recommandations DAN) : 12 h après une plongée unique sans palier obligatoire, 18 h après plusieurs plongées ou plusieurs jours, 24 h après des paliers obligatoires.
- **Nitrox** : PpO2 = FO2 × (1 + P/10), MOD à 1,4 et 1,6 bar.
- **Prérogatives** : profondeurs encadré / autonome par niveau (Code du sport, standards PADI / CMAS). L'alerte n'apparaît que si le rôle indiqué est « Autonome » ou « Guide de palanquée » et dépasse la limite.

L'interface rappelle que ces repères ne remplacent ni l'ordinateur ni la formation.

## 13. Statistiques du site (administrateur)

- `app_admins (user_id)` : RLS activée, **aucune politique ni aucun droit** pour `anon` et `authenticated`. La liste ne se modifie que depuis le tableau de bord Supabase.
- `is_app_admin()` indique au client s'il doit afficher le lien du menu. Ce n'est qu'un affichage : la vraie barrière est côté base.
- `admin_stats()` (`SECURITY DEFINER`) lève l'erreur `42501` pour tout compte absent de `app_admins`. Elle renvoie un JSON d'agrégats uniquement : comptes, activité, plongées par mois, niveaux, pays, compteurs par fonction, taille de la base (`pg_database_size`) et des fichiers (somme de `storage.objects.metadata.size` par bucket). Aucun e-mail ni aucun nom n'en sort ; le test `40_admin_stats.sql` le vérifie.
