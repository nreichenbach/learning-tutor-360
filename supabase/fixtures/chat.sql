-- Activation volontaire du seul agent fictif, après le reset du banc local.
update lt_private.agents set enabled=true
where course_id='SIM-A' and version='fixture'
  and exists (select 1 from public.courses where id='SIM-A' and version='fixture');
