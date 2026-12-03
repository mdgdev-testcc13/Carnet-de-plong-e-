-- =============================================================================
--  Carnet de plongée — migration 3 : « tout ce qu'il manquait »
-- -----------------------------------------------------------------------------
--  À exécuter APRÈS les migrations 1 et 2. Ré-exécutable sans risque, sans perte
--  de données.
--
--    1. Historique : plongées et heures antérieures au carnet numérique
--    2. Note des plongées (1 à 5 étoiles), liste du sac de plongée
--    3. Vues carnet / statistiques tenant compte de l'historique
--    4. Fiche d'urgence (privée)
--    5. Matériel et entretien (+ rappels)
--    6. Formation : objectifs validés par un moniteur (QR code)
--    7. Sites favoris
--    8. Binômes liés et plongées partagées
--    9. Durcissement (alerte du Security Advisor)
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1 & 2. Profils (historique, sac, code binôme) et note des plongées
-- -----------------------------------------------------------------------------
alter table public.profiles
  add column if not exists prior_dives   integer not null default 0,
  add column if not exists prior_minutes integer not null default 0,
  add column if not exists packing_list  jsonb   not null default '[]'::jsonb,
  add column if not exists buddy_code    text    not null default upper(substr(md5(gen_random_uuid()::text), 1, 10));

alter table public.profiles drop constraint if exists profiles_prior_check;
alter table public.profiles add constraint profiles_prior_check
  check (prior_dives between 0 and 20000 and prior_minutes between 0 and 2000000);

alter table public.profiles drop constraint if exists profiles_packing_list_check;
alter table public.profiles add constraint profiles_packing_list_check
  check (jsonb_typeof(packing_list) = 'array' and jsonb_array_length(packing_list) <= 100
         and char_length(packing_list::text) <= 8000);

create unique index if not exists profiles_buddy_code_idx on public.profiles (buddy_code);

-- Le code binôme ne se change que via regenerate_buddy_code() : droits par colonne.
revoke update on public.profiles from authenticated;
grant update (display_name, certification_level, club, email_reminders, prior_dives, prior_minutes, packing_list)
  on public.profiles to authenticated;

alter table public.dives add column if not exists rating smallint;
alter table public.dives drop constraint if exists dives_rating_check;
alter table public.dives add constraint dives_rating_check check (rating is null or rating between 1 and 5);


-- -----------------------------------------------------------------------------
-- 3. Vues : numérotation et totaux qui reprennent l'historique papier
-- -----------------------------------------------------------------------------
drop view if exists public.dive_log;
create view public.dive_log
with (security_invoker = on)
as
select
  d.*,
  (row_number() over (partition by d.user_id order by d.started_at, d.created_at)
    + coalesce((select p.prior_dives from public.profiles p where p.id = d.user_id), 0))::integer as dive_number,
  (select count(*) from public.dive_photos p where p.dive_id = d.id)::integer as photo_count,
  (select p.storage_path from public.dive_photos p
    where p.dive_id = d.id order by p.position, p.created_at limit 1) as cover_path
from public.dives d;

drop view if exists public.dive_stats;
create view public.dive_stats
with (security_invoker = on)
as
select
  p.id                                             as user_id,
  (coalesce(s.total_dives, 0) + p.prior_dives)::integer     as total_dives,
  (coalesce(s.total_minutes, 0) + p.prior_minutes)::integer as total_minutes,
  s.max_depth_m,
  s.last_dive_at,
  r.id         as record_dive_id,
  r.site_name  as record_site_name,
  r.started_at as record_started_at,
  coalesce(s.total_dives, 0)::integer              as logged_dives,
  p.prior_dives,
  p.prior_minutes
from public.profiles p
left join (
  select user_id,
         count(*)::integer                       as total_dives,
         coalesce(sum(duration_min), 0)::integer as total_minutes,
         max(max_depth_m)                        as max_depth_m,
         max(started_at)                         as last_dive_at
  from public.dives
  group by user_id
) s on s.user_id = p.id
left join lateral (
  select d.id, d.site_name, d.started_at
  from public.dives d
  where d.user_id = p.id
  order by d.max_depth_m desc, d.started_at asc
  limit 1
) r on true;

