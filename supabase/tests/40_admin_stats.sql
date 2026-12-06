-- Scénarios : statistiques du site réservées à l'administrateur, sans donnée personnelle.
\pset pager off
\pset footer off
insert into auth.users(id, email, email_confirmed_at, last_sign_in_at) values
 ('00000000-0000-0000-0000-0000000000a1', 'admin@x.fr', now(), now()),
 ('00000000-0000-0000-0000-0000000000b2', 'bob@x.fr',   now(), now() - interval '60 days'),
 ('00000000-0000-0000-0000-0000000000c3', 'carol@x.fr', null,  null);
insert into public.app_admins(user_id) values ('00000000-0000-0000-0000-0000000000a1');
insert into storage.objects(bucket_id, name, owner, metadata) values
 ('dive-photos', '00000000-0000-0000-0000-0000000000b2/x/1.jpg', '00000000-0000-0000-0000-0000000000b2', '{"size": 400000}'),
 ('documents',   '00000000-0000-0000-0000-0000000000b2/d.pdf',   '00000000-0000-0000-0000-0000000000b2', '{"size": 100000}'),
 ('documents',   '00000000-0000-0000-0000-0000000000b2/e.pdf',   '00000000-0000-0000-0000-0000000000b2', '{}');

-- ===== Bob, simple utilisateur =====
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b2',false) \g /dev/null
insert into dives(started_at, duration_min, max_depth_m, site_name, country_code) values ('2026-06-10 09:30', 42, 18.5, 'Planier', 'FR');
\echo '--- A1 Bob n''est pas administrateur : statistiques refusées'
select 'bob_admin=' || public.is_app_admin() as t;
select public.admin_stats();
\echo '--- A2 Bob ne peut ni lire ni se rajouter dans app_admins'
select count(*) from public.app_admins;
insert into public.app_admins(user_id) values ('00000000-0000-0000-0000-0000000000b2');
reset role;

\echo '--- A3 anonyme : refusé'
set role anon;
select public.admin_stats();
reset role;

-- ===== Administrateur =====
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false) \g /dev/null
\echo '--- A4 administrateur : chiffres globaux, aucun e-mail'
select 'admin_stats=' || concat_ws(',',
         public.is_app_admin(),
         s -> 'users' ->> 'total', s -> 'users' ->> 'confirmed', s -> 'users' ->> 'active_30d', s -> 'users' ->> 'with_dives',
         s -> 'dives' ->> 'total', s -> 'dives' ->> 'minutes',
         jsonb_array_length(s -> 'signups_by_month'),
         (select sum((m ->> 'count')::int) from jsonb_array_elements(s -> 'signups_by_month') m),
         s -> 'countries' -> 0 ->> 'code',
         (select sum((b ->> 'bytes')::bigint) from jsonb_array_elements(s -> 'storage' -> 'buckets') b),
         (s -> 'storage' ->> 'database_bytes')::bigint > 0,
         s::text !~ '@') as t
from (select public.admin_stats() as s) x;
reset role;
