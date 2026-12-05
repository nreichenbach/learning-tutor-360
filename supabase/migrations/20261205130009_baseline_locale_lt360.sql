-- Baseline de structure LT360-06. Réservée aux bases locales neuves.
begin;
create schema lt_private;
revoke all on schema lt_private from public, anon, authenticated;
 grant usage on schema lt_private to service_role;
create table public.organizations(id text primary key, name text not null);
create table public.profiles(id uuid primary key references auth.users(id) on delete cascade, display_name text check(length(display_name)<=100), created_at timestamptz not null default now());
create table public.courses(id text primary key, organization_id text not null references public.organizations, title text not null, active boolean not null default false, version text not null);
create table public.enrollments(course_id text references public.courses on delete cascade, user_id uuid references public.profiles on delete cascade, role text not null check(role in ('learner','trainer','admin')), active boolean not null default true, primary key(course_id,user_id));
create table public.modules(course_id text references public.courses on delete cascade, id text, position integer not null check(position>0), title text not null, minutes integer not null check(minutes>0), modality text not null, objective text not null, source jsonb not null, primary key(course_id,id), unique(course_id,position));
create table public.competencies(course_id text references public.courses on delete cascade,id text, source_id text, level integer not null check(level=1), label text not null, indicators text not null, source jsonb not null, primary key(course_id,id));
create table public.learning_objectives(course_id text, module_id text, id text, label text not null, primary key(course_id,id), foreign key(course_id,module_id) references public.modules);
create table public.activities(course_id text, id text, module_id text not null, title text not null, source_ref text not null, primary key(course_id,id), foreign key(course_id,module_id) references public.modules);
create table public.pedagogical_strategies(id text primary key, name text not null, config jsonb not null);
create table public.competency_strategies(course_id text, competency_id text, strategy_id text references public.pedagogical_strategies, primary key(course_id,competency_id,strategy_id), foreign key(course_id,competency_id) references public.competencies);
create table lt_private.agents(course_id text references public.courses, version text, instructions text not null, strategy_config jsonb not null, vector_store_id text, enabled boolean not null default false, primary key(course_id,version));
create table lt_private.knowledge_sources(course_id text references public.courses,id text, access text not null check(access in ('participant','reserve')), title text not null, source text not null, location text not null, status text not null, approved boolean not null default false, file_id text, sha256 text not null, primary key(course_id,id), check(access='participant' or not approved));
create table public.conversations(id uuid primary key default gen_random_uuid(), course_id text not null, user_id uuid not null, module_id text not null, mode text not null check(mode in ('F01','F02','F03','F04','F05','F06')), created_at timestamptz not null default now(), unique(id,course_id,user_id), foreign key(course_id,user_id) references public.enrollments on delete cascade, foreign key(course_id,module_id) references public.modules);
create table public.messages(id uuid primary key default gen_random_uuid(), conversation_id uuid not null, course_id text not null,user_id uuid not null, role text not null check(role in ('user','assistant')), content text not null check(length(content) between 1 and 20000), created_at timestamptz not null default now(), foreign key(conversation_id,course_id,user_id) references public.conversations(id,course_id,user_id) on delete cascade, unique(id,course_id,user_id));
create table public.learning_evidence(id uuid primary key default gen_random_uuid(),course_id text not null,user_id uuid not null,competency_id text not null,message_id uuid not null, observation text not null, criterion text not null, assistance text not null, status text not null default 'candidate' check(status in ('candidate','reviewed','rejected')), created_at timestamptz not null default now(), foreign key(course_id,user_id) references public.enrollments on delete cascade, foreign key(course_id,competency_id) references public.competencies, foreign key(message_id,course_id,user_id) references public.messages(id,course_id,user_id) on delete cascade, unique(id,course_id,user_id));
create table public.competency_progress(course_id text,user_id uuid,competency_id text, status text not null check(status in ('not_observed','in_progress','observed')), updated_at timestamptz not null default now(), primary key(course_id,user_id,competency_id), foreign key(course_id,user_id) references public.enrollments on delete cascade, foreign key(course_id,competency_id) references public.competencies);
create table public.feedbacks(id uuid primary key default gen_random_uuid(),course_id text not null,user_id uuid not null,evidence_id uuid not null, content text not null, created_at timestamptz not null default now(), foreign key(evidence_id,course_id,user_id) references public.learning_evidence(id,course_id,user_id) on delete cascade);
create table lt_private.request_limits(user_id uuid references auth.users on delete cascade, bucket timestamptz, requests integer not null default 1 check(requests>0), primary key(user_id,bucket));
create index enrollment_user on public.enrollments(user_id,course_id) where active;
create index conversations_owner on public.conversations(user_id,course_id);
create index messages_thread on public.messages(conversation_id,created_at);
create index evidence_owner on public.learning_evidence(user_id,course_id);
-- No client writes. Enrollment and all observations are controlled by trusted backend/admin.
do $$ declare t text; begin foreach t in array array['organizations','profiles','courses','enrollments','modules','competencies','learning_objectives','activities','pedagogical_strategies','competency_strategies','conversations','messages','learning_evidence','competency_progress','feedbacks'] loop
execute format('alter table public.%I enable row level security',t);
execute format('revoke all on public.%I from public, anon, authenticated',t);
execute format('grant select on public.%I to authenticated',t);
execute format('grant all on public.%I to service_role',t);
end loop; end $$;
alter table lt_private.agents enable row level security;
alter table lt_private.knowledge_sources enable row level security;
alter table lt_private.request_limits enable row level security;
revoke all on all tables in schema lt_private from public, anon, authenticated;
grant all on all tables in schema lt_private to service_role;
create policy own_profile on public.profiles for select to authenticated using(id=(select auth.uid()));
create policy own_enrollment on public.enrollments for select to authenticated using(user_id=(select auth.uid()) and active);
create policy enrolled_course on public.courses for select to authenticated using(active and exists(select 1 from public.enrollments e where e.course_id=courses.id and e.user_id=(select auth.uid()) and e.active));
create policy enrolled_org on public.organizations for select to authenticated using(exists(select 1 from public.courses c where c.organization_id=organizations.id));
do $$ declare t text; begin foreach t in array array['modules','competencies','learning_objectives','activities','competency_strategies'] loop
execute format('create policy enrolled_read on public.%I for select to authenticated using(exists(select 1 from public.courses c where c.id=%I.course_id))',t,t);
end loop; end $$;
create policy enrolled_strategies on public.pedagogical_strategies for select to authenticated using(exists(select 1 from public.competency_strategies cs where cs.strategy_id=pedagogical_strategies.id));
do $$ declare t text; begin foreach t in array array['conversations','messages','learning_evidence','competency_progress','feedbacks'] loop
execute format('create policy owner_read on public.%I for select to authenticated using(user_id=(select auth.uid()) and exists(select 1 from public.courses c where c.id=%I.course_id))',t,t);
end loop; end $$;
-- No exposure of private schema via Data API. Backend must use restricted direct DB connection or service-only RPC.
-- RPC invoker: service role only; no SECURITY DEFINER.
create function public.lt_agent_config(p_course text) returns table(version text,instructions text,strategy_config jsonb,vector_store_id text) language sql security invoker set search_path='' as $$ select a.version,a.instructions,a.strategy_config,a.vector_store_id from lt_private.agents a join public.courses c on c.id=a.course_id where a.course_id=p_course and a.enabled and c.active and a.vector_store_id is not null order by a.version desc limit 1 $$;
revoke all on function public.lt_agent_config(text) from public,anon,authenticated;
grant execute on function public.lt_agent_config(text) to service_role;
create function public.lt_take_quota(p_user uuid) returns boolean language plpgsql security invoker set search_path='' as $$ declare n integer; begin insert into lt_private.request_limits(user_id,bucket) values(p_user,date_trunc('minute',now())) on conflict(user_id,bucket) do update set requests=lt_private.request_limits.requests+1 returning requests into n; return n<=10; end $$;
revoke all on function public.lt_take_quota(uuid) from public,anon,authenticated;
grant execute on function public.lt_take_quota(uuid) to service_role;
commit;
