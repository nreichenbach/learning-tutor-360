-- Réservé au banc de recette local. Exécuter après les tests de la fixture 08B.
insert into public.modules (course_id, id, position, title, minutes, modality, objective, source)
select id, 'M3', 2, 'Construire un atelier de simulation', 45, 'atelier',
  'Préparer une consigne pour un exercice fictif.', '{}'
from public.courses where id='SIM-A' and version='fixture'
on conflict (course_id,id) do nothing;
