-- Scénarios : tampons automatiques, numérotation, RLS entre deux comptes, Storage, privilèges.
\set ON_ERROR_STOP 0
\pset pager off
-- signup trigger
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1','alice@x.fr','{"display_name":"Alice"}'),
 ('00000000-0000-0000-0000-0000000000b2','bob@x.fr','{}');
select 'profiles+passports' t, (select count(*) from profiles) profiles, (select count(*) from passports) passports, (select display_name from profiles where id='00000000-0000-0000-0000-0000000000a1');

-- ===== Alice =====
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false);
insert into dives(id,started_at,duration_min,max_depth_m,site_name,location,technical) values
 ('11111111-0000-0000-0000-000000000001','2026-06-10 09:30',42,18.5,'Tombant de la Croix','Marseille','{"tank_type":"Acier 12 L","weight_kg":4}'),
 ('11111111-0000-0000-0000-000000000002','2026-06-08 14:00',55,32.0,'Épave du Liban','Marseille','{"weight_kg":2.5}'),
 ('11111111-0000-0000-0000-000000000003','2026-06-12 10:15',38,5.0,'Calanque de Sormiou','Marseille','{}');
select stamp_number, site_name, max_depth_m, ink, shape, rotation_deg from passport_stamps order by stamp_number;
select dive_number, site_name, started_at, photo_count from dive_log order by dive_number;
select total_dives, total_minutes, max_depth_m, record_site_name from dive_stats;
-- bad weight
insert into dives(started_at,duration_min,max_depth_m,site_name,technical) values ('2026-06-13 10:00',30,10,'X','{"weight_kg":"lourd"}');
insert into dives(started_at,duration_min,max_depth_m,site_name,technical) values ('2026-06-13 10:00',30,10,'X','{"weight_kg":55}');
-- forging a stamp / passport must fail
insert into passport_stamps(user_id,dive_id,stamp_number,dive_started_at,site_name,max_depth_m,duration_min,shape,ink) values ('00000000-0000-0000-0000-0000000000a1','11111111-0000-0000-0000-000000000001',99,now(),'fake',1,1,'round','teal');
update passports set last_stamp_number = 0;
-- update dive → stamp follows
update dives set site_name='Tombant de la Croix (Riou)', max_depth_m=45 where id='11111111-0000-0000-0000-000000000001';
select stamp_number, site_name, max_depth_m, ink from passport_stamps where dive_id='11111111-0000-0000-0000-000000000001';
-- delete dive → stamp removed, number not reused
delete from dives where id='11111111-0000-0000-0000-000000000003';
insert into dives(started_at,duration_min,max_depth_m,site_name) values ('2026-07-01 08:00',47,22.3,'Grand Congloué');
select stamp_number, site_name from passport_stamps order by stamp_number;
select passport_number like 'CP-%' ok, last_stamp_number from passports;
-- photos: storage path must be in own folder and dive must be own
insert into dive_photos(dive_id,storage_path) values ('11111111-0000-0000-0000-000000000002','00000000-0000-0000-0000-0000000000a1/11111111-0000-0000-0000-000000000002/p1.jpg');
insert into dive_photos(dive_id,storage_path) values ('11111111-0000-0000-0000-000000000002','00000000-0000-0000-0000-0000000000b2/evil.jpg');
select dive_number, photo_count, cover_path is not null has_cover from dive_log where id='11111111-0000-0000-0000-000000000002';
-- storage objects
insert into storage.objects(bucket_id,name) values ('documents','00000000-0000-0000-0000-0000000000a1/brevet.pdf');
insert into storage.objects(bucket_id,name) values ('documents','00000000-0000-0000-0000-0000000000b2/brevet.pdf');
insert into documents(title,category,expires_on,issued_on,storage_path,file_name,mime_type,size_bytes) values ('Certificat médical','medical','2027-01-01','2026-01-01','00000000-0000-0000-0000-0000000000a1/brevet.pdf','c.pdf','application/pdf',1000);
insert into documents(title,category) values ('Carte N2','card');
update profiles set display_name='Alice D.', certification_level='Niveau 2';
reset role;

-- ===== Bob =====
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b2',false);
select 'bob sees' t, (select count(*) from dives) dives, (select count(*) from dive_log) log, (select count(*) from dive_stats) stats, (select count(*) from passport_stamps) stamps, (select count(*) from documents) docs, (select count(*) from dive_photos) photos, (select count(*) from storage.objects) objects, (select count(*) from profiles) profiles, (select count(*) from passports) passports;
update dives set site_name='hacked' where id='11111111-0000-0000-0000-000000000002';
delete from dives where id='11111111-0000-0000-0000-000000000002';
insert into dives(user_id,started_at,duration_min,max_depth_m,site_name) values ('00000000-0000-0000-0000-0000000000a1','2026-06-13 10:00',30,10,'spoof');
insert into dive_photos(dive_id,storage_path) values ('11111111-0000-0000-0000-000000000002','00000000-0000-0000-0000-0000000000b2/x.jpg');
insert into dives(started_at,duration_min,max_depth_m,site_name) values ('2026-08-01 08:00',30,12,'Bob site');
select stamp_number from passport_stamps;
reset role;

-- ===== anon =====
set role anon; select set_config('request.jwt.claim.sub','',false);
select count(*) from dives;
reset role;
select 'alice site intact' t, site_name from dives where id='11111111-0000-0000-0000-000000000002';
