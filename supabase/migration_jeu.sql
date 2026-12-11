-- =====================================================================
--  Migration "Jeu des pronostics" — à exécuter UNE FOIS dans SQL Editor
--  (déjà inclus dans schema.sql pour une installation neuve)
--
--  Phase 1 : 120 pts à répartir sur les 31 candidates → gain = points misés sur le Top 12
--  Phase 2 :  50 pts à répartir sur le Top 12        → gain = points misés sur le Top 5
--  Phase 3 : Miss France trouvée = +50, 1re dauphine trouvée = +30
--  Phase 4 : terminé, tout est verrouillé
-- =====================================================================

-- Phase du jeu (pilotée par l'admin)
alter table public.live_state add column if not exists game_stage int not null default 1;
alter table public.live_state drop constraint if exists live_state_game_stage_check;
alter table public.live_state add constraint live_state_game_stage_check check (game_stage between 1 and 4);

-- Pronostic final : Miss France (candidate_id) + 1re dauphine (runner_up_id)
alter table public.predictions add column if not exists runner_up_id text;
alter table public.predictions alter column candidate_id drop not null;

-- Mises des phases 1 et 2
create table if not exists public.bets (
  user_name    text not null check (char_length(user_name) between 1 and 30),
  stage        int  not null check (stage in (1, 2)),
  candidate_id text not null,
  points       int  not null check (points between 0 and 120),
  updated_at   timestamptz not null default now(),
  primary key (user_name, stage, candidate_id)
);
alter table public.bets enable row level security;
drop policy if exists "read bets"   on public.bets;
drop policy if exists "write bets"  on public.bets;
drop policy if exists "update bets" on public.bets;
create policy "read bets"   on public.bets for select to anon, authenticated using (true);
create policy "write bets"  on public.bets for insert to anon, authenticated with check (true);
create policy "update bets" on public.bets for update to anon, authenticated using (true) with check (true);
grant select, insert, update on public.bets to anon, authenticated;

-- Contrôles côté serveur : phase ouverte + budget + Top 12 pour la phase 2
create or replace function public.check_bet()
returns trigger language plpgsql as $$
declare cur int; budget int; total int;
begin
  select game_stage into cur from public.live_state where id = 1;
  if new.stage <> cur then raise exception 'Mises verrouillées pour cette phase'; end if;
  budget := case new.stage when 1 then 120 else 50 end;
  select coalesce(sum(points), 0) into total from public.bets
   where user_name = new.user_name and stage = new.stage and candidate_id <> new.candidate_id;
  if total + new.points > budget then raise exception 'Budget dépassé (% pts max)', budget; end if;
  if new.stage = 2 and new.points > 0 and not exists (
    select 1 from public.candidate_status where candidate_id = new.candidate_id and stage > 0
  ) then raise exception 'Cette candidate n''est pas dans le Top 12'; end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists bets_check on public.bets;
create trigger bets_check before insert or update on public.bets for each row execute function public.check_bet();

create or replace function public.check_prediction()
returns trigger language plpgsql as $$
declare cur int;
begin
  select game_stage into cur from public.live_state where id = 1;
  if cur >= 4 then raise exception 'Pronostics verrouillés'; end if;
  if new.candidate_id is not null and new.candidate_id = new.runner_up_id then
    raise exception 'La Miss et la dauphine doivent être différentes';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists predictions_check on public.predictions;
create trigger predictions_check before insert or update on public.predictions for each row execute function public.check_prediction();

-- Admin : changer de phase de jeu
create or replace function public.admin_set_game_stage(p_pin text, p_stage int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not admin_check(p_pin) then raise exception 'PIN invalide'; end if;
  update live_state set game_stage = p_stage, updated_at = now() where id = 1;
end $$;
grant execute on function public.admin_set_game_stage(text, int) to anon, authenticated;

-- Reset : inclut désormais les mises et la phase de jeu
create or replace function public.admin_reset(p_pin text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not admin_check(p_pin) then raise exception 'PIN invalide'; end if;
  -- triggers de verrouillage contournés : on remet d'abord la phase 1
  update live_state set active_candidate_id = null, phase = 'avant', game_stage = 1, updated_at = now() where id = 1;
  delete from bets where true;
  delete from votes where true;
  delete from comments where true;
  delete from photos where true;
  delete from predictions where true;
  delete from candidate_status where true;
end $$;

-- Realtime sur les mises
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'bets') then
    alter publication supabase_realtime add table public.bets;
  end if;
end $$;
