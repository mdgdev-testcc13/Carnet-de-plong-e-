-- Scénarios : pays/espèces, profils, validation moniteur (RPC publiques), rappels, suppression de compte.
\pset pager off
\pset footer off
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1','alice@x.fr','{"display_name":"Alice"}'),
 ('00000000-0000-0000-0000-0000000000b2','bob@x.fr','{}');
-- ===== Alice =====
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false) \g /dev/null
\echo '--- A1 dive with country/species (ok), bad country (fail)'
insert into dives(id,started_at,duration_min,max_depth_m,site_name,country_code,species) values ('11111111-0000-0000-0000-000000000001','2026-08-16 07:30',62,26,'Shark Reef','EG','{"Mérou","Murène géante"}');
insert into dives(started_at,duration_min,max_depth_m,site_name,country_code) values ('2026-08-16 07:30',62,26,'x','egy');
select dive_number, site_name, country_code, species from dive_log;
\echo '--- A2 profile own dive ok'
insert into dive_profiles(dive_id, source, samples) values ('11111111-0000-0000-0000-000000000001','Garmin Descent (.fit)','[[0,0,27],[60,12.5,26.5],[120,26,26]]');
select dive_id is not null as has_profile, jsonb_array_length(samples) n from dive_profiles;
\echo '--- A3 validation request ok, forged signature fails, update denied'
insert into dive_validations(dive_id, token) values ('11111111-0000-0000-0000-000000000001','22222222-0000-0000-0000-000000000001');
insert into dive_validations(dive_id, signed_at, signer_name, signature_svg) values ('11111111-0000-0000-0000-000000000001', now(), 'Fake', 'M0 0 L10 10');
update dive_validations set signed_at = now();
insert into dive_validations(dive_id, token, expires_at) values ('11111111-0000-0000-0000-000000000001','22222222-0000-0000-0000-000000000009', now() + interval '1 year');
insert into documents(title,category,expires_on) values ('Licence','license',current_date+20),('Certif','medical',current_date+5),('Assurance','insurance',current_date),('Vieux','other',current_date-10),('Brevet','certification',null);
select count(*) as alice_docs from documents;
reset role;
-- expired request (setup as owner)
insert into dive_validations(dive_id, user_id, token, created_at, expires_at) values ('11111111-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000a1','22222222-0000-0000-0000-000000000002', now()-interval '10 days', now()-interval '3 days');
-- ===== Bob =====
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b2',false) \g /dev/null
\echo '--- B1 bob cannot see/insert on alice data'
select (select count(*) from dive_validations) validations, (select count(*) from dive_profiles) profiles;
insert into dive_profiles(dive_id, samples) values ('11111111-0000-0000-0000-000000000001','[]');
insert into dive_validations(dive_id) values ('11111111-0000-0000-0000-000000000001');
insert into documents(title,category,expires_on) values ('Bob licence','license',current_date+3);
reset role;
-- ===== Moniteur anonyme =====
set role anon; select set_config('request.jwt.claim.sub','',false) \g /dev/null
\echo '--- M1 anon reads request'
select status, diver_name, dive_number, site_name, country_code, max_depth_m from get_validation_request('22222222-0000-0000-0000-000000000001');
select count(*) as unknown_token_rows from get_validation_request('99999999-0000-0000-0000-000000000001');
\echo '--- M2 bad signature rejected, good one accepted, second refused, expired refused'
select sign_validation('22222222-0000-0000-0000-000000000001','Jean Moniteur','MF1','A-12','RAS','<script>alert(1)</script>');
select sign_validation('22222222-0000-0000-0000-000000000001','Jean Moniteur','MF1','A-12','Belle plongée','M10 10 L20 20 L30 15 M5 5 L6 6');
select sign_validation('22222222-0000-0000-0000-000000000001','Autre','E3','','','M1 1 L2 2 L3 3');
select sign_validation('22222222-0000-0000-0000-000000000002','Jean','MF1','','','M1 1 L2 2 L3 3');
select status, signer_name from get_validation_request('22222222-0000-0000-0000-000000000001');
\echo '--- M3 anon has no direct table access / no service functions'
select count(*) from dive_validations;
select * from due_document_reminders();
select delete_my_account();
reset role;
-- ===== Alice sees signature =====
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false) \g /dev/null
\echo '--- A4 alice sees signed validation; cannot run reminders fn'
select signer_name, signer_qualification, signer_comment, signature_svg from dive_validations where signed_at is not null;
select * from due_document_reminders();
update profiles set email_reminders = true;
reset role;
-- ===== service_role (Edge Function) =====
set role service_role;
\echo '--- S1 due reminders (expect alice d30,d7,d0 + bob d7)'
select kind, days_left, title, email from due_document_reminders() order by email, days_left;
insert into document_reminders(document_id, kind, expires_on) select document_id, kind, expires_on from due_document_reminders();
select count(*) as due_after_sending from due_document_reminders();
reset role;
\echo '--- S2 opt-out bob + renewing alice licence re-arms reminders'
update profiles set email_reminders = false where id = '00000000-0000-0000-0000-0000000000b2';
update documents set expires_on = current_date + 6 where title = 'Licence';
set role service_role;
select kind, days_left, title from due_document_reminders();
reset role;
-- ===== Bob deletes his account =====
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b2',false) \g /dev/null
\echo '--- B2 delete account'
select delete_my_account();
reset role;
select (select count(*) from auth.users where email='bob@x.fr') bob_users, (select count(*) from documents where title='Bob licence') bob_docs, (select count(*) from auth.users) users_left;
