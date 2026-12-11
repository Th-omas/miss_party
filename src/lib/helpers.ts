import { photoUrl } from './supabase'
import type { Candidate, CandidateStatus, Photo } from './types'
import { RANK_LABELS, SEMI_SIZE, FINAL_SIZE } from './config'

/** Photo à afficher : la plus récente de la phase en cours si dispo, sinon le portrait officiel. */
export function displayPhoto(c: Candidate, photos: Photo[], phase: string): string | null {
  let best: Photo | null = null
  for (const p of photos) {
    if (p.candidate_id === c.id && p.phase === phase && (!best || p.created_at > best.created_at)) best = p
  }
  return best ? photoUrl(best.path) : c.photo
}

export function statusLabel(s: CandidateStatus | undefined): { text: string; cls: string } | null {
  if (!s) return null
  if (s.final_rank) {
    return s.final_rank === 1
      ? { text: RANK_LABELS[1], cls: 'bg-gold text-night' }
      : { text: RANK_LABELS[s.final_rank], cls: 'bg-gold-2/90 text-night' }
  }
  if (s.stage === FINAL_SIZE) return { text: `Top ${FINAL_SIZE}`, cls: 'bg-rose text-white' }
  if (s.stage === SEMI_SIZE) return { text: `Top ${SEMI_SIZE}`, cls: 'bg-violet-500 text-white' }
  return null
}

export const fmtAvg = (n: number | null | undefined) => (n == null ? '–' : n.toFixed(1).replace('.', ','))

export function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 45) return "à l'instant"
  if (s < 3600) return `${Math.round(s / 60)} min`
  if (s < 86400) return `${Math.round(s / 3600)} h`
  return new Date(iso).toLocaleDateString('fr-FR')
}

export function normalize(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

/** Couleur stable par pseudo pour les avatars. */
export function userColor(name: string) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360
  return `hsl(${h} 70% 60%)`
}
