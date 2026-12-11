-- =====================================================================
--  Soirée Miss France — schéma Supabase
--  À exécuter en une fois dans : Supabase > SQL Editor > New query > Run
--  ⚠️  Change le code PIN admin à la ligne marquée "CHANGE-MOI" ci-dessous.
--  Le script est ré-exécutable (idempotent) sauf la ligne d'insertion du PIN
--  qui est mise à jour à chaque exécution.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. VOTES : une note par (candidate, pseudo) — upsert possible
-- ---------------------------------------------------------------------
create table if not exists public.votes (
  id           uuid primary key default gen_random_uuid(),
  candidate_id text not null,
  user_name    text not null check (char_length(user_name) between 1 and 30),
  score        int  not null check (score between 1 and 10),
  updated_at   timestamptz not null default now(),
  unique (candidate_id, user_name)
);

-- ---------------------------------------------------------------------
-- 2. COMMENTS : fil de commentaires par candidate
-- ---------------------------------------------------------------------
create table if not exists public.comments (
  id           uuid primary key default gen_random_uuid(),
  candidate_id text not null,
  user_name    text not null check (char_length(user_name) between 1 and 30),
  content      text not null check (char_length(content) between 1 and 500),
  created_at   timestamptz not null default now()
);
create index if not exists comments_candidate_idx on public.comments (candidate_id, created_at);

