-- =============================================================================
--  Carnet de plongée — schéma Supabase initial
-- -----------------------------------------------------------------------------
--  À exécuter une fois dans Supabase › SQL Editor (ou via `supabase db push`).
--  Le script est ré-exécutable : il ne casse rien s'il est relancé.
--
--  Contenu :
--    1. Profils utilisateurs (créés automatiquement à l'inscription)
--    2. Plongées (+ paramètres techniques extensibles en JSONB)
--    3. Photos de plongée
--    4. Coffre-fort de documents officiels
--    5. Passeport + tampons automatiques (triggers)
--    6. Vues de lecture : carnet numéroté et statistiques
--    7. Row Level Security (chaque utilisateur ne voit que ses données)
--    8. Buckets Storage privés + politiques
--    9. Realtime
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 0. Utilitaires
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;


-- -----------------------------------------------------------------------------
-- 1. Profils
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  display_name        text check (char_length(display_name) <= 80),
  certification_level text check (char_length(certification_level) <= 80),
  club                text check (char_length(club) <= 120),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

comment on table public.profiles is 'Profil public du plongeur (1 ligne par utilisateur auth).';

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();


-- -----------------------------------------------------------------------------
-- 2. Plongées
-- -----------------------------------------------------------------------------
create table if not exists public.dives (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,

  -- Heure LOCALE du site de plongée, volontairement sans fuseau :
  -- une plongée faite à 9h00 en mer Rouge reste « 9h00 » partout.
  started_at    timestamp not null,
  duration_min  integer not null check (duration_min between 1 and 1440),
  max_depth_m   numeric(5, 1) not null check (max_depth_m between 0 and 350),

  site_name     text not null check (char_length(btrim(site_name)) between 1 and 120),
  location      text check (char_length(location) <= 160),
  latitude      double precision check (latitude between -90 and 90),
  longitude     double precision check (longitude between -180 and 180),
  map_url       text check (char_length(map_url) <= 500 and map_url ~* '^https?://'),

  buddy         text check (char_length(buddy) <= 120),
  dive_center   text check (char_length(dive_center) <= 120),
  notes         text check (char_length(notes) <= 5000),

  -- Paramètres techniques extensibles (bouteille, stab, combinaison, lestage…).
  -- Ajouter un champ = l'ajouter dans src/lib/technical-fields.ts, sans migration.
  technical     jsonb not null default '{}'::jsonb,

  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  constraint dives_gps_pair check ((latitude is null) = (longitude is null)),
  constraint dives_technical_is_object check (jsonb_typeof(technical) = 'object'),
  -- Exemple de validation d'une clé technique : le lestage doit être un nombre entre 0 et 40 kg.
  constraint dives_weight_valid check (
    case coalesce(jsonb_typeof(technical -> 'weight_kg'), 'null')
      when 'null'   then true
      when 'number' then (technical ->> 'weight_kg')::numeric between 0 and 40
      else false
    end
  )
);

comment on column public.dives.started_at is 'Date et heure de début, heure locale du site (timestamp sans fuseau).';
comment on column public.dives.technical  is 'Paramètres techniques libres (clé → valeur). Voir src/lib/technical-fields.ts.';

create index if not exists dives_user_started_idx on public.dives (user_id, started_at desc);

drop trigger if exists dives_set_updated_at on public.dives;
create trigger dives_set_updated_at
  before update on public.dives
  for each row execute function public.set_updated_at();


-- -----------------------------------------------------------------------------
-- 3. Photos de plongée (fichiers dans le bucket « dive-photos »)
-- -----------------------------------------------------------------------------
create table if not exists public.dive_photos (
  id            uuid primary key default gen_random_uuid(),
  dive_id       uuid not null references public.dives (id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  storage_path  text not null unique,  -- {user_id}/{dive_id}/{uuid}.jpg
  caption       text check (char_length(caption) <= 300),
  position      integer not null default 0,
  width         integer,
  height        integer,
  created_at    timestamptz not null default now()
);

create index if not exists dive_photos_dive_idx on public.dive_photos (dive_id, position);
create index if not exists dive_photos_user_idx on public.dive_photos (user_id);


-- -----------------------------------------------------------------------------
-- 4. Coffre-fort de documents (fichiers dans le bucket « documents »)
-- -----------------------------------------------------------------------------
create table if not exists public.documents (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title         text not null check (char_length(btrim(title)) between 1 and 120),
  category      text not null default 'other' check (
                  category in ('certification', 'specialty', 'card', 'license', 'medical', 'insurance', 'other')
                ),
  issuer        text check (char_length(issuer) <= 120),     -- FFESSM, PADI, CMAS, médecin…
  reference     text check (char_length(reference) <= 120),  -- n° de brevet, de licence, de contrat…
  issued_on     date,
  expires_on    date,
  storage_path  text unique,                                  -- {user_id}/{uuid}.{ext}
  file_name     text check (char_length(file_name) <= 255),
  mime_type     text,
  size_bytes    bigint check (size_bytes >= 0),
  notes         text check (char_length(notes) <= 2000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  constraint documents_dates_order check (expires_on is null or issued_on is null or expires_on >= issued_on),
  constraint documents_file_fields check ((storage_path is null) = (file_name is null))
);

create index if not exists documents_user_idx on public.documents (user_id, expires_on);

drop trigger if exists documents_set_updated_at on public.documents;
create trigger documents_set_updated_at
  before update on public.documents
  for each row execute function public.set_updated_at();


-- -----------------------------------------------------------------------------
-- 5. Passeport & tampons
-- -----------------------------------------------------------------------------
-- Un passeport par plongeur : numéro, date de délivrance et compteur de tampons.
create table if not exists public.passports (
  user_id            uuid primary key references auth.users (id) on delete cascade,
  passport_number    text not null unique default (
                       'CP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
                     ),
  issued_at          timestamptz not null default now(),
  -- Compteur monotone : un numéro de tampon n'est jamais réattribué,
  -- même si la plongée correspondante est supprimée.
  last_stamp_number  integer not null default 0 check (last_stamp_number >= 0)
);

-- Un tampon par plongée, apposé automatiquement par trigger.
-- Les clients ne peuvent QUE lire cette table (aucune politique d'écriture).
create table if not exists public.passport_stamps (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  dive_id          uuid not null unique references public.dives (id) on delete cascade,
  stamp_number     integer not null check (stamp_number > 0),
  stamped_at       timestamptz not null default now(),

  -- Copie des infos imprimées sur le tampon (resynchronisée si la plongée est modifiée)
  dive_started_at  timestamp not null,
  site_name        text not null,
  location         text,
  max_depth_m      numeric(5, 1) not null,
  duration_min     integer not null,

  -- Apparence du tampon, figée à la création (sauf l'encre, liée à la profondeur)
  shape            text not null check (shape in ('round', 'rect', 'hex')),
  ink              text not null check (ink in ('lagoon', 'teal', 'blue', 'indigo', 'crimson')),
  rotation_deg     smallint not null default 0 check (rotation_deg between -15 and 15),

  unique (user_id, stamp_number)
);

create index if not exists passport_stamps_user_idx on public.passport_stamps (user_id, stamp_number);

-- Couleur d'encre selon la zone de profondeur (repères des niveaux FFESSM).
create or replace function public.stamp_ink_for_depth(depth numeric)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when depth <= 6  then 'lagoon'
    when depth <= 12 then 'teal'
    when depth <= 20 then 'blue'
    when depth <= 40 then 'indigo'
    else 'crimson'
  end;
$$;

-- Trigger : à chaque nouvelle plongée → nouveau tampon numéroté.
create or replace function public.apply_passport_stamp()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_number integer;
  v_seed   integer := abs(hashtext(new.id::text));
begin
  -- Incrément atomique du compteur (le verrou de ligne sérialise les insertions concurrentes)
  insert into public.passports as p (user_id, last_stamp_number)
  values (new.user_id, 1)
  on conflict (user_id) do update
    set last_stamp_number = p.last_stamp_number + 1
  returning p.last_stamp_number into v_number;

  insert into public.passport_stamps (
    user_id, dive_id, stamp_number,
    dive_started_at, site_name, location, max_depth_m, duration_min,
    shape, ink, rotation_deg
  ) values (
    new.user_id, new.id, v_number,
    new.started_at, new.site_name, new.location, new.max_depth_m, new.duration_min,
    (array['round', 'rect', 'hex'])[1 + v_seed % 3],
    public.stamp_ink_for_depth(new.max_depth_m),
    ((v_seed / 7) % 19) - 9          -- inclinaison « à la main » entre -9° et +9°
  );

  return new;
end;
$$;

-- Trigger : si la plongée est corrigée, le tampon affiche les infos à jour.
create or replace function public.sync_passport_stamp()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.passport_stamps
     set dive_started_at = new.started_at,
         site_name       = new.site_name,
         location        = new.location,
         max_depth_m     = new.max_depth_m,
         duration_min    = new.duration_min,
         ink             = public.stamp_ink_for_depth(new.max_depth_m)
   where dive_id = new.id;
  return new;
end;
$$;

drop trigger if exists dives_apply_stamp on public.dives;
create trigger dives_apply_stamp
  after insert on public.dives
  for each row execute function public.apply_passport_stamp();

drop trigger if exists dives_sync_stamp on public.dives;
create trigger dives_sync_stamp
  after update of started_at, site_name, location, max_depth_m, duration_min on public.dives
  for each row execute function public.sync_passport_stamp();

-- Création automatique du profil + du passeport à l'inscription.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(left(btrim(coalesce(
      new.raw_user_meta_data ->> 'display_name',
      new.raw_user_meta_data ->> 'full_name',
      ''
    )), 80), '')
  )
  on conflict (id) do nothing;

  insert into public.passports (user_id) values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Rattrapage pour les comptes créés avant ce script.
