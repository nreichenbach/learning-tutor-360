begin;

create table lt_private.activity_objectives (
  course_id text not null,
  activity_id text not null,
  document_id text not null,
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  objective text not null check (length(btrim(objective)) between 1 and 2000),
  primary key (course_id, activity_id),
  foreign key (course_id, activity_id) references public.activities on delete cascade,
  foreign key (course_id, document_id) references lt_private.knowledge_sources on delete cascade
);

-- Réservation durable par personne. L'écriture du résultat et la reprise
-- après échec seront intégrées au contrat transactionnel du backend.
create table lt_private.tutor_requests (
  user_id uuid not null,
  request_id uuid not null,
  course_id text not null,
  payload_sha256 text not null check (payload_sha256 ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, request_id),
  foreign key (course_id, user_id) references public.enrollments on delete cascade
);

alter table lt_private.activity_objectives enable row level security;
alter table lt_private.tutor_requests enable row level security;
revoke all on lt_private.activity_objectives, lt_private.tutor_requests from public, anon, authenticated;
grant select on lt_private.activity_objectives to service_role;
grant select, insert on lt_private.tutor_requests to service_role;

create index activity_objectives_document_idx on lt_private.activity_objectives (course_id, document_id);
create index tutor_requests_enrollment_idx on lt_private.tutor_requests (course_id, user_id);

create function public.lt_resolve_source(p_course text, p_document text, p_file text, p_sha256 text)
returns table (id text, title text, source text, location text)
language sql stable security invoker set search_path = ''
as $$
  select k.id, k.title, k.source, k.location
  from lt_private.knowledge_sources k
  join public.courses c on c.id = k.course_id and c.active
  where k.course_id = p_course and k.id = p_document and k.file_id = p_file
    and k.sha256 = p_sha256 and k.access = 'participant' and k.approved
$$;

create function public.lt_read_activity_objectives(p_course text, p_module text)
returns table (activity_id text, title text, objective text, document_id text)
language sql stable security invoker set search_path = ''
as $$
  select a.id, a.title, k.objective, k.document_id
  from public.activities a
  join public.courses c on c.id = a.course_id and c.active
  left join lt_private.activity_objectives o
    on o.course_id = a.course_id and o.activity_id = a.id
  left join lateral (
    select o.objective, r.id as document_id
    from lt_private.knowledge_sources r
    where r.course_id = o.course_id and r.id = o.document_id
      and r.sha256 = o.sha256 and r.access = 'participant' and r.approved
  ) k on true
  where a.course_id = p_course and a.module_id = p_module
  order by a.id
$$;

revoke all on function public.lt_resolve_source(text, text, text, text) from public, anon, authenticated;
revoke all on function public.lt_read_activity_objectives(text, text) from public, anon, authenticated;
grant execute on function public.lt_resolve_source(text, text, text, text) to service_role;
grant execute on function public.lt_read_activity_objectives(text, text) to service_role;

commit;
