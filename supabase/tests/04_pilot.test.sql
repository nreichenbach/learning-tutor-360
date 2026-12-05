begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(14);

insert into public.courses (id,organization_id,title,active,version)
select 'DEMO-PILOTE', organization_id, 'Banc fictif', true, 'audit' from public.courses where id='SIM-A';
insert into public.modules (course_id,id,position,title,minutes,modality,objective,source)
values ('DEMO-PILOTE','M1',1,'Atelier fictif',40,'atelier','Objectif fictif','{}');
insert into public.enrollments (course_id,user_id,role)
values ('DEMO-PILOTE','10000000-0000-4000-8000-000000000001','learner');
insert into lt_private.agents (course_id,version,instructions,strategy_config,vector_store_id,enabled)
values ('DEMO-PILOTE','test','Instructions fictives',
 '{"modes":{"F01":["SP01"]},"strategies":[{"id":"SP01","nom":"Exemple fictif"}]}','vs_fixture',true);
insert into lt_private.pilot_courses (course_id,agent_version,policy_version)
values ('DEMO-PILOTE','test','conditions-1');
insert into lt_private.knowledge_sources (course_id,id,access,title,source,location,status,approved,file_id,sha256)
values ('DEMO-PILOTE','DOC-FICTIF','participant','Document fictif','Fixture','Section 1','reviewed',true,'file-fixture',repeat('a',64)),
       ('DEMO-PILOTE','DOC-CANDIDAT','participant','Candidat fictif','Fixture','Section 1','candidate',false,'file-excluded',repeat('b',64));

create temp table request_fixture (user_id uuid, request_id uuid, hash text, token uuid);
insert into request_fixture values ('10000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000001',repeat('f',64),null);
grant select,update on request_fixture to service_role;

set local role authenticated;
select throws_ok($$select * from public.lt_pilot_source('DEMO-PILOTE','file-fixture')$$,
 '42501',null,'Le client ne peut pas consulter le registre privé');
reset role;

set local role service_role;
select is((select public.lt_chat_claim(user_id,request_id,'DEMO-PILOTE','M1','F01',null,hash)->>'state' from request_fixture),
 'interdit','Le pilote est fermé par défaut');
reset role;
update lt_private.pilot_courses set enabled=true where course_id='DEMO-PILOTE';
set local role service_role;
select is((select public.lt_chat_claim(user_id,request_id,'DEMO-PILOTE','M1','F01',null,hash)->>'state' from request_fixture),
 'interdit','L’autorisation individuelle est requise');
reset role;
insert into lt_private.pilot_permissions (course_id,user_id,policy_version)
select 'DEMO-PILOTE',user_id,'ancienne-version' from request_fixture;
set local role service_role;
select is((select public.lt_chat_claim(user_id,request_id,'DEMO-PILOTE','M1','F01',null,hash)->>'state' from request_fixture),
 'interdit','L’autorisation d’une autre version ne suffit pas');
reset role;
insert into lt_private.pilot_permissions (course_id,user_id,policy_version)
select 'DEMO-PILOTE',user_id,'conditions-1' from request_fixture;
set local role service_role;
update request_fixture set token=(public.lt_chat_claim(user_id,request_id,'DEMO-PILOTE','M1','F01',null,hash)->>'token')::uuid;
select ok((select token is not null from request_fixture),'Une réservation autorisée est créée');
select is((select public.lt_pilot_context(user_id,'DEMO-PILOTE','M1','F01',null,request_id,token)->>'vector_store_id' from request_fixture),
 'vs_fixture','L’index est résolu par le serveur');
select ok((select public.lt_pilot_context(user_id,'DEMO-PILOTE','M1','F01',null,request_id,gen_random_uuid()) from request_fixture) is null,
 'La lecture de contexte exige le jeton de réservation');
select is((select count(*) from public.lt_pilot_source('DEMO-PILOTE','file-fixture')),1::bigint,
 'La référence approuvée est résolue');
select is((select count(*) from public.lt_pilot_source('DEMO-PILOTE','file-excluded')),0::bigint,
 'La fiche candidate est exclue');
select is((select count(*) from public.lt_pilot_source('SIM-A','file-fixture')),0::bigint,
 'La relation cours et fichier est contrôlée');
select is((select public.lt_chat_finish(user_id,request_id,'DEMO-PILOTE','M1','F01',null,hash,token,'Message fictif','{"reponse":"Réponse fictive"}')
 ->'response'->>'simulation' from request_fixture),'false','La réponse autorisée est marquée pilote');
select is((select public.lt_chat_claim(user_id,request_id,'DEMO-PILOTE','M1','F01',null,hash)->>'state' from request_fixture),
 'termine','Le rejeu reste idempotent');
reset role;
update lt_private.pilot_permissions set revoked_at=now() where course_id='DEMO-PILOTE' and policy_version='conditions-1';
set local role service_role;
select is((select public.lt_chat_claim(user_id,request_id,'DEMO-PILOTE','M1','F01',null,hash)->>'state' from request_fixture),
 'interdit','Une révocation bloque même le rejeu');
select is((select count(*) from public.messages where course_id='DEMO-PILOTE'),2::bigint,
 'Une seule paire de messages est conservée');
reset role;
select * from finish();
rollback;
