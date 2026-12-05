begin;

alter table lt_private.tutor_requests
  add column claim_token uuid,
  add column lease_until timestamptz,
  add column response jsonb,
  add constraint tutor_requests_claim_pair check ((claim_token is null) = (lease_until is null)),
  add constraint tutor_requests_ready check (response is null or claim_token is null);

grant update (claim_token, lease_until, response) on lt_private.tutor_requests to service_role;

create function lt_private.lt_chat_gate(
  p_user uuid, p_course text, p_module text, p_mode text, p_conversation uuid
) returns text
language plpgsql security invoker set search_path = ''
as $$
begin
  -- Ce lot utilise exclusivement la configuration et les cours des fixtures.
  perform 1 from public.enrollments e
  join public.courses c on c.id=e.course_id
  join lt_private.agents a on a.course_id=c.id and a.version='fixture' and a.enabled
  where e.user_id=p_user and e.course_id=p_course and e.active and e.role='learner'
    and c.active and c.version='fixture'
  for share of e,c,a;
  if not found then return 'interdit'; end if;

  perform 1 from public.modules where course_id=p_course and id=p_module for share;
  if not found or p_mode not in ('F01','F02','F03','F04','F05','F06') then
    return 'contexte_invalide';
  end if;

  if p_conversation is not null then
    perform 1 from public.conversations
      where id=p_conversation and course_id=p_course and user_id=p_user
        and module_id=p_module and mode=p_mode
      for share;
    if not found then return 'interdit'; end if;
  end if;
  return 'autorise';
end;
$$;

create function public.lt_chat_claim(
  p_user uuid, p_request uuid, p_course text, p_module text,
  p_mode text, p_conversation uuid, p_hash text
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  gate text;
  previous lt_private.tutor_requests%rowtype;
  token uuid := gen_random_uuid();
begin
  gate := lt_private.lt_chat_gate(p_user,p_course,p_module,p_mode,p_conversation);
  if gate <> 'autorise' then return jsonb_build_object('state',gate); end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user::text || ':' || p_request::text, 0));
  select * into previous from lt_private.tutor_requests
    where user_id=p_user and request_id=p_request for update;
  if found then
    if previous.payload_sha256 <> p_hash or previous.course_id <> p_course then
      return '{"state":"conflit"}';
    end if;
    if previous.response is not null then
      return jsonb_build_object('state','termine','response',previous.response);
    end if;
    if previous.lease_until > clock_timestamp() then return '{"state":"en_cours"}'; end if;
  end if;
  if not public.lt_take_quota(p_user) then return '{"state":"quota"}'; end if;

  insert into lt_private.tutor_requests (user_id,request_id,course_id,payload_sha256,claim_token,lease_until)
    values (p_user,p_request,p_course,p_hash,token,clock_timestamp()+interval '30 seconds')
  on conflict (user_id,request_id) do update
    set claim_token=excluded.claim_token, lease_until=excluded.lease_until;
  return jsonb_build_object('state','reserve','token',token);
end;
$$;

create function public.lt_chat_finish(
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
    'simulation',true,'reply',p_reply);
  update lt_private.tutor_requests set response=result,claim_token=null,lease_until=null
    where user_id=p_user and request_id=p_request;
  return jsonb_build_object('state','termine','response',result);
end;
$$;

create function public.lt_chat_release(p_user uuid, p_request uuid, p_token uuid)
returns void
language sql security invoker set search_path = ''
as $$
  update lt_private.tutor_requests set claim_token=null, lease_until=null
  where user_id=p_user and request_id=p_request and claim_token=p_token and response is null
$$;

create function public.lt_enroll_invited(p_user uuid, p_course text)
returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  perform 1 from public.courses where id=p_course and active and version='fixture';
  if not found then raise exception 'Cours de simulation indisponible'; end if;
  insert into public.profiles (id,display_name) values (p_user,'Participant invité')
    on conflict (id) do nothing;
  insert into public.enrollments (user_id,course_id,role,active)
    values (p_user,p_course,'learner',true) on conflict (course_id,user_id) do nothing;
end;
$$;

revoke all on function
  lt_private.lt_chat_gate(uuid,text,text,text,uuid),
  public.lt_chat_claim(uuid,uuid,text,text,text,uuid,text),
  public.lt_chat_finish(uuid,uuid,text,text,text,uuid,text,uuid,text,jsonb),
  public.lt_chat_release(uuid,uuid,uuid), public.lt_enroll_invited(uuid,text)
from public, anon, authenticated;
grant execute on function
  lt_private.lt_chat_gate(uuid,text,text,text,uuid),
  public.lt_chat_claim(uuid,uuid,text,text,text,uuid,text),
  public.lt_chat_finish(uuid,uuid,text,text,text,uuid,text,uuid,text,jsonb),
  public.lt_chat_release(uuid,uuid,uuid), public.lt_enroll_invited(uuid,text)
to service_role;

commit;
