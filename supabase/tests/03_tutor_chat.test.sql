begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

create temporary table test_params (user_id uuid, request_id uuid, digest text, token uuid, conversation uuid);
insert into test_params values (
  '10000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001', repeat('a',64), null,
  '20000000-0000-4000-8000-000000000001'
);
grant select, update on test_params to service_role;

set local role authenticated;
select throws_ok($$
  select public.lt_chat_claim(null,null,'SIM-A','M1','F01',null,'')
$$, '42501', null, 'La réservation exige le rôle serveur');
select throws_ok($$
  select public.lt_chat_finish(null,null,'SIM-A','M1','F01',null,'',null,'essai','{}')
$$, '42501', null, 'La finalisation exige le rôle serveur');
select throws_ok($$
  select public.lt_enroll_invited(null,'SIM-A')
$$, '42501', null, 'L’inscription exige le rôle serveur');

reset role;
update lt_private.agents set enabled=false where course_id='SIM-A';
set local role service_role;
select is((select public.lt_chat_claim(user_id,request_id,'SIM-A','M1','F01',conversation,digest)->>'state' from test_params),
  'interdit', 'Agent désactivé avant toute réservation');
select is((select count(*) from lt_private.tutor_requests r join test_params p using(request_id)), 0::bigint,
  'Aucune réservation sur refus');
reset role;
update lt_private.agents set enabled=true where course_id='SIM-A';

set local role service_role;
update test_params set token=(public.lt_chat_claim(user_id,request_id,'SIM-A','M1','F01',conversation,digest)->>'token')::uuid;
select ok((select token is not null from test_params), 'Réservation récupérée');
select is((select public.lt_chat_claim(user_id,request_id,'SIM-A','M1','F01',conversation,digest)->>'state' from test_params),
  'en_cours', 'Le doublon ne reprend pas une réservation active');

select throws_ok($$
  select public.lt_chat_finish(user_id,request_id,'SIM-A','M1','F01',conversation,digest,token,'essai','{}') from test_params
$$, '23502', null, 'Une réponse invalide échoue sans écrire une demi-paire');
select is((select count(*) from public.messages m join test_params p on m.conversation_id=p.conversation),
  1::bigint, 'Seul le message initial demeure après l’échec transactionnel');
select public.lt_chat_release(user_id,request_id,token) from test_params;
update test_params set token=(public.lt_chat_claim(user_id,request_id,'SIM-A','M1','F01',conversation,digest)->>'token')::uuid;
select ok((select token is not null from test_params), 'Le même identifiant peut être repris après échec');

reset role;
update lt_private.tutor_requests set lease_until=clock_timestamp()-interval '1 second'
where request_id='60000000-0000-4000-8000-000000000001';
set local role service_role;
select is((select public.lt_chat_finish(user_id,request_id,'SIM-A','M1','F01',conversation,digest,token,'essai','{"reponse":"essai"}')->>'state' from test_params),
  'conflit', 'Une réservation expirée ne peut pas finaliser');
update test_params set token=(public.lt_chat_claim(user_id,request_id,'SIM-A','M1','F01',conversation,digest)->>'token')::uuid;
select ok((select token is not null from test_params), 'Récupération après expiration');

reset role;
update public.enrollments set active=false
where course_id='SIM-A' and user_id='10000000-0000-4000-8000-000000000001';
set local role service_role;
select is((select public.lt_chat_finish(user_id,request_id,'SIM-A','M1','F01',conversation,digest,token,'essai','{"reponse":"essai"}')->>'state' from test_params),
  'interdit', 'Une révocation entre réservation et finalisation interdit l’écriture');
select is((select count(*) from public.messages m join test_params p on m.conversation_id=p.conversation),
  1::bigint, 'Aucune écriture après révocation');

reset role;
select * from finish();
rollback;