-- ---------------------------------------------------------------------
-- 3. LIVE_STATE : une seule ligne (id = 1) — Miss à l'écran + phase du show
-- ---------------------------------------------------------------------
create table if not exists public.live_state (
  id                  int primary key default 1 check (id = 1),
  active_candidate_id text,
  phase               text not null default 'avant',
  updated_at          timestamptz not null default now()
);
insert into public.live_state (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 4. CANDIDATE_STATUS : shortlist officielle saisie par l'admin
--    stage : 0 = en lice, 12 = demi-finaliste (Top 12), 5 = Top 5
--    final_rank : 1 = Miss France, 2 = 1re dauphine, ... 5 = 4e dauphine
-- ---------------------------------------------------------------------
create table if not exists public.candidate_status (
  candidate_id text primary key,
  stage        int not null default 0 check (stage in (0, 12, 15, 5)),
  final_rank   int check (final_rank between 1 and 5),
  updated_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 5. PHOTOS : photos "par phase" (costume régional, maillot, robe...)
--    Fichiers stockés dans le bucket Storage public "photos"
-- ---------------------------------------------------------------------
create table if not exists public.photos (
  id           uuid primary key default gen_random_uuid(),
  candidate_id text not null,
  phase        text not null,
  path         text not null,
  user_name    text not null,
  created_at   timestamptz not null default now()
);
create index if not exists photos_candidate_idx on public.photos (candidate_id, created_at desc);

-- ---------------------------------------------------------------------
-- 6. PREDICTIONS : pronostic "qui sera Miss France ?" (1 par pseudo)
-- ---------------------------------------------------------------------
create table if not exists public.predictions (
  user_name    text primary key check (char_length(user_name) between 1 and 30),
  candidate_id text not null,
  updated_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 7. ADMIN : PIN stocké côté serveur (jamais exposé au navigateur)
-- ---------------------------------------------------------------------
create table if not exists public.admin_config (
  id  int primary key default 1 check (id = 1),
  pin text not null
);
insert into public.admin_config (id, pin) values (1, '2026')   -- ⚠️ CHANGE-MOI
on conflict (id) do update set pin = excluded.pin;

-- =====================================================================
--  Droits (GRANT)
-- =====================================================================
-- Droits d'accès pour les visiteurs (rôle anon). Nécessaire sur les projets Supabase récents
-- où les nouvelles tables ne sont plus exposées automatiquement. La RLS s'applique en plus.
grant usage on schema public to anon, authenticated;
grant select                 on public.votes, public.comments, public.live_state, public.candidate_status,
                                public.photos, public.predictions                       to anon, authenticated;
grant insert, update, delete on public.votes                                            to anon, authenticated;
grant insert, update         on public.comments, public.predictions                     to anon, authenticated;
grant insert                 on public.photos                                           to anon, authenticated;
-- live_state, candidate_status : lecture seule (écriture via les fonctions admin protégées par PIN)
-- admin_config : aucun droit (le PIN reste invisible)

-- =====================================================================
--  RLS
-- =====================================================================
alter table public.votes            enable row level security;
alter table public.comments         enable row level security;
alter table public.live_state       enable row level security;
alter table public.candidate_status enable row level security;
alter table public.photos           enable row level security;
alter table public.predictions      enable row level security;
alter table public.admin_config     enable row level security; -- aucune policy => illisible par anon

-- Lecture publique
drop policy if exists "read votes"       on public.votes;
drop policy if exists "read comments"    on public.comments;
drop policy if exists "read live"        on public.live_state;
drop policy if exists "read status"      on public.candidate_status;
drop policy if exists "read photos"      on public.photos;
drop policy if exists "read predictions" on public.predictions;
create policy "read votes"       on public.votes            for select to anon, authenticated using (true);
create policy "read comments"    on public.comments         for select to anon, authenticated using (true);
create policy "read live"        on public.live_state       for select to anon, authenticated using (true);
create policy "read status"      on public.candidate_status for select to anon, authenticated using (true);
create policy "read photos"      on public.photos           for select to anon, authenticated using (true);
create policy "read predictions" on public.predictions      for select to anon, authenticated using (true);

-- Écriture ouverte (petit groupe d'amis, pas de comptes) sur votes / comments / photos / predictions
drop policy if exists "write votes"        on public.votes;
drop policy if exists "update votes"       on public.votes;
drop policy if exists "delete votes"       on public.votes;
drop policy if exists "write comments"     on public.comments;
drop policy if exists "update comments"    on public.comments;
drop policy if exists "write photos"       on public.photos;
drop policy if exists "write predictions"  on public.predictions;
drop policy if exists "update predictions" on public.predictions;
create policy "write votes"        on public.votes       for insert to anon, authenticated with check (true);
create policy "update votes"       on public.votes       for update to anon, authenticated using (true) with check (true);
create policy "delete votes"       on public.votes       for delete to anon, authenticated using (true);
create policy "write comments"     on public.comments    for insert to anon, authenticated with check (true);
create policy "update comments"    on public.comments    for update to anon, authenticated using (true) with check (true); -- transfert lors d'un changement de pseudo
create policy "write photos"       on public.photos      for insert to anon, authenticated with check (true);
create policy "write predictions"  on public.predictions for insert to anon, authenticated with check (true);
create policy "update predictions" on public.predictions for update to anon, authenticated using (true) with check (true);

-- live_state et candidate_status : PAS de policy d'écriture.
-- Modification uniquement via les fonctions admin ci-dessous (vérification du PIN).

-- =====================================================================
--  Fonctions admin (SECURITY DEFINER => contournent la RLS après check du PIN)
-- =====================================================================
create or replace function public.admin_check(p_pin text)
returns boolean language sql security definer set search_path = public as $$
  select exists (select 1 from admin_config where id = 1 and pin = p_pin);
$$;

create or replace function public.admin_set_live(p_pin text, p_candidate_id text, p_phase text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not admin_check(p_pin) then raise exception 'PIN invalide'; end if;
  update live_state
     set active_candidate_id = p_candidate_id,
         phase = coalesce(p_phase, phase),
         updated_at = now()
   where id = 1;
end $$;

create or replace function public.admin_set_status(p_pin text, p_candidate_id text, p_stage int, p_final_rank int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not admin_check(p_pin) then raise exception 'PIN invalide'; end if;
  insert into candidate_status (candidate_id, stage, final_rank, updated_at)
  values (p_candidate_id, p_stage, p_final_rank, now())
  on conflict (candidate_id) do update
     set stage = excluded.stage, final_rank = excluded.final_rank, updated_at = now();
end $$;

create or replace function public.admin_delete_photo(p_pin text, p_photo_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not admin_check(p_pin) then raise exception 'PIN invalide'; end if;
  delete from photos where id = p_photo_id;
end $$;

create or replace function public.admin_delete_comment(p_pin text, p_comment_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not admin_check(p_pin) then raise exception 'PIN invalide'; end if;
  delete from comments where id = p_comment_id;
end $$;

-- Reset complet de la soirée (votes, commentaires, photos, pronos, shortlist, direct)
create or replace function public.admin_reset(p_pin text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not admin_check(p_pin) then raise exception 'PIN invalide'; end if;
  delete from votes where true;
  delete from comments where true;
  delete from photos where true;
  delete from predictions where true;
  delete from candidate_status where true;
  update live_state set active_candidate_id = null, phase = 'avant', updated_at = now() where id = 1;
end $$;

revoke all on function public.admin_check(text) from public;
grant execute on function public.admin_check(text)                          to anon, authenticated;
grant execute on function public.admin_set_live(text, text, text)           to anon, authenticated;
grant execute on function public.admin_set_status(text, text, int, int)     to anon, authenticated;
grant execute on function public.admin_delete_photo(text, uuid)             to anon, authenticated;
grant execute on function public.admin_delete_comment(text, uuid)           to anon, authenticated;
grant execute on function public.admin_reset(text)                          to anon, authenticated;

-- =====================================================================
--  Realtime
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['votes','comments','live_state','candidate_status','photos','predictions'] loop
    if not exists (
      select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Nécessaire pour recevoir l'ancienne ligne sur DELETE (suppression de votes/photos/commentaires)
alter table public.votes    replica identity full;
alter table public.comments replica identity full;
alter table public.photos   replica identity full;

-- =====================================================================
--  Storage : bucket public "photos" (upload anonyme, 5 Mo max, images only)
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "photos public read"  on storage.objects;
drop policy if exists "photos anon upload"  on storage.objects;
create policy "photos public read" on storage.objects for select to anon, authenticated using (bucket_id = 'photos');
create policy "photos anon upload" on storage.objects for insert to anon, authenticated with check (bucket_id = 'photos');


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


-- =====================================================================
--  Migration "Notes 0 à 10" — à exécuter UNE FOIS dans SQL Editor
--  Chaque note est plafonnée à 10 par Miss (budget : 120 pts en phase 1, 50 en phase 2)
-- =====================================================================
update public.bets set points = 10 where points > 10;
alter table public.bets drop constraint if exists bets_points_check;
alter table public.bets add constraint bets_points_check check (points between 0 and 10);
