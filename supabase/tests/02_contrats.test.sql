begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

set local role service_role;
select is((select count(*) from public.lt_agent_config('SIM-A')), 0::bigint, 'Agent désactivé même pour le rôle serveur');
select is((select count(*) from public.lt_resolve_source('SIM-A','SIM-DOC','local-doc-a',repeat('a',64))), 1::bigint, 'Une référence approuvée et concordante est résolue');
select is((select count(*) from public.lt_resolve_source('SIM-B','SIM-DOC','local-doc-a',repeat('a',64))), 0::bigint, 'Même ID de document dans un autre cours, aucune fuite');
select is((select count(*) from public.lt_resolve_source('SIM-A','SIM-DOC','local-doc-a',repeat('b',64))), 0::bigint, 'Empreinte divergente rejetée');
select is((select count(*) from public.lt_resolve_source('SIM-A','SIM-CANDIDAT','local-candidate',repeat('b',64))), 0::bigint, 'Candidat exclu');
select is((select count(*) from public.lt_resolve_source('SIM-A','SIM-RESERVE','local-reserved',repeat('c',64))), 0::bigint, 'Réserve exclue');
select is((select count(*) from public.lt_resolve_source('SIM-INACTIF','SIM-DOC','local-doc-off',repeat('e',64))), 0::bigint, 'Cours désactivé exclu');
select results_eq(
  $$select activity_id, objective from public.lt_read_activity_objectives('SIM-A','M1')$$,
  $$values ('ACT1'::text,'Classer trois cartes fictives.'::text), ('ACT2',null), ('ACT3',null)$$,
  'Catalogue complet, objectif candidat ou désaccord d’empreinte masqués'
);
select is((select count(*) from public.lt_read_activity_objectives('SIM-B','M1') where objective is null), 1::bigint, 'Lacune documentaire matérialisée sans objectif inventé');
select is((select count(*) from public.lt_read_activity_objectives('SIM-A','M2')), 0::bigint, 'Module absent sans données');
select is(
  (select count(*) from generate_series(1,11) where public.lt_take_quota('10000000-0000-4000-8000-000000000001')),
  10::bigint, 'Quota local, la onzième prise est refusée'
);
insert into lt_private.tutor_requests (user_id, request_id, course_id, payload_sha256)
values ('10000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','SIM-A',repeat('a',64));
select throws_ok(
  $$insert into lt_private.tutor_requests (user_id, request_id, course_id, payload_sha256)
    values ('10000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','SIM-A',repeat('b',64))$$,
  '23505', null, 'Une seule réservation par utilisateur et request_id'
);
select lives_ok(
  $$insert into lt_private.tutor_requests (user_id, request_id, course_id, payload_sha256)
    values ('10000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000001','SIM-B',repeat('b',64))$$,
  'Deux utilisateurs peuvent utiliser le même request_id'
);
select throws_ok(
  $$insert into public.messages (conversation_id, course_id, user_id, role, content)
    values ('20000000-0000-4000-8000-000000000001','SIM-A','10000000-0000-4000-8000-000000000002','assistant','fictif')$$,
  '23503', null, 'La contrainte composite bloque un message rattaché au mauvais propriétaire'
);

reset role;
select * from finish();
rollback;
