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
