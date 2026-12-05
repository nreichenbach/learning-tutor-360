-- Exemples exclusivement fictifs. Les comptes sont réservés au banc local.
begin;

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token,
  email_change_token_new, email_change, created_at, updated_at
)
select '00000000-0000-0000-0000-000000000000', person.id, 'authenticated',
  'authenticated', person.email,
  extensions.crypt('exemple-local-08b', extensions.gen_salt('bf')),
  now(), '{"provider":"email","providers":["email"]}', '{}', '', '', '', '', now(), now()
from (values
  ('10000000-0000-4000-8000-000000000001'::uuid, 'a@example.invalid'),
  ('10000000-0000-4000-8000-000000000002'::uuid, 'b@example.invalid'),
  ('10000000-0000-4000-8000-000000000003'::uuid, 'sans-inscription@example.invalid'),
  ('10000000-0000-4000-8000-000000000004'::uuid, 'formateur@example.invalid')
) as person(id, email);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
select gen_random_uuid(), id, id::text, 'email',
  jsonb_build_object('sub', id, 'email', email, 'email_verified', true), now(), now()
from auth.users where email in ('a@example.invalid', 'b@example.invalid', 'sans-inscription@example.invalid', 'formateur@example.invalid');

insert into public.organizations (id, name) values ('SIM-ORG', 'Organisation fictive');
insert into public.courses (id, organization_id, title, active, version) values
  ('SIM-A', 'SIM-ORG', 'Atelier fictif de classement', true, 'fixture'),
  ('SIM-B', 'SIM-ORG', 'Atelier fictif de lecture', true, 'fixture'),
  ('SIM-INACTIF', 'SIM-ORG', 'Atelier fictif désactivé', false, 'fixture');
insert into public.profiles (id, display_name) values
  ('10000000-0000-4000-8000-000000000001', 'Personne A'),
  ('10000000-0000-4000-8000-000000000002', 'Personne B'),
  ('10000000-0000-4000-8000-000000000003', 'Personne sans inscription'),
  ('10000000-0000-4000-8000-000000000004', 'Formateur fictif');
insert into public.enrollments (course_id, user_id, role) values
  ('SIM-A', '10000000-0000-4000-8000-000000000001', 'learner'),
  ('SIM-A', '10000000-0000-4000-8000-000000000002', 'learner'),
  ('SIM-A', '10000000-0000-4000-8000-000000000004', 'trainer'),
  ('SIM-B', '10000000-0000-4000-8000-000000000002', 'learner'),
  ('SIM-INACTIF', '10000000-0000-4000-8000-000000000001', 'learner');
insert into public.modules (course_id, id, position, title, minutes, modality, objective, source)
select id, 'M1', 1, title, 45, 'atelier', 'Expliquer une opération fictive.', '{}' from public.courses;
insert into public.competencies (course_id, id, level, label, indicators, source)
select id, 'X1', 1, 'Décrire une opération fictive', 'Donner un exemple observable', '{}' from public.courses;
insert into public.learning_objectives (course_id, module_id, id, label)
select id, 'M1', 'OBJ1', 'Présenter une méthode fictive.' from public.courses;
insert into public.activities (course_id, id, module_id, title, source_ref) values
  ('SIM-A', 'ACT1', 'M1', 'Trier des cartes imaginaires', 'SIM-DOC'),
  ('SIM-A', 'ACT2', 'M1', 'Comparer des cartes imaginaires', 'SIM-CANDIDAT'),
  ('SIM-A', 'ACT3', 'M1', 'Décrire une carte imaginaire', 'SIM-DOC'),
  ('SIM-B', 'ACT1', 'M1', 'Lire des cartes imaginaires', 'SIM-DOC');
insert into public.pedagogical_strategies (id, name, config) values ('SP01', 'Explication avec exemple', '{}');
insert into public.competency_strategies values ('SIM-A', 'X1', 'SP01');

insert into public.conversations (id, course_id, user_id, module_id, mode) values
  ('20000000-0000-4000-8000-000000000001', 'SIM-A', '10000000-0000-4000-8000-000000000001', 'M1', 'F01'),
  ('20000000-0000-4000-8000-000000000002', 'SIM-A', '10000000-0000-4000-8000-000000000002', 'M1', 'F01'),
  ('20000000-0000-4000-8000-000000000003', 'SIM-B', '10000000-0000-4000-8000-000000000002', 'M1', 'F03');
insert into public.messages (id, conversation_id, course_id, user_id, role, content)
select replace(id::text, '20000000-', '30000000-')::uuid, id, course_id, user_id, 'user', 'Production intégralement fictive.'
from public.conversations;
insert into public.learning_evidence (id, course_id, user_id, competency_id, message_id, observation, criterion, assistance)
select replace(id::text, '30000000-', '40000000-')::uuid, course_id, user_id, 'X1', id,
  'Exemple fourni.', 'L’exemple est observable.', 'indice' from public.messages;
insert into public.competency_progress (course_id, user_id, competency_id, status)
select course_id, user_id, competency_id, 'in_progress' from public.learning_evidence;
insert into public.feedbacks (course_id, user_id, evidence_id, content)
select course_id, user_id, id, 'Précisez votre exemple.' from public.learning_evidence;

insert into lt_private.agents (course_id, version, instructions, strategy_config, enabled)
values ('SIM-A', 'fixture', 'Texte de configuration fictif.', '{}', false);
insert into lt_private.knowledge_sources
  (course_id, id, access, title, source, location, status, approved, file_id, sha256)
values
  ('SIM-A','SIM-DOC','participant','Cartes fictives','Fixture','Section 1','reviewed',true,'local-doc-a',repeat('a',64)),
  ('SIM-A','SIM-CANDIDAT','participant','Fiche candidate fictive','Fixture','Section 1','candidate',false,'local-candidate',repeat('b',64)),
  ('SIM-A','SIM-RESERVE','reserve','Fiche réservée fictive','Fixture','Section 1','reviewed',false,'local-reserved',repeat('c',64)),
  ('SIM-B','SIM-DOC','participant','Lecture fictive','Fixture','Section 1','reviewed',true,'local-doc-b',repeat('d',64)),
  ('SIM-INACTIF','SIM-DOC','participant','Fiche désactivée','Fixture','Section 1','reviewed',true,'local-doc-off',repeat('e',64));

insert into lt_private.activity_objectives (course_id, activity_id, document_id, sha256, objective)
values
  ('SIM-A','ACT1','SIM-DOC',repeat('a',64),'Classer trois cartes fictives.'),
  ('SIM-A','ACT2','SIM-CANDIDAT',repeat('b',64),'Ce texte candidat reste privé.'),
  ('SIM-A','ACT3','SIM-DOC',repeat('f',64),'Cette empreinte divergente invalide l’objectif.');

commit;
