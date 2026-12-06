-- =============================================================================
--  Carnet de plongée — migration 4 : statistiques du site (administrateur)
-- -----------------------------------------------------------------------------
--  À exécuter APRÈS les migrations 1 à 3. Ré-exécutable sans risque.
--
--  Une page réservée aux comptes listés dans `app_admins` affiche des chiffres
--  globaux : inscriptions, activité, fonctions utilisées, espace occupé.
--  Rien de personnel n'en sort : ni e-mail, ni nom, ni contenu de carnet.
--
--  Pour vous déclarer administrateur (une seule fois, dans le SQL Editor) :
--
--    insert into public.app_admins (user_id)
--    select id from auth.users where email = 'vous@exemple.fr'
--    on conflict do nothing;
-- =============================================================================

create table if not exists public.app_admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- Aucune politique et aucun droit : la liste ne se lit et ne se modifie que
-- depuis le tableau de bord Supabase (rôle postgres), jamais depuis l'appli.
alter table public.app_admins enable row level security;
revoke all on public.app_admins from anon, authenticated;


-- Le compte connecté est-il administrateur ? (sert à afficher le lien du menu)
create or replace function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.app_admins a where a.user_id = (select auth.uid()));
$$;


-- Chiffres globaux, uniquement pour un administrateur
create or replace function public.admin_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_month  timestamptz := date_trunc('month', now());
  v_result jsonb;
begin
  if not public.is_app_admin() then
    raise exception 'Accès réservé à l''administrateur' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'generated_at', now(),

    'users', (
      select jsonb_build_object(
        'total',      count(*),
        'confirmed',  count(*) filter (where u.email_confirmed_at is not null),
        'new_7d',     count(*) filter (where u.created_at > now() - interval '7 days'),
        'new_30d',    count(*) filter (where u.created_at > now() - interval '30 days'),
        'active_7d',  count(*) filter (where u.last_sign_in_at > now() - interval '7 days'),
        'active_30d', count(*) filter (where u.last_sign_in_at > now() - interval '30 days'),
        'with_dives', (select count(distinct d.user_id) from public.dives d))
      from auth.users u),

    'dives', (
      select jsonb_build_object(
        'total',     count(*),
        'minutes',   coalesce(sum(d.duration_min), 0),
        'new_7d',    count(*) filter (where d.created_at > now() - interval '7 days'),
        'new_30d',   count(*) filter (where d.created_at > now() - interval '30 days'),
        'max_depth', max(d.max_depth_m),
        'prior',     (select coalesce(sum(p.prior_dives), 0) from public.profiles p))
      from public.dives d),

    'usage', jsonb_build_object(
      'photos',             (select count(*) from public.dive_photos),
      'documents',          (select count(*) from public.documents),
      'gear',               (select count(*) from public.gear),
      'skills',             (select count(*) from public.training_skills),
      'favorites',          (select count(*) from public.favorite_sites),
      'emergency_cards',    (select count(*) from public.emergency_cards),
      'buddy_links',        (select count(*) from public.buddy_links),
      'shares_accepted',    (select count(*) from public.dive_shares s where s.status = 'accepted'),
      'validations_signed', (select count(*) from public.dive_validations v where v.signed_at is not null),
      'computer_profiles',  (select count(*) from public.dive_profiles)),

    -- 12 derniers mois, mois sans activité compris
    'signups_by_month', (
      select coalesce(jsonb_agg(jsonb_build_object('month', to_char(gs, 'YYYY-MM'), 'count', coalesce(c.n, 0)) order by gs), '[]'::jsonb)
      from generate_series(v_month - interval '11 months', v_month, interval '1 month') gs
      left join (select date_trunc('month', u.created_at) as m, count(*) as n from auth.users u group by 1) c on c.m = gs),

    'dives_by_month', (
      select coalesce(jsonb_agg(jsonb_build_object('month', to_char(gs, 'YYYY-MM'), 'count', coalesce(c.n, 0)) order by gs), '[]'::jsonb)
      from generate_series(v_month - interval '11 months', v_month, interval '1 month') gs
      left join (select date_trunc('month', d.created_at) as m, count(*) as n from public.dives d group by 1) c on c.m = gs),

    'levels', (
      select coalesce(jsonb_agg(jsonb_build_object('label', t.label, 'count', t.n) order by t.n desc, t.label), '[]'::jsonb)
      from (select coalesce(nullif(btrim(p.certification_level), ''), '') as label, count(*) as n
              from public.profiles p group by 1) t),

    'countries', (
      select coalesce(jsonb_agg(jsonb_build_object('code', t.code, 'count', t.n) order by t.n desc, t.code), '[]'::jsonb)
      from (select d.country_code as code, count(*) as n
              from public.dives d where d.country_code is not null
             group by 1 order by 2 desc, 1 limit 8) t),

    'storage', jsonb_build_object(
      'database_bytes', pg_database_size(current_database()),
      'buckets', (
        select coalesce(jsonb_agg(jsonb_build_object('bucket', t.bucket_id, 'count', t.n, 'bytes', t.bytes) order by t.bytes desc), '[]'::jsonb)
        from (select o.bucket_id, count(*) as n,
                     coalesce(sum(case when (o.metadata ->> 'size') ~ '^\d+$' then (o.metadata ->> 'size')::bigint end), 0) as bytes
                from storage.objects o group by 1) t))
  ) into v_result;

  return v_result;
end;
$$;

revoke execute on function public.is_app_admin() from public, anon;
revoke execute on function public.admin_stats() from public, anon;
grant execute on function public.is_app_admin() to authenticated;
grant execute on function public.admin_stats() to authenticated;
