-- =============================================================================
--  Carnet de plongée — migration 2 : nouvelles fonctionnalités
-- -----------------------------------------------------------------------------
--  À exécuter APRÈS 20261202000000_init.sql, dans Supabase › SQL Editor.
--  Ré-exécutable sans risque.
--
--    1. Pays (visas du passeport) et espèces observées (aquarium) sur les plongées
--    2. Profils de plongée importés d'un ordinateur (facultatif)
--    3. Validation des plongées par un moniteur (lien / QR code + signature)
--    4. Rappels d'expiration des documents (utilisés par l'Edge Function)
--    5. Suppression de son compte
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Pays et espèces
-- -----------------------------------------------------------------------------
alter table public.dives
  add column if not exists country_code text,
  add column if not exists species text[] not null default '{}';

alter table public.dives drop constraint if exists dives_country_code_check;
alter table public.dives add constraint dives_country_code_check
  check (country_code is null or country_code ~ '^[A-Z]{2}$');

alter table public.dives drop constraint if exists dives_species_check;
alter table public.dives add constraint dives_species_check
  check (cardinality(species) <= 80 and coalesce(char_length(array_to_string(species, '|')), 0) <= 4000);

-- La vue dive_log fige la liste des colonnes : on la recrée pour exposer les nouvelles.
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

revoke all on public.dive_log from anon;
grant select on public.dive_log to authenticated;


-- -----------------------------------------------------------------------------
-- 2. Profils de plongée (import d'un ordinateur — gadget facultatif)
--    samples = [[secondes, profondeur_m, temperature_c | null], …] (≤ 2000 points)
-- -----------------------------------------------------------------------------
create table if not exists public.dive_profiles (
  dive_id     uuid primary key references public.dives (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  source      text check (char_length(source) <= 120),
  samples     jsonb not null,
  created_at  timestamptz not null default now(),
  constraint dive_profiles_samples_check
    check (jsonb_typeof(samples) = 'array' and jsonb_array_length(samples) <= 2000)
);

create index if not exists dive_profiles_user_idx on public.dive_profiles (user_id);

alter table public.dive_profiles enable row level security;

drop policy if exists "dive_profiles_select_own" on public.dive_profiles;
create policy "dive_profiles_select_own" on public.dive_profiles
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "dive_profiles_insert_own" on public.dive_profiles;
create policy "dive_profiles_insert_own" on public.dive_profiles
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.dives d where d.id = dive_id and d.user_id = (select auth.uid()))
  );

drop policy if exists "dive_profiles_update_own" on public.dive_profiles;
create policy "dive_profiles_update_own" on public.dive_profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.dives d where d.id = dive_id and d.user_id = (select auth.uid()))
  );

drop policy if exists "dive_profiles_delete_own" on public.dive_profiles;
create policy "dive_profiles_delete_own" on public.dive_profiles
  for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.dive_profiles from anon;
grant select, insert, update, delete on public.dive_profiles to authenticated;


-- -----------------------------------------------------------------------------
-- 3. Validation par un moniteur
--    Le plongeur crée une demande (jeton secret) et partage un lien / QR code.
--    Le moniteur, sans compte, consulte la plongée et signe via deux fonctions RPC.
--    Le plongeur ne peut ni modifier ni fabriquer une signature.
-- -----------------------------------------------------------------------------
create table if not exists public.dive_validations (
  id                    uuid primary key default gen_random_uuid(),
  dive_id               uuid not null references public.dives (id) on delete cascade,
  user_id               uuid not null default auth.uid() references auth.users (id) on delete cascade,
  token                 uuid not null unique default gen_random_uuid(),
  created_at            timestamptz not null default now(),
  expires_at            timestamptz not null default now() + interval '7 days',
  signed_at             timestamptz,
  signer_name           text check (char_length(signer_name) between 2 and 120),
  signer_qualification  text check (char_length(signer_qualification) <= 80),
  signer_licence        text check (char_length(signer_licence) <= 60),
  signer_comment        text check (char_length(signer_comment) <= 500),
  -- Signature manuscrite : uniquement des données de tracé SVG (attribut « d »)
  signature_svg         text check (char_length(signature_svg) <= 40000 and signature_svg ~ '^[MLml0-9 .,-]+$'),
  constraint dive_validations_signed_fields
    check (signed_at is null or (signer_name is not null and signature_svg is not null))
);

