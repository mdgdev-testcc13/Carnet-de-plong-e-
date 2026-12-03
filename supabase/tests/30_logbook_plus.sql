-- Scénarios : historique, note, urgence, matériel + rappels, formation (QR), favoris, binômes et partages.
\pset pager off
\pset footer off
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1','alice@x.fr','{"display_name":"Alice"}'),
 ('00000000-0000-0000-0000-0000000000b2','bob@x.fr','{"display_name":"Bob"}'),
 ('00000000-0000-0000-0000-0000000000c3','carol@x.fr','{"display_name":"Carol"}');
select 'codes distincts' t, count(distinct buddy_code) = 3 as ok, bool_and(buddy_code ~ '^[0-9A-F]{10}$') as format from profiles;

-- ===== Alice =====
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false) \g /dev/null
\echo '--- H1 historique : 87 plongées / 66 h avant le carnet'
update profiles set prior_dives = 87, prior_minutes = 3960;
insert into dives(id,started_at,duration_min,max_depth_m,site_name,rating,technical) values
 ('11111111-0000-0000-0000-0000000000a1','2026-06-10 09:30',42,18.5,'Planier',4,'{"dive_type":["Bateau"],"weight_kg":4,"tank_type":"Acier 12 L","water_temp_c":17}'),
 ('11111111-0000-0000-0000-0000000000a2','2026-06-11 09:30',40,22,'Riou',null,'{}');
select dive_number, site_name, rating from dive_log order by dive_number;
select total_dives, total_minutes, logged_dives, prior_dives from dive_stats;
\echo '--- H2 refus attendus : note 6, code binôme modifié à la main, prior négatif'
update dives set rating = 6 where site_name = 'Planier';
update profiles set buddy_code = 'AAAAAAAAAA';
update profiles set prior_dives = -1;
\echo '--- U1 fiche d''urgence'
insert into emergency_cards(data) values ('{"blood_type":"O+","contacts":[{"name":"Paul","phone":"0600000000"}]}');
\echo '--- M1 matériel : révision détendeur due dans 5 jours'
insert into gear(id, kind, name, maintenance) values ('22222222-0000-0000-0000-0000000000a1','regulator','Détendeur Mares',
  jsonb_build_array(jsonb_build_object('id','rev','label','Révision','last_done', to_char(current_date - interval '12 months' + interval '5 days','YYYY-MM-DD'),'interval_months',12),
                    jsonb_build_object('id','bad','label','Date invalide','last_done','demain','interval_months',12)));
\echo '--- F1 formation : objectif créé, auto-validation refusée'
insert into training_skills(id, level, label, position) values ('33333333-0000-0000-0000-0000000000a1','N2','Remontée assistée',1);
insert into training_skills(level, label, validated_at) values ('N2','Triche', now());
update training_skills set validated_at = now();
insert into dive_validations(skill_id, token) values ('33333333-0000-0000-0000-0000000000a1','44444444-0000-0000-0000-0000000000a1');
\echo '--- S1 favoris (insensible à la casse)'
insert into favorite_sites(site_name, notes) values ('Planier', 'Courant fréquent côté nord');
insert into favorite_sites(site_name) values ('planier');
reset role;

-- ===== Bob =====
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b2',false) \g /dev/null
\echo '--- B1 Bob ne voit rien d''Alice'
select (select count(*) from emergency_cards) urgence, (select count(*) from gear) materiel, (select count(*) from training_skills) formation, (select count(*) from favorite_sites) favoris;
insert into dive_validations(skill_id) values ('33333333-0000-0000-0000-0000000000a1');
reset role;

-- ===== Binômes =====
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false) \g /dev/null
\echo '--- L1 Alice ajoute Bob avec son code (tirets/espaces tolérés) ; propre code et code inconnu refusés'
reset role;
select set_config('test.bob_code', (select buddy_code from profiles where id='00000000-0000-0000-0000-0000000000b2'), false) \g /dev/null
select set_config('test.alice_code', (select buddy_code from profiles where id='00000000-0000-0000-0000-0000000000a1'), false) \g /dev/null
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false) \g /dev/null
select display_name from add_buddy(lower(substr(current_setting('test.bob_code'),1,5)) || ' ' || substr(current_setting('test.bob_code'),6));
select * from add_buddy(current_setting('test.alice_code'));
select * from add_buddy('ZZZZZZZZZZ');
select display_name from my_buddies();
\echo '--- P1 partage : sa plongée → binôme OK ; vers Carol (pas binôme) refusé'
select share_dive('11111111-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000b2') is not null as partage_ok;
select share_dive('11111111-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000c3');
reset role;
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c3',false) \g /dev/null
\echo '--- P2 Carol ne voit aucun partage et ne peut pas partager la plongée d''Alice'
select count(*) as carol_voit from dive_shares;
select share_dive('11111111-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000b2');
reset role;
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b2',false) \g /dev/null
\echo '--- P3 Bob voit le partage, l''accepte : plongée + tampon chez Bob, sans le matériel d''Alice'
select snapshot->>'sharer_name' de, snapshot->>'site_name' site, snapshot->'technical' technique from dive_shares;
select respond_dive_share((select id from dive_shares limit 1), true) is not null as accepte;
select respond_dive_share((select id from dive_shares limit 1), true);
select site_name, buddy, technical, dive_number from dive_log;
select stamp_number, site_name from passport_stamps;
select display_name from my_buddies();
reset role;

-- ===== Moniteur (anonyme) : validation d'un objectif de formation =====
set role anon; select set_config('request.jwt.claim.sub','',false) \g /dev/null
\echo '--- F2 lecture publique (kind=skill) puis signature'
select status, kind, diver_name, skill_level, skill_label, site_name from get_validation_request('44444444-0000-0000-0000-0000000000a1');
select sign_validation('44444444-0000-0000-0000-0000000000a1','Jean Moniteur','MF1','','Très bien','M1 1 L5 5 L9 2');
select * from add_buddy('X');
reset role;
\echo '--- F3 objectif validé côté Alice'
select label, validator_name, validator_qualification, validated_at is not null as valide from training_skills;

-- ===== Rappels matériel (Edge Function) =====
set role service_role;
\echo '--- M2 rappel détendeur J-7 (la date invalide est ignorée)'
select kind, days_left, gear_name, item_label, email from due_gear_reminders();
insert into gear_reminders(gear_id, item_id, kind, due_on) select gear_id, item_id, kind, due_on from due_gear_reminders();
select count(*) as restant from due_gear_reminders();
reset role;
