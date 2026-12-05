begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='lt_private' and c.relkind='r' and c.relrowsecurity),
  7::bigint, 'Les sept tables privées ont RLS'
);
select ok(
  (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT')
    and not has_table_privilege('authenticated', c.oid, 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'))
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname='public' and c.relkind='r'),
  'Toutes les tables applicatives publiques ont RLS, aucun accès anonyme ni écriture authentifiée'
);

set local role anon;
select throws_ok('select * from public.courses', '42501', null, 'Sans jeton, le parcours est inaccessible');
select throws_ok('select public.lt_agent_config(''SIM-A'')', '42501', null, 'Sans jeton, configuration agent inaccessible');
reset role;

set local role authenticated;
set local "request.jwt.claim.sub" = '10000000-0000-4000-8000-000000000001';
select results_eq('select id from public.courses order by id', $$values ('SIM-A'::text)$$, 'A ne voit que son cours actif');
select is((select count(*) from public.modules), 1::bigint, 'A ne voit pas les modules hors inscription');
select is((select count(*) from public.profiles), 1::bigint, 'A ne voit que son profil');
select is((select count(*) from public.activities), 3::bigint, 'A ne voit que les activités du cours autorisé');
select is((select count(*) from public.pedagogical_strategies), 1::bigint, 'A voit la stratégie liée à son cours');
select results_eq(
  'select id::text from public.conversations order by id',
  $$values ('20000000-0000-4000-8000-000000000001'::text)$$,
  'A ne voit que sa conversation'
);
select is((select count(*) from public.messages where id = '30000000-0000-4000-8000-000000000002'), 0::bigint, 'A ne voit pas le message de B, même par ID');
select is((select count(*) from public.learning_evidence), 1::bigint, 'A ne voit que sa propre preuve');
select is((select count(*) from public.competency_progress), 1::bigint, 'A ne voit que sa propre progression');
select is((select count(*) from public.feedbacks), 1::bigint, 'A ne voit que son propre retour');
select throws_ok($$update public.enrollments set role='admin'$$, '42501', null, 'Le rôle ne peut pas être modifié côté client');
select throws_ok($$update public.learning_evidence set status='reviewed'$$, '42501', null, 'Le client ne peut pas approuver une preuve');
select throws_ok($$delete from public.messages$$, '42501', null, 'Le client ne peut pas effacer un message');
select throws_ok($$select * from lt_private.knowledge_sources$$, '42501', null, 'Le registre privé est inaccessible');
select throws_ok($$select * from lt_private.tutor_requests$$, '42501', null, 'Les réservations privées sont inaccessibles');
select throws_ok($$select * from public.lt_agent_config('SIM-A')$$, '42501', null, 'Configuration agent service-only');
select throws_ok($$select public.lt_take_quota('10000000-0000-4000-8000-000000000001')$$, '42501', null, 'Quota service-only');
select throws_ok($$select * from public.lt_resolve_source('SIM-A', 'SIM-DOC','local-doc-a', repeat('a',64))$$, '42501', null, 'Résolution des citations service-only');
select throws_ok($$select * from public.lt_read_activity_objectives('SIM-A','M1')$$, '42501', null, 'Catalogue ACT service-only');

set local "request.jwt.claim.sub" = '10000000-0000-4000-8000-000000000002';
select is((select count(*) from public.courses), 2::bigint, 'B a deux inscriptions actives');
select is((select count(*) from public.conversations), 2::bigint, 'B voit uniquement ses conversations dans les deux cours');
select is((select count(*) from public.messages where id = '30000000-0000-4000-8000-000000000001'), 0::bigint, 'B ne voit pas le message de A');

set local "request.jwt.claim.sub" = '10000000-0000-4000-8000-000000000003';
select is((select count(*) from public.courses), 0::bigint, 'Le compte sans inscription ne voit aucun cours');
select is((select count(*) from public.modules), 0::bigint, 'Le compte sans inscription ne voit aucun module');

set local "request.jwt.claim.sub" = '10000000-0000-4000-8000-000000000004';
select is((select count(*) from public.courses), 1::bigint, 'Le formateur est inscrit');
select is((select count(*) from public.messages), 0::bigint, 'Le formateur ne voit aucun message de tiers');
select is((select count(*) from public.learning_evidence), 0::bigint, 'Le formateur ne voit aucune preuve de tiers');

reset role;
update public.enrollments set active=false
where course_id='SIM-A' and user_id='10000000-0000-4000-8000-000000000001';
set local role authenticated;
set local "request.jwt.claim.sub" = '10000000-0000-4000-8000-000000000001';
select is((select count(*) from public.courses), 0::bigint, 'La révocation retire le cours avec le même sujet JWT');
select is((select count(*) from public.conversations), 0::bigint, 'La révocation retire les conversations');
select is((select count(*) from public.messages), 0::bigint, 'La révocation retire les messages');
select is((select count(*) from public.learning_evidence), 0::bigint, 'La révocation retire les observations');
select is((select count(*) from public.competency_progress), 0::bigint, 'La révocation retire la progression');
select is((select count(*) from public.feedbacks), 0::bigint, 'La révocation retire les retours');

reset role;
select * from finish();
rollback;