create index if not exists dive_validations_dive_idx on public.dive_validations (dive_id, created_at desc);
create index if not exists dive_validations_user_idx on public.dive_validations (user_id);

alter table public.dive_validations enable row level security;

drop policy if exists "dive_validations_select_own" on public.dive_validations;
create policy "dive_validations_select_own" on public.dive_validations
  for select to authenticated using (user_id = (select auth.uid()));

-- Création d'une demande vierge uniquement, sur l'une de ses plongées
drop policy if exists "dive_validations_insert_own" on public.dive_validations;
create policy "dive_validations_insert_own" on public.dive_validations
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and signed_at is null and signer_name is null and signature_svg is null
    and signer_qualification is null and signer_licence is null and signer_comment is null
    and expires_at <= now() + interval '31 days'
    and exists (select 1 from public.dives d where d.id = dive_id and d.user_id = (select auth.uid()))
  );

drop policy if exists "dive_validations_delete_own" on public.dive_validations;
create policy "dive_validations_delete_own" on public.dive_validations
  for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.dive_validations from anon;
grant select, insert, delete on public.dive_validations to authenticated;
revoke update on public.dive_validations from authenticated;

-- Lecture publique d'une demande, par son jeton
-- (supprimée puis recréée : la migration 3 en étend le format de retour)
drop function if exists public.get_validation_request(uuid);
create function public.get_validation_request(p_token uuid)
returns table (
  status        text,
  diver_name    text,
  dive_number   integer,
  site_name     text,
  location      text,
  country_code  text,
  started_at    timestamp,
  duration_min  integer,
  max_depth_m   numeric,
  buddy         text,
  dive_center   text,
  technical     jsonb,
  expires_at    timestamptz,
  signed_at     timestamptz,
  signer_name   text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    case
      when v.signed_at is not null then 'signed'
      when v.expires_at < now() then 'expired'
      else 'pending'
    end,
    coalesce(nullif(p.display_name, ''), 'Plongeur'),
    (select count(*) from public.dives d2
      where d2.user_id = d.user_id
        and (d2.started_at, d2.created_at) <= (d.started_at, d.created_at))::integer,
    d.site_name, d.location, d.country_code, d.started_at, d.duration_min, d.max_depth_m,
    d.buddy, d.dive_center, d.technical,
    v.expires_at, v.signed_at, v.signer_name
  from public.dive_validations v
  join public.dives d on d.id = v.dive_id
  left join public.profiles p on p.id = v.user_id
  where v.token = p_token;
$$;

-- Signature publique, une seule fois, avant expiration
create or replace function public.sign_validation(
  p_token                 uuid,
  p_signer_name           text,
  p_signer_qualification  text,
  p_signer_licence        text,
  p_comment               text,
  p_signature_svg         text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_signer_name is null or char_length(btrim(p_signer_name)) < 2 then
    raise exception 'Nom du signataire requis' using errcode = '22023';
  end if;
  if p_signature_svg is null or char_length(p_signature_svg) < 10
     or char_length(p_signature_svg) > 40000 or p_signature_svg !~ '^[MLml0-9 .,-]+$' then
    raise exception 'Signature invalide' using errcode = '22023';
  end if;

  update public.dive_validations
     set signed_at            = now(),
         signer_name          = left(btrim(p_signer_name), 120),
         signer_qualification = nullif(left(btrim(coalesce(p_signer_qualification, '')), 80), ''),
         signer_licence       = nullif(left(btrim(coalesce(p_signer_licence, '')), 60), ''),
         signer_comment       = nullif(left(btrim(coalesce(p_comment, '')), 500), ''),
         signature_svg        = p_signature_svg
   where token = p_token
     and signed_at is null
     and expires_at > now()
  returning id into v_id;

  return case when v_id is null then 'unavailable' else 'signed' end;
end;
$$;

-- Le moniteur n'a pas de compte : ces deux fonctions sont ouvertes au rôle anon.
grant usage on schema public to anon;
revoke execute on function public.get_validation_request(uuid) from public;
revoke execute on function public.sign_validation(uuid, text, text, text, text, text) from public;
grant execute on function public.get_validation_request(uuid) to anon, authenticated;
grant execute on function public.sign_validation(uuid, text, text, text, text, text) to anon, authenticated;


-- -----------------------------------------------------------------------------
-- 4. Rappels d'expiration des documents (envoyés par supabase/functions/expiry-reminders)
-- -----------------------------------------------------------------------------
alter table public.profiles add column if not exists email_reminders boolean not null default true;

-- Journal des rappels envoyés : chaque rappel part une seule fois par date d'expiration
create table if not exists public.document_reminders (
  document_id  uuid not null references public.documents (id) on delete cascade,
  kind         text not null check (kind in ('d30', 'd7', 'd0')),
  expires_on   date not null,
  sent_at      timestamptz not null default now(),
  primary key (document_id, kind, expires_on)
);

alter table public.document_reminders enable row level security;
grant usage on schema public to service_role;
revoke all on public.document_reminders from anon, authenticated;
grant select, insert on public.document_reminders to service_role;

drop policy if exists "document_reminders_service" on public.document_reminders;
create policy "document_reminders_service" on public.document_reminders
  for all to service_role using (true) with check (true);

-- Rappels à envoyer aujourd'hui : J-30, J-7 et jour J (un seul rappel par palier)
create or replace function public.due_document_reminders()
returns table (
  document_id   uuid,
  kind          text,
  expires_on    date,
  days_left     integer,
  title         text,
  category      text,
  email         text,
  display_name  text
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, k.kind, d.expires_on, (d.expires_on - current_date)::integer,
         d.title, d.category, u.email::text, p.display_name
  from public.documents d
  join auth.users u on u.id = d.user_id
  join public.profiles p on p.id = d.user_id
  cross join lateral (
    select case
      when d.expires_on - current_date <= 0  then 'd0'
      when d.expires_on - current_date <= 7  then 'd7'
      when d.expires_on - current_date <= 30 then 'd30'
    end as kind
  ) k
  where d.expires_on is not null
    and d.expires_on >= current_date - 1     -- pas de relance pour les vieux documents expirés
    and k.kind is not null
    and p.email_reminders
    and u.email is not null
    and not exists (
      select 1 from public.document_reminders r
      where r.document_id = d.id and r.kind = k.kind and r.expires_on = d.expires_on
    );
$$;

revoke execute on function public.due_document_reminders() from public, anon, authenticated;
grant execute on function public.due_document_reminders() to service_role;

-- Le profil reste modifiable par son propriétaire (nouvelle colonne incluse)
grant select, update on public.profiles to authenticated;


-- -----------------------------------------------------------------------------
-- 5. Suppression de son compte (RGPD)
--    L'application efface d'abord les fichiers Storage, puis appelle cette fonction :
--    toutes les données liées disparaissent en cascade.
-- -----------------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Non connecté' using errcode = '42501';
  end if;
  delete from auth.users where id = v_uid;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;


-- -----------------------------------------------------------------------------
-- 6. Realtime : voir la signature du moniteur apparaître en direct
-- -----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'dive_validations'
     ) then
    alter publication supabase_realtime add table public.dive_validations;
  end if;
end;
$$;