insert into public.profiles (id) select id from auth.users on conflict (id) do nothing;
insert into public.passports (user_id) select id from auth.users on conflict (user_id) do nothing;

-- Les fonctions de trigger ne doivent pas être appelables via l'API.
revoke execute on function public.apply_passport_stamp() from public;
revoke execute on function public.sync_passport_stamp()  from public;
revoke execute on function public.handle_new_user()      from public;


-- -----------------------------------------------------------------------------
-- 6. Vues de lecture (security_invoker : la RLS des tables s'applique)
-- -----------------------------------------------------------------------------
-- Carnet numéroté : n° de plongée = rang chronologique, + nb de photos et photo de couverture.
-- ⚠️ Si vous ajoutez une colonne à public.dives, relancez ce bloc pour l'exposer ici.
drop view if exists public.dive_log;
create view public.dive_log
with (security_invoker = on)
as
select
  d.*,
  (row_number() over (partition by d.user_id order by d.started_at, d.created_at))::integer as dive_number,
  (select count(*) from public.dive_photos p where p.dive_id = d.id)::integer as photo_count,
  (select p.storage_path from public.dive_photos p
    where p.dive_id = d.id order by p.position, p.created_at limit 1) as cover_path
from public.dives d;

-- Statistiques du tableau de bord (une ligne par utilisateur ayant au moins une plongée).
drop view if exists public.dive_stats;
create view public.dive_stats
with (security_invoker = on)
as
select
  s.user_id,
  s.total_dives,
  s.total_minutes,
  s.max_depth_m,
  s.last_dive_at,
  r.id         as record_dive_id,
  r.site_name  as record_site_name,
  r.started_at as record_started_at
from (
  select
    user_id,
    count(*)::integer                       as total_dives,
    coalesce(sum(duration_min), 0)::integer as total_minutes,
    max(max_depth_m)                        as max_depth_m,
    max(started_at)                         as last_dive_at
  from public.dives
  group by user_id
) s
left join lateral (
  select d.id, d.site_name, d.started_at
  from public.dives d
  where d.user_id = s.user_id
  order by d.max_depth_m desc, d.started_at asc
  limit 1
) r on true;


-- -----------------------------------------------------------------------------
-- 7. Row Level Security
-- -----------------------------------------------------------------------------
alter table public.profiles        enable row level security;
alter table public.dives           enable row level security;
alter table public.dive_photos     enable row level security;
alter table public.documents       enable row level security;
alter table public.passports       enable row level security;
alter table public.passport_stamps enable row level security;

-- profiles : lecture / modification de son propre profil (création via trigger)
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- dives : CRUD complet sur ses propres plongées
drop policy if exists "dives_select_own" on public.dives;
create policy "dives_select_own" on public.dives
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "dives_insert_own" on public.dives;
create policy "dives_insert_own" on public.dives
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "dives_update_own" on public.dives;
create policy "dives_update_own" on public.dives
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "dives_delete_own" on public.dives;
create policy "dives_delete_own" on public.dives
  for delete to authenticated using (user_id = (select auth.uid()));

-- dive_photos : uniquement sur ses plongées, et uniquement dans son dossier Storage
drop policy if exists "dive_photos_select_own" on public.dive_photos;
create policy "dive_photos_select_own" on public.dive_photos
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "dive_photos_insert_own" on public.dive_photos;
create policy "dive_photos_insert_own" on public.dive_photos
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and storage_path like (select auth.uid())::text || '/%'
    and exists (select 1 from public.dives d where d.id = dive_id and d.user_id = (select auth.uid()))
  );

