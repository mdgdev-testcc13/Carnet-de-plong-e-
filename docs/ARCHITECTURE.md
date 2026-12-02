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
│   │   └── 20261202100000_features.sql  pays/faune, profils, validation, rappels, suppression de compte
│   ├── functions/expiry-reminders/      Edge Function des rappels e-mail (+ tests)
│   ├── templates/                       e-mails d'authentification en français
│   ├── tests/                           tests SQL (PostgreSQL local + bouchons Supabase)
│   └── cron.example.sql                 planification quotidienne des rappels
├── src/
│   ├── main.tsx                   point d'entrée (providers, cache persistant, routeur)
│   ├── routes.tsx                 routes + gardes d'authentification (+ /validate/:token public)
│   ├── pageLoaders.ts             pages chargées à la demande + préchargement (hors ligne)
│   ├── index.css                  thème Tailwind (couleurs océan, papier du passeport, animations)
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
│   │   ├── errors.ts              messages d'erreur en français
│   │   ├── queryClient.ts         cache TanStack Query + clés
│   │   └── *.test.ts              tests unitaires (Vitest)
│   ├── hooks/                     accès aux données (une famille de hooks par domaine)
│   │   ├── useAuth.tsx            session, déconnexion, récupération de mot de passe
│   │   ├── useDives.ts            carnet, fiche, photos, création/modification/suppression
│   │   ├── useStats.ts            statistiques du tableau de bord
│   │   ├── usePassport.ts         passeport + tampons
│   │   ├── useDocuments.ts        coffre-fort de documents
│   │   ├── useProfile.ts          profil du plongeur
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
│       └── ProfilePage.tsx        profil, export, mot de passe, déconnexion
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

  PROFILES {
    uuid id PK "= auth.users.id"
    text display_name
    text certification_level
    text club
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
| `dive_log`   | toutes les colonnes de `dives` + `dive_number` (rang chronologique), `photo_count`, `cover_path` |
| `dive_stats` | `total_dives`, `total_minutes`, `max_depth_m`, `last_dive_at` + la plongée record (`record_dive_id`, `record_site_name`, `record_started_at`) |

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
- **Realtime** : `useRealtimeSync` écoute les changements sur `dives` et `documents` et rafraîchit le cache. Une plongée saisie sur le téléphone apparaît sur l'ordinateur sans recharger la page.
- **Photos** compressées dans le navigateur avant l'envoi (≈ 5 Mo → ≈ 400 Ko), puis envoyées une à une avec une progression.
- **Pages chargées à la demande** (`React.lazy`) et bibliothèques dans des fichiers séparés, pour un premier affichage rapide sur mobile.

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

## 9. Rappels d'expiration

Le cron quotidien (`pg_cron` + `pg_net`, ou l'intégration Cron) appelle l'Edge Function `expiry-reminders`, protégée par l'en-tête `x-cron-secret`. Elle lit `due_document_reminders()`, envoie **un e-mail par personne** via Resend, puis journalise chaque rappel dans `document_reminders`, qui sert d'anti-doublon. Renouveler un document (nouvelle date) réarme ses rappels. Sans clé Resend, la fonction tourne en simulation.

## 10. Import depuis un ordinateur (bonus)

`src/lib/importers` convertit un fichier en `ImportedDive`. Ce type sert seulement à pré-remplir le formulaire : rien n'est enregistré sans validation de l'utilisateur.
- `.fit` : lu par le Garmin FIT SDK. L'heure locale vient de `activity.localTimestamp`, et le GPS de `session.startPosition*`, converti depuis les semicercles.
- `.zip` : décompressé avec `fflate`.
- UDDF : analysé avec `DOMParser`.

Le profil est réduit à 600 points au plus, en gardant la profondeur max exacte, puis stocké dans `dive_profiles` et dessiné par `ProfileChart`. Les tests fabriquent un vrai `.fit` avec l'encodeur Garmin pour vérifier la lecture.