revoke all on public.dive_log, public.dive_stats from anon;
grant select on public.dive_log, public.dive_stats to authenticated;


-- -----------------------------------------------------------------------------
-- 4. Fiche d'urgence : contacts, infos médicales choisies par la personne.
--    Visible uniquement par son propriétaire.
-- -----------------------------------------------------------------------------
create table if not exists public.emergency_cards (
  user_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  constraint emergency_cards_data_check check (jsonb_typeof(data) = 'object' and char_length(data::text) <= 10000)
);

drop trigger if exists emergency_cards_set_updated_at on public.emergency_cards;
create trigger emergency_cards_set_updated_at before update on public.emergency_cards
  for each row execute function public.set_updated_at();

alter table public.emergency_cards enable row level security;
drop policy if exists "emergency_cards_own" on public.emergency_cards;
create policy "emergency_cards_own" on public.emergency_cards
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
revoke all on public.emergency_cards from anon;
grant select, insert, update, delete on public.emergency_cards to authenticated;


-- -----------------------------------------------------------------------------
-- 5. Matériel et entretien
--    maintenance = [{ "id": "…", "label": "Révision", "last_done": "2026-03-01", "interval_months": 12 }, …]
-- -----------------------------------------------------------------------------
create table if not exists public.gear (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind           text not null default 'other'
                   check (kind in ('regulator', 'bcd', 'computer', 'tank', 'suit', 'fins', 'mask', 'light', 'other')),
  name           text not null check (char_length(btrim(name)) between 1 and 80),
  brand          text check (char_length(brand) <= 80),
  model          text check (char_length(model) <= 80),
  serial_number  text check (char_length(serial_number) <= 80),
  purchased_on   date,
  maintenance    jsonb not null default '[]'::jsonb,
  notes          text check (char_length(notes) <= 1000),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint gear_maintenance_check
    check (jsonb_typeof(maintenance) = 'array' and jsonb_array_length(maintenance) <= 10 and char_length(maintenance::text) <= 4000)
);

create index if not exists gear_user_idx on public.gear (user_id);

drop trigger if exists gear_set_updated_at on public.gear;
create trigger gear_set_updated_at before update on public.gear
  for each row execute function public.set_updated_at();

alter table public.gear enable row level security;
drop policy if exists "gear_own" on public.gear;
create policy "gear_own" on public.gear
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
revoke all on public.gear from anon;
grant select, insert, update, delete on public.gear to authenticated;

-- Journal des rappels d'entretien envoyés (un seul envoi par échéance et par palier)
create table if not exists public.gear_reminders (
  gear_id  uuid not null references public.gear (id) on delete cascade,
  item_id  text not null,
  kind     text not null check (kind in ('d30', 'd7', 'd0')),
  due_on   date not null,
  sent_at  timestamptz not null default now(),
  primary key (gear_id, item_id, kind, due_on)
);
alter table public.gear_reminders enable row level security;
revoke all on public.gear_reminders from anon, authenticated;
grant select, insert on public.gear_reminders to service_role;
drop policy if exists "gear_reminders_service" on public.gear_reminders;
create policy "gear_reminders_service" on public.gear_reminders
  for all to service_role using (true) with check (true);

