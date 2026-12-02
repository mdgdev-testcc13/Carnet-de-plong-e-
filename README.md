# 🤿 Carnet de plongée

Application web **mobile-first** pour tenir son carnet de plongée sous-marine :

- **Tableau de bord** : temps total sous l'eau (`24h 30min`), record de profondeur, nombre de plongées, alertes d'expiration des documents.
- **Carnet** : création, consultation, modification et suppression de plongées. Date et heure, durée, profondeur, lieu avec GPS et carte, **photos**, binôme, club, notes et **paramètres techniques extensibles** (bouteille, stab, combinaison, lestage en kg décimaux, gaz, pressions, température, visibilité).
- **Passeport virtuel** : chaque plongée enregistrée appose **automatiquement un tampon** numéroté et daté. La couleur d'encre dépend de la profondeur. On parcourt les tampons par ordre d'obtention ou par date de plongée, et chacun ouvre la fiche de sa plongée.
- **Coffre-fort de documents** : brevets, cartes de niveau, licence, certificat médical, assurance… Image ou PDF, dates d'obtention et d'expiration, aperçu, téléchargement.
- **Comptes Supabase** : e-mail et mot de passe (Google en option). Chaque utilisateur ne voit que ses propres données (RLS).
- Installable sur l'écran d'accueil (PWA), synchronisation en temps réel entre appareils, export CSV.

![Aperçu mobile : tableau de bord, fiche de plongée, passeport, documents, nouveau tampon](docs/apercu-mobile.jpg)

<details>
<summary>Aperçu sur ordinateur</summary>

![Tableau de bord sur ordinateur](docs/apercu-ordinateur.jpg)

</details>

*Captures réalisées avec des données de démonstration.*

**Stack** : Vite · React 19 · TypeScript · Tailwind CSS 4 · TanStack Query · React Router · Supabase (Auth, PostgreSQL, Storage, Realtime).

L'architecture détaillée (schéma SQL, RLS, Storage, flux de tamponnage) est dans [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## 1. Créer le projet Supabase (10 min)

1. Créez un projet sur [supabase.com](https://supabase.com) (offre gratuite suffisante).
2. **Base de données** : ouvrez *SQL Editor › New query*, collez tout le contenu de
   [`supabase/migrations/20261202000000_init.sql`](supabase/migrations/20261202000000_init.sql) puis cliquez **Run**.
   Le script crée les tables, la RLS, les triggers de tampons, les vues de statistiques et les **buckets Storage privés** (`dive-photos`, `documents`). Il peut être relancé sans risque.
3. **Authentification** : *Authentication › URL Configuration*
   - **Site URL** : l'adresse de production, par exemple `https://<utilisateur>.github.io/<depot>/`.
   - **Redirect URLs** : ajoutez `http://localhost:5173/**` et `https://<utilisateur>.github.io/<depot>/**` (ou votre domaine Vercel/Netlify).
   - Conseillé : dans *Authentication › Providers › Email*, fixez la longueur minimale du mot de passe à 8.
4. **Clés** : *Project Settings › API Keys*. Notez l'**URL du projet** et la **Publishable key** (`sb_publishable_…`). Sur un ancien projet, utilisez la clé **anon public**.
   > ⚠️ N'utilisez **jamais** la clé `service_role` / `secret` dans ce projet : elle contourne la RLS.

*Avec la CLI Supabase, l'étape 2 peut se faire avec `supabase link --project-ref <ref>` puis `supabase db push`.*

### (Optionnel) Connexion avec Google

*Authentication › Providers › Google* : renseignez l'ID client et le secret OAuth Google, puis mettez `VITE_AUTH_GOOGLE=true`.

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

Pour tester sur votre téléphone sur le même Wi-Fi : `npm run dev -- --host`, puis ouvrez l'adresse « Network » affichée. La géolocalisation demande HTTPS, sauf sur `localhost`.

| Commande | Rôle |
|----------|------|
| `npm run dev` | serveur de développement |
| `npm run build` | vérification TypeScript + build de production dans `dist/` |
| `npm run preview` | sert le build localement |
| `npm run lint` | ESLint |
| `npm test` | tests unitaires (Vitest) |

---

## 3. Déployer

Aucune clé n'est versionnée : `.env*` est ignoré par git, et les valeurs sont fournies au service d'hébergement.

### Option A : GitHub Pages (workflow inclus)

1. *Settings › Pages › Build and deployment › Source* : choisissez **GitHub Actions**.
2. *Settings › Secrets and variables › Actions › New repository secret* : créez
   `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Poussez sur `main` (ou lancez le workflow à la main dans l'onglet *Actions*).
   L'application est publiée sur `https://<utilisateur>.github.io/<depot>/`.

Tant que les secrets sont absents, le workflow vérifie le code (lint, tests, build) sans déployer.
Variables facultatives (onglet *Variables*) : `VITE_AUTH_GOOGLE=true`, et `VITE_BASE_PATH=/` si vous utilisez un domaine personnalisé.

### Option B : Vercel

*Add New › Project* → importez le dépôt (framework détecté : Vite) → ajoutez les variables `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` → *Deploy*. `vercel.json` gère déjà les URL de l'application.

### Option C : Netlify

Importez le dépôt avec la commande de build `npm run build` et le dossier `dist`, puis ajoutez les deux variables. Le fichier `public/_redirects` gère les URL de l'application.

> Après le déploiement, pensez à ajouter l'URL de production dans les **Redirect URLs** Supabase (étape 1.3).

---

## 4. Faire évoluer l'application

### Ajouter un paramètre technique (sans migration SQL)

Ajoutez une entrée dans [`src/lib/technical-fields.ts`](src/lib/technical-fields.ts) :

```ts
{
  key: 'computer',
  label: 'Ordinateur',
  group: 'equipment',
  icon: Watch,               // icône lucide-react
  kind: 'choice',
  options: ['Suunto', 'Shearwater', 'Mares', 'Garmin'],
},
// ou un champ numérique :
{ key: 'tank_volume_l', label: 'Volume bouteille', group: 'equipment', icon: Cylinder,
  kind: 'number', unit: 'L', min: 1, max: 30, step: 1 },
```

Le formulaire, la fiche de plongée et l'export CSV s'adaptent automatiquement : la valeur est enregistrée dans la colonne JSONB `dives.technical`.

### Modifier le schéma

Ajoutez un nouveau fichier dans `supabase/migrations/` (sans modifier l'existant), exécutez-le, puis régénérez les types :

```bash
npx supabase gen types typescript --project-id <ref> --schema public > src/lib/database.types.ts
```

Si vous ajoutez une colonne à `dives`, recréez la vue `dive_log` (voir la fin de la section 6 du script initial) pour qu'elle l'expose.

---

## 5. Sécurité en bref

- RLS activée sur toutes les tables, avec `user_id = auth.uid()` partout.
- Le passeport et les tampons sont en **lecture seule** pour le client : seuls les triggers SQL écrivent.
- Les buckets Storage sont **privés**, chaque utilisateur est cloisonné dans son dossier `{user_id}/…`, et les fichiers sont servis par des URL signées d'une heure.
- La clé publique Supabase est faite pour être exposée dans le navigateur. Seule la clé `service_role` est secrète, et elle n'est jamais utilisée ici.

Les politiques ont été testées sur PostgreSQL : isolation entre deux comptes, tampons impossibles à forger, numéros jamais réattribués.
