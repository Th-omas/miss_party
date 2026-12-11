import candidatesJson from '../data/candidates.json'
import showJson from '../data/show.json'
import type { Candidate } from './types'

export const show = showJson as {
  edition: string
  date: string | null
  venue: string | null
  host: string | null
  outgoingMiss: string | null
  theme: string | null
  notes: string | null
}

// Préfixe les chemins d'images avec la base du site (ex: /miss_party/ sur GitHub Pages)
const withBase = (path: string | null) => (path ? import.meta.env.BASE_URL + path.replace(/^\//, '') : null)

export const candidates: Candidate[] = (candidatesJson as Candidate[]).map((c) => ({
  ...c,
  photo: withBase(c.photo),
  gallery: (c.gallery ?? []).map((g) => withBase(g)!),
})).sort(
  (a, b) => (a.number ?? 999) - (b.number ?? 999) || a.region.localeCompare(b.region, 'fr'),
)
export const candidateById = new Map(candidates.map((c) => [c.id, c]))

/** Taille de la demi-finale (Top 12 depuis l'édition 2026). */
export const SEMI_SIZE = 12
export const FINAL_SIZE = 5
export const MAX_SCORE = 10
/** Note max par Miss dans le jeu */
export const MAX_NOTE = 10

/** Phases du show — l'admin choisit la phase en cours, les photos y sont rattachées. */
export const PHASES = [
  { id: 'avant', label: 'Avant le show', emoji: '🥂' },
  { id: 'costumes', label: 'Costumes régionaux', emoji: '🎭' },
  { id: 'maillot', label: 'Maillot de bain', emoji: '👙' },
  { id: 'tableaux', label: 'Tableaux mode', emoji: '✨' },
  { id: 'top12', label: `Top ${SEMI_SIZE}`, emoji: '🌟' },
  { id: 'robe', label: 'Robe de soirée', emoji: '👗' },
  { id: 'top5', label: `Top ${FINAL_SIZE} & questions`, emoji: '🎤' },
  { id: 'resultat', label: 'Résultat', emoji: '👑' },
] as const

export const phaseById = new Map<string, (typeof PHASES)[number]>(PHASES.map((p) => [p.id, p]))
export const phaseLabel = (id: string) => phaseById.get(id)?.label ?? id

export const RANK_LABELS: Record<number, string> = {
  1: 'Miss France 👑',
  2: '1re dauphine',
  3: '2e dauphine',
  4: '3e dauphine',
  5: '4e dauphine',
}

/** Règles du jeu de pronostics */
export const GAME = {
  1: { label: `Phase 1 · Top ${SEMI_SIZE}`, short: `Top ${SEMI_SIZE}`, budget: 120, emoji: '🎯',
       rule: `Note les Miss de 0 à 10, avec 120 pts au total. Ton score = la somme de tes notes sur les ${SEMI_SIZE} Miss retenues.` },
  2: { label: `Phase 2 · Top ${FINAL_SIZE}`, short: `Top ${FINAL_SIZE}`, budget: 50, emoji: '🔥',
       rule: `Note le Top ${SEMI_SIZE} de 0 à 10, avec 50 pts au total. Ton score = la somme de tes notes sur les ${FINAL_SIZE} Miss retenues.` },
  3: { label: 'Phase 3 · Finale', short: 'Finale', budget: 0, emoji: '👑',
       rule: 'Trouve Miss France (+50 pts) et sa 1re dauphine (+30 pts).' },
  4: { label: 'Terminé', short: 'Terminé', budget: 0, emoji: '🏁', rule: 'Les jeux sont faits !' },
} as const
export const WIN_POINTS = 50
export const RUNNER_UP_POINTS = 30
export const MAX_TOTAL = 120 + 50 + WIN_POINTS + RUNNER_UP_POINTS

/** Musique du bouton « Règles » : mp3 local si présent (public/audio/miss-france.mp3), sinon YouTube */
export const RULES_MUSIC = {
  mp3: 'audio/miss-france.mp3',
  youtubeId: 'MDFMBFUqlPA', // « Générique Miss France » — remplaçable par n'importe quel ID YouTube
}