create or replace function public.due_gear_reminders()
returns table (
  gear_id       uuid,
  item_id       text,
  kind          text,
  due_on        date,
  days_left     integer,
  gear_name     text,
  item_label    text,
  email         text,
  display_name  text
)
language sql
stable
security definer
set search_path = ''
as $$
  with items as (
    select g.id as gear_id, g.user_id, g.name as gear_name,
           coalesce(m ->> 'id', m ->> 'label') as item_id,
           coalesce(nullif(m ->> 'label', ''), 'Entretien') as item_label,
           case when (m ->> 'last_done') ~ '^\d{4}-\d{2}-\d{2}$'
                 and (m ->> 'interval_months') ~ '^\d{1,3}$'
                 and (m ->> 'interval_months')::integer > 0
                then ((m ->> 'last_done')::date + make_interval(months => (m ->> 'interval_months')::integer))::date
           end as due_on
    from public.gear g
    cross join lateral jsonb_array_elements(g.maintenance) m
  )
  select i.gear_id, i.item_id, k.kind, i.due_on, (i.due_on - current_date)::integer,
         i.gear_name, i.item_label, u.email::text, p.display_name
  from items i
  join auth.users u on u.id = i.user_id
  join public.profiles p on p.id = i.user_id
  cross join lateral (
    select case
      when i.due_on - current_date <= 0  then 'd0'
      when i.due_on - current_date <= 7  then 'd7'
      when i.due_on - current_date <= 30 then 'd30'
    end as kind
  ) k
  where i.due_on is not null
    and i.item_id is not null
    and i.due_on >= current_date - 1
    and k.kind is not null
    and p.email_reminders
    and u.email is not null
    and not exists (
      select 1 from public.gear_reminders r
      where r.gear_id = i.gear_id and r.item_id = i.item_id and r.kind = k.kind and r.due_on = i.due_on
    );
$$;
revoke execute on function public.due_gear_reminders() from public, anon, authenticated;
grant execute on function public.due_gear_reminders() to service_role;


-- -----------------------------------------------------------------------------
-- 6. Formation : objectifs (modifiables) validés par un moniteur
--    Le plongeur ne peut PAS cocher lui-même « validé » : seule la signature
--    du moniteur (RPC sign_validation) remplit les champs de validation.
-- -----------------------------------------------------------------------------
create table if not exists public.training_skills (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  level                    text not null check (char_length(btrim(level)) between 1 and 40),
  label                    text not null check (char_length(btrim(label)) between 1 and 160),
  position                 integer not null default 0,
  validated_at             timestamptz,
  validator_name           text,
  validator_qualification  text,
  validation_comment       text,
  signature_svg            text check (signature_svg is null or signature_svg ~ '^[MLml0-9 .,-]+$'),
  created_at               timestamptz not null default now()
);
create index if not exists training_skills_user_idx on public.training_skills (user_id, level, position);

alter table public.training_skills enable row level security;
drop policy if exists "training_skills_select_own" on public.training_skills;
create policy "training_skills_select_own" on public.training_skills
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "training_skills_insert_own" on public.training_skills;
create policy "training_skills_insert_own" on public.training_skills
  for insert to authenticated with check (user_id = (select auth.uid()) and validated_at is null and validator_name is null and signature_svg is null);
drop policy if exists "training_skills_update_own" on public.training_skills;
create policy "training_skills_update_own" on public.training_skills
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "training_skills_delete_own" on public.training_skills;
create policy "training_skills_delete_own" on public.training_skills
  for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.training_skills from anon, authenticated;
grant select, delete on public.training_skills to authenticated;
grant insert (id, level, label, position) on public.training_skills to authenticated;
grant update (level, label, position) on public.training_skills to authenticated;

-- Une demande de validation vise une plongée OU un objectif de formation
alter table public.dive_validations
  add column if not exists skill_id uuid references public.training_skills (id) on delete cascade;
alter table public.dive_validations alter column dive_id drop not null;
alter table public.dive_validations drop constraint if exists dive_validations_target_check;
alter table public.dive_validations add constraint dive_validations_target_check
  check ((dive_id is null) <> (skill_id is null));
create index if not exists dive_validations_skill_idx on public.dive_validations (skill_id);

drop policy if exists "dive_validations_insert_own" on public.dive_validations;
create policy "dive_validations_insert_own" on public.dive_validations
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and signed_at is null and signer_name is null and signature_svg is null
    and signer_qualification is null and signer_licence is null and signer_comment is null
    and expires_at <= now() + interval '31 days'
    and (
      (dive_id is not null and exists (select 1 from public.dives d where d.id = dive_id and d.user_id = (select auth.uid())))
      or
      (skill_id is not null and exists (select 1 from public.training_skills s where s.id = skill_id and s.user_id = (select auth.uid())))
    )
  );

