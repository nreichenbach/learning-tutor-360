-- Réservé au banc local fictif. Le retour arrière efface les deux tables ajoutées.
begin;
drop function public.lt_read_activity_objectives(text, text);
drop function public.lt_resolve_source(text, text, text, text);
drop table lt_private.tutor_requests;
drop table lt_private.activity_objectives;
commit;
