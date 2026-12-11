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

export const candidates: Candidate[] = (candidatesJson as Candidate[]).map((c) => ({ ...c, photo: withBase(c.photo) })).sort(
  (a, b) => (a.number ?? 999) - (b.number ?? 999) || a.region.localeCompare(b.region, 'fr'),
)
export const candidateById = new Map(candidates.map((c) => [c.id, c]))

/** Taille de la demi-finale (Top 12 depuis l'édition 2026). */
export const SEMI_SIZE = 12
export const FINAL_SIZE = 5
export const MAX_SCORE = 10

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
