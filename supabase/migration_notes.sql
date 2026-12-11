-- =====================================================================
--  Migration "Notes 0 à 10" — à exécuter UNE FOIS dans SQL Editor
--  Chaque note est plafonnée à 10 par Miss (budget : 120 pts en phase 1, 50 en phase 2)
-- =====================================================================
update public.bets set points = 10 where points > 10;
alter table public.bets drop constraint if exists bets_points_check;
alter table public.bets add constraint bets_points_check check (points between 0 and 10);
