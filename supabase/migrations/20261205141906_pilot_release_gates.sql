begin;

create table lt_private.pilot_courses (
  course_id text primary key references public.courses on delete cascade,
  agent_version text not null,
  policy_version text not null check (length(btrim(policy_version)) > 0),
  enabled boolean not null default false,
  foreign key (course_id, agent_version) references lt_private.agents on delete cascade
);

create table lt_private.pilot_permissions (
  course_id text not null references lt_private.pilot_courses on delete cascade,
  user_id uuid not null,
  policy_version text not null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (course_id,user_id,policy_version),
  foreign key (course_id,user_id) references public.enrollments on delete cascade
);

alter table lt_private.pilot_courses enable row level security;
alter table lt_private.pilot_permissions enable row level security;
revoke all on lt_private.pilot_courses, lt_private.pilot_permissions from public, anon, authenticated;
grant select on lt_private.pilot_courses, lt_private.pilot_permissions to service_role;
-- PostgreSQL exige un droit UPDATE de colonne pour les verrous FOR SHARE.
-- Le schéma privé n’est pas exposé par PostgREST.
grant update (course_id) on lt_private.pilot_courses to service_role;
grant update (course_id) on lt_private.pilot_permissions to service_role;
create index pilot_permissions_user_idx on lt_private.pilot_permissions (user_id);
create index knowledge_sources_course_file_idx on lt_private.knowledge_sources (course_id,file_id)
  where approved and access='participant' and file_id is not null;

create or replace function lt_private.lt_chat_gate(
  p_user uuid, p_course text, p_module text, p_mode text, p_conversation uuid
) returns text
language plpgsql security invoker set search_path = ''
as $$
begin
  perform 1 from public.enrollments e
  join public.courses c on c.id=e.course_id
  where e.user_id=p_user and e.course_id=p_course and e.active and e.role='learner' and c.active
  for share of e,c;
  if not found then return 'interdit'; end if;

  if exists (select 1 from public.courses where id=p_course and version='fixture') then
    perform 1 from lt_private.agents
      where course_id=p_course and version='fixture' and enabled for share;
  else
    perform 1 from lt_private.pilot_courses p
    join lt_private.agents a on a.course_id=p.course_id and a.version=p.agent_version
    join lt_private.pilot_permissions s on s.course_id=p.course_id and s.policy_version=p.policy_version
    where p.course_id=p_course and p.enabled and a.enabled and a.vector_store_id is not null
      and s.user_id=p_user and s.revoked_at is null
    for share of p,a,s;
  end if;
  if not found then return 'interdit'; end if;

  perform 1 from public.modules where course_id=p_course and id=p_module for share;
  if not found or p_mode not in ('F01','F02','F03','F04','F05','F06') then return 'contexte_invalide'; end if;
  if p_conversation is not null then
    perform 1 from public.conversations
      where id=p_conversation and course_id=p_course and user_id=p_user and module_id=p_module and mode=p_mode
      for share;
    if not found then return 'interdit'; end if;
  end if;
  return 'autorise';
end;
$$;

create function public.lt_pilot_context(
  p_user uuid, p_course text, p_module text, p_mode text,
  p_conversation uuid, p_request uuid, p_token uuid
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare result jsonb;
begin
  if lt_private.lt_chat_gate(p_user,p_course,p_module,p_mode,p_conversation) <> 'autorise' then return null; end if;
  perform 1 from lt_private.tutor_requests
    where user_id=p_user and request_id=p_request and course_id=p_course
      and claim_token=p_token and response is null and lease_until > clock_timestamp();
  if not found then return null; end if;

  select jsonb_build_object(
    'instructions',a.instructions,'strategy_config',a.strategy_config,'vector_store_id',a.vector_store_id,
    'history',coalesce((
      select jsonb_agg(jsonb_build_object('role',h.role,'content',h.content) order by h.created_at,h.id)
      from (select id,role,left(content,1000) as content,created_at from public.messages
        where course_id=p_course and user_id=p_user and conversation_id=p_conversation
        order by created_at desc,id desc limit 6) h
    ),'[]'::jsonb)
  ) into result
  from lt_private.pilot_courses p
  join lt_private.agents a on a.course_id=p.course_id and a.version=p.agent_version
  join public.courses c on c.id=p.course_id
  where p.course_id=p_course and p.enabled and c.active and c.version<>'fixture' and a.enabled
    and a.vector_store_id is not null;
  return result;
end;
$$;

create function public.lt_pilot_source(p_course text,p_file text)
returns table(id text,title text,location text)
language sql stable security invoker set search_path = ''
as $$
  select s.id,s.title,s.location from lt_private.knowledge_sources s
  join lt_private.pilot_courses p on p.course_id=s.course_id and p.enabled
  join public.courses c on c.id=p.course_id and c.active and c.version<>'fixture'
  where s.course_id=p_course and s.file_id=p_file and s.access='participant' and s.approved
    and s.sha256 ~ '^[a-f0-9A-F]{64}$'
$$;

revoke all on function public.lt_pilot_context(uuid,text,text,text,uuid,uuid,uuid),
  public.lt_pilot_source(text,text) from public,anon,authenticated;
grant execute on function public.lt_pilot_context(uuid,text,text,text,uuid,uuid,uuid),
  public.lt_pilot_source(text,text) to service_role;

create or replace function public.lt_chat_finish(
  p_user uuid, p_request uuid, p_course text, p_module text,
  p_mode text, p_conversation uuid, p_hash text, p_token uuid,
  p_message text, p_reply jsonb
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  gate text;
  thread_id uuid := p_conversation;
  result jsonb;
begin
  gate := lt_private.lt_chat_gate(p_user,p_course,p_module,p_mode,p_conversation);
  if gate <> 'autorise' then return jsonb_build_object('state',gate); end if;

  perform 1 from lt_private.tutor_requests
    where user_id=p_user and request_id=p_request and course_id=p_course
      and payload_sha256=p_hash and claim_token=p_token and response is null
      and lease_until > clock_timestamp()
    for update;
  if not found then return '{"state":"conflit"}'; end if;

  if thread_id is null then
    insert into public.conversations (course_id,user_id,module_id,mode)
      values (p_course,p_user,p_module,p_mode) returning id into thread_id;
  end if;
  insert into public.messages (conversation_id,course_id,user_id,role,content)
    values (thread_id,p_course,p_user,'user',p_message),
           (thread_id,p_course,p_user,'assistant',p_reply->>'reponse');
  result := jsonb_build_object('conversation_id',thread_id,'request_id',p_request,
    'simulation',(select version='fixture' from public.courses where id=p_course),'reply',p_reply);
  update lt_private.tutor_requests set response=result,claim_token=null,lease_until=null
    where user_id=p_user and request_id=p_request;
  return jsonb_build_object('state','termine','response',result);
end;
$$;

commit;