drop policy if exists "dive_photos_update_own" on public.dive_photos;
create policy "dive_photos_update_own" on public.dive_photos
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and storage_path like (select auth.uid())::text || '/%'
    and exists (select 1 from public.dives d where d.id = dive_id and d.user_id = (select auth.uid()))
  );

drop policy if exists "dive_photos_delete_own" on public.dive_photos;
create policy "dive_photos_delete_own" on public.dive_photos
  for delete to authenticated using (user_id = (select auth.uid()));

-- documents : CRUD complet sur ses propres documents
drop policy if exists "documents_select_own" on public.documents;
create policy "documents_select_own" on public.documents
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "documents_insert_own" on public.documents;
create policy "documents_insert_own" on public.documents
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and (storage_path is null or storage_path like (select auth.uid())::text || '/%')
  );

drop policy if exists "documents_update_own" on public.documents;
create policy "documents_update_own" on public.documents
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (storage_path is null or storage_path like (select auth.uid())::text || '/%')
  );

drop policy if exists "documents_delete_own" on public.documents;
create policy "documents_delete_own" on public.documents
  for delete to authenticated using (user_id = (select auth.uid()));

-- passports & passport_stamps : LECTURE SEULE pour le client.
-- Les tampons ne peuvent être créés que par les triggers (security definer).
drop policy if exists "passports_select_own" on public.passports;
create policy "passports_select_own" on public.passports
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "passport_stamps_select_own" on public.passport_stamps;
create policy "passport_stamps_select_own" on public.passport_stamps
  for select to authenticated using (user_id = (select auth.uid()));

