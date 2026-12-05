-- Retour arrière du lancement local LT360-08E, avec conservation des messages.
update lt_private.agents set enabled=false
where course_id='SIM-A' and version='fixture';