-- Lecture publique d'une demande (plongée ou objectif) — nouveau format de retour
drop function if exists public.get_validation_request(uuid);
create function public.get_validation_request(p_token uuid)
returns table (
  status        text,
  kind          text,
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
  skill_level   text,
  skill_label   text,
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
    case when v.skill_id is not null then 'skill' else 'dive' end,
    coalesce(nullif(p.display_name, ''), 'Plongeur'),
    case when d.id is not null then
      ((select count(*) from public.dives d2
         where d2.user_id = d.user_id
           and (d2.started_at, d2.created_at) <= (d.started_at, d.created_at))
       + coalesce(p.prior_dives, 0))::integer
    end,
    d.site_name, d.location, d.country_code, d.started_at, d.duration_min, d.max_depth_m,
    d.buddy, d.dive_center, d.technical,
    s.level, s.label,
    v.expires_at, v.signed_at, v.signer_name
  from public.dive_validations v
  left join public.dives d on d.id = v.dive_id
  left join public.training_skills s on s.id = v.skill_id
  left join public.profiles p on p.id = v.user_id
  where v.token = p_token;
$$;

-- Signature : pour un objectif, la validation est recopiée sur l'objectif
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
  v_id    uuid;
  v_skill uuid;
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
  returning id, skill_id into v_id, v_skill;

  if v_id is null then
    return 'unavailable';
  end if;

  if v_skill is not null then
    update public.training_skills
       set validated_at            = now(),
           validator_name          = left(btrim(p_signer_name), 120),
           validator_qualification = nullif(left(btrim(coalesce(p_signer_qualification, '')), 80), ''),
           validation_comment      = nullif(left(btrim(coalesce(p_comment, '')), 500), ''),
           signature_svg           = p_signature_svg
     where id = v_skill;
  end if;

  return 'signed';
end;
$$;

revoke execute on function public.get_validation_request(uuid) from public;
revoke execute on function public.sign_validation(uuid, text, text, text, text, text) from public;
grant execute on function public.get_validation_request(uuid) to anon, authenticated;
grant execute on function public.sign_validation(uuid, text, text, text, text, text) to anon, authenticated;


-- -----------------------------------------------------------------------------
-- 7. Sites favoris (avec notes personnelles)
-- -----------------------------------------------------------------------------
create table if not exists public.favorite_sites (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  site_name   text not null check (char_length(btrim(site_name)) between 1 and 120),
  notes       text check (char_length(notes) <= 2000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index if not exists favorite_sites_unique_idx on public.favorite_sites (user_id, lower(btrim(site_name)));

drop trigger if exists favorite_sites_set_updated_at on public.favorite_sites;
create trigger favorite_sites_set_updated_at before update on public.favorite_sites
  for each row execute function public.set_updated_at();

alter table public.favorite_sites enable row level security;
drop policy if exists "favorite_sites_own" on public.favorite_sites;
create policy "favorite_sites_own" on public.favorite_sites
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
revoke all on public.favorite_sites from anon;
grant select, insert, update, delete on public.favorite_sites to authenticated;


-- -----------------------------------------------------------------------------
-- 8. Binômes liés et plongées partagées
--    On devient binômes en échangeant son code (profil). Une plongée partagée
--    arrive chez le binôme comme une proposition : il l'ajoute (ou non) à son
--    carnet — elle reçoit alors son propre tampon.
-- -----------------------------------------------------------------------------
create table if not exists public.buddy_links (
  user_a      uuid not null references auth.users (id) on delete cascade,
  user_b      uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_a, user_b),
  constraint buddy_links_order check (user_a < user_b)
);
alter table public.buddy_links enable row level security;
drop policy if exists "buddy_links_select_own" on public.buddy_links;
create policy "buddy_links_select_own" on public.buddy_links
  for select to authenticated using ((select auth.uid()) in (user_a, user_b));
drop policy if exists "buddy_links_delete_own" on public.buddy_links;
create policy "buddy_links_delete_own" on public.buddy_links
  for delete to authenticated using ((select auth.uid()) in (user_a, user_b));
revoke all on public.buddy_links from anon, authenticated;
grant select, delete on public.buddy_links to authenticated;

create table if not exists public.dive_shares (
  id                uuid primary key default gen_random_uuid(),
  from_user         uuid not null references auth.users (id) on delete cascade,
  to_user           uuid not null references auth.users (id) on delete cascade,
  source_dive_id    uuid references public.dives (id) on delete set null,
  snapshot          jsonb not null,
  status            text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at        timestamptz not null default now(),
  responded_at      timestamptz,
  accepted_dive_id  uuid references public.dives (id) on delete set null,
  constraint dive_shares_unique unique (source_dive_id, to_user)
);
create index if not exists dive_shares_to_idx on public.dive_shares (to_user, status);

alter table public.dive_shares enable row level security;
drop policy if exists "dive_shares_select_own" on public.dive_shares;
create policy "dive_shares_select_own" on public.dive_shares
  for select to authenticated using ((select auth.uid()) in (from_user, to_user));
drop policy if exists "dive_shares_delete_own" on public.dive_shares;
create policy "dive_shares_delete_own" on public.dive_shares
  for delete to authenticated using ((select auth.uid()) in (from_user, to_user));
revoke all on public.dive_shares from anon, authenticated;
grant select, delete on public.dive_shares to authenticated;

-- Devenir binômes grâce au code de l'autre
create or replace function public.add_buddy(p_code text)
returns table (buddy_id uuid, display_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me    uuid := auth.uid();
  v_other uuid;
  v_name  text;
begin
  if v_me is null then raise exception 'Non connecté' using errcode = '42501'; end if;
  select p.id, p.display_name into v_other, v_name
    from public.profiles p
   where p.buddy_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if v_other is null then raise exception 'Code binôme inconnu' using errcode = 'P0002'; end if;
  if v_other = v_me then raise exception 'C''est votre propre code' using errcode = '22023'; end if;
  insert into public.buddy_links (user_a, user_b)
  values (least(v_me, v_other), greatest(v_me, v_other))
  on conflict do nothing;
  return query select v_other, coalesce(nullif(v_name, ''), 'Plongeur');
end;
$$;

-- Mes binômes (nom, niveau, club : rien d'autre)
create or replace function public.my_buddies()
returns table (buddy_id uuid, display_name text, certification_level text, club text, since timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id, coalesce(nullif(o.display_name, ''), 'Plongeur'), o.certification_level, o.club, l.created_at
  from public.buddy_links l
  join public.profiles o on o.id = case when l.user_a = auth.uid() then l.user_b else l.user_a end
  where auth.uid() in (l.user_a, l.user_b)
  order by 2;
$$;

create or replace function public.regenerate_buddy_code()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare v_code text := upper(substr(md5(gen_random_uuid()::text), 1, 10));
begin
  if auth.uid() is null then raise exception 'Non connecté' using errcode = '42501'; end if;
  update public.profiles set buddy_code = v_code where id = auth.uid();
  return v_code;
end;
$$;

-- Partager une de ses plongées avec un binôme (copie des infos communes)
create or replace function public.share_dive(p_dive_id uuid, p_buddy uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me   uuid := auth.uid();
  v_dive public.dives%rowtype;
  v_name text;
  v_id   uuid;
begin
  if v_me is null then raise exception 'Non connecté' using errcode = '42501'; end if;
  select * into v_dive from public.dives where id = p_dive_id and user_id = v_me;
  if v_dive.id is null then raise exception 'Plongée introuvable' using errcode = 'P0002'; end if;
  if not exists (select 1 from public.buddy_links
                  where user_a = least(v_me, p_buddy) and user_b = greatest(v_me, p_buddy)) then
    raise exception 'Ce plongeur n''est pas votre binôme' using errcode = '42501';
  end if;
  select coalesce(nullif(display_name, ''), 'Plongeur') into v_name from public.profiles where id = v_me;

  insert into public.dive_shares (from_user, to_user, source_dive_id, snapshot)
  values (v_me, p_buddy, v_dive.id, jsonb_build_object(
    'sharer_name',  v_name,
    'started_at',   v_dive.started_at,
    'duration_min', v_dive.duration_min,
    'max_depth_m',  v_dive.max_depth_m,
    'site_name',    v_dive.site_name,
    'location',     v_dive.location,
    'latitude',     v_dive.latitude,
    'longitude',    v_dive.longitude,
    'country_code', v_dive.country_code,
    'dive_center',  v_dive.dive_center,
    'species',      to_jsonb(v_dive.species),
    -- uniquement les paramètres communs à la palanquée (pas le matériel personnel)
    'technical',    coalesce((select jsonb_object_agg(k, v) from jsonb_each(v_dive.technical) as t(k, v)
                              where k in ('dive_type', 'deco_stops', 'avg_depth_m', 'water_temp_c',
                                          'visibility_m', 'current', 'sea_state', 'weather')), '{}'::jsonb)
  ))
  on conflict (source_dive_id, to_user) do update
    set snapshot = excluded.snapshot, status = 'pending', created_at = now(), responded_at = null
    where public.dive_shares.status <> 'accepted'
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.dive_shares where source_dive_id = v_dive.id and to_user = p_buddy;
  end if;
  return v_id;
end;
$$;

-- Accepter (copie dans son carnet, avec tampon) ou refuser une plongée partagée
create or replace function public.respond_dive_share(p_share_id uuid, p_accept boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me    uuid := auth.uid();
  v_share public.dive_shares%rowtype;
  v_s     jsonb;
  v_new   uuid;
begin
  if v_me is null then raise exception 'Non connecté' using errcode = '42501'; end if;
  select * into v_share from public.dive_shares where id = p_share_id and to_user = v_me and status = 'pending';
  if v_share.id is null then raise exception 'Partage introuvable ou déjà traité' using errcode = 'P0002'; end if;

  if not p_accept then
    update public.dive_shares set status = 'declined', responded_at = now() where id = v_share.id;
    return null;
  end if;

  v_s := v_share.snapshot;
  insert into public.dives (user_id, started_at, duration_min, max_depth_m, site_name, location,
                            latitude, longitude, country_code, dive_center, buddy, technical, species)
  values (
    v_me,
    (v_s ->> 'started_at')::timestamp,
    (v_s ->> 'duration_min')::integer,
    (v_s ->> 'max_depth_m')::numeric,
    v_s ->> 'site_name',
    v_s ->> 'location',
    (v_s ->> 'latitude')::double precision,
    (v_s ->> 'longitude')::double precision,
    v_s ->> 'country_code',
    v_s ->> 'dive_center',
    left(v_s ->> 'sharer_name', 120),
    coalesce(v_s -> 'technical', '{}'::jsonb),
    coalesce((select array_agg(x) from jsonb_array_elements_text(v_s -> 'species') x), '{}')
  )
  returning id into v_new;

  update public.dive_shares
     set status = 'accepted', responded_at = now(), accepted_dive_id = v_new
   where id = v_share.id;
  return v_new;
end;
$$;

revoke execute on function public.add_buddy(text) from public, anon;
revoke execute on function public.my_buddies() from public, anon;
revoke execute on function public.regenerate_buddy_code() from public, anon;
revoke execute on function public.share_dive(uuid, uuid) from public, anon;
revoke execute on function public.respond_dive_share(uuid, boolean) from public, anon;
grant execute on function public.add_buddy(text) to authenticated;
grant execute on function public.my_buddies() to authenticated;
grant execute on function public.regenerate_buddy_code() to authenticated;
grant execute on function public.share_dive(uuid, uuid) to authenticated;
grant execute on function public.respond_dive_share(uuid, boolean) to authenticated;

-- Realtime : un partage arrive en direct chez le binôme
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'dive_shares') then
    alter publication supabase_realtime add table public.dive_shares;
  end if;
end;
$$;


-- -----------------------------------------------------------------------------
-- 9. Durcissement : fonction interne créée par l'option « RLS automatique »
--    de Supabase — elle n'a pas à être appelable depuis l'API.
-- -----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname = 'public' and p.proname = 'rls_auto_enable') then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end;
$$;