-- Privilèges explicites : le script fonctionne que l'option Supabase
-- « Grant API access to new tables automatically » soit activée ou non (désactivée conseillé).
-- Rien pour les visiteurs anonymes, lecture seule sur passeport/tampons/vues.
grant usage on schema public to authenticated;

revoke all on public.profiles, public.dives, public.dive_photos, public.documents,
              public.passports, public.passport_stamps, public.dive_log, public.dive_stats
  from anon;

grant select, update         on public.profiles        to authenticated;
grant select, insert, update, delete on public.dives       to authenticated;
grant select, insert, update, delete on public.dive_photos to authenticated;
grant select, insert, update, delete on public.documents   to authenticated;
grant select                 on public.passports       to authenticated;
grant select                 on public.passport_stamps to authenticated;
grant select                 on public.dive_log        to authenticated;
grant select                 on public.dive_stats      to authenticated;

revoke insert, delete on public.profiles from authenticated;
revoke insert, update, delete on public.passports, public.passport_stamps from authenticated;


-- -----------------------------------------------------------------------------
-- 8. Storage : buckets privés + politiques par dossier utilisateur
--    Arborescence : {bucket}/{user_id}/…
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('dive-photos', 'dive-photos', false, 15728640, array['image/*']),                    -- 15 Mo
  ('documents',   'documents',   false, 20971520, array['image/*', 'application/pdf'])  -- 20 Mo
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "carnet_storage_select_own" on storage.objects;
create policy "carnet_storage_select_own" on storage.objects
  for select to authenticated using (
    bucket_id in ('dive-photos', 'documents')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "carnet_storage_insert_own" on storage.objects;
create policy "carnet_storage_insert_own" on storage.objects
  for insert to authenticated with check (
    bucket_id in ('dive-photos', 'documents')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "carnet_storage_update_own" on storage.objects;
create policy "carnet_storage_update_own" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('dive-photos', 'documents')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('dive-photos', 'documents')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "carnet_storage_delete_own" on storage.objects;
create policy "carnet_storage_delete_own" on storage.objects
  for delete to authenticated using (
    bucket_id in ('dive-photos', 'documents')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );


-- -----------------------------------------------------------------------------
-- 9. Realtime : synchronisation multi-appareils des plongées et documents
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['dives', 'documents'] loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
      ) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end;
$$;
