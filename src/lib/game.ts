import type { Bet, CandidateStatus, PlayerScore, Prediction } from './types'
import { FINAL_SIZE, RUNNER_UP_POINTS, WIN_POINTS } from './config'

/** Scores de chaque joueur, recalculés en direct à partir des notes et de la shortlist officielle. */
export function computeScores(bets: Bet[], predictions: Prediction[], statuses: Map<string, CandidateStatus>, players: string[]): PlayerScore[] {
  const scores = new Map<string, PlayerScore>()
  const get = (u: string) => {
    let s = scores.get(u)
    if (!s) scores.set(u, (s = { user_name: u, p1: 0, p2: 0, p3: 0, total: 0 }))
    return s
  }
  players.forEach(get)
  for (const b of bets) {
    const s = get(b.user_name)
    const st = statuses.get(b.candidate_id)
    if (b.stage === 1 && st && st.stage > 0) s.p1 += b.points
    if (b.stage === 2 && st && st.stage === FINAL_SIZE) s.p2 += b.points
  }
  let winner: string | null = null
  let runnerUp: string | null = null
  for (const st of statuses.values()) {
    if (st.final_rank === 1) winner = st.candidate_id
    if (st.final_rank === 2) runnerUp = st.candidate_id
  }
  for (const p of predictions) {
    const s = get(p.user_name)
    if (winner && p.candidate_id === winner) s.p3 += WIN_POINTS
    if (runnerUp && p.runner_up_id === runnerUp) s.p3 += RUNNER_UP_POINTS
  }
  for (const s of scores.values()) s.total = s.p1 + s.p2 + s.p3
  return [...scores.values()]
}

/** Candidates sur lesquelles on peut noter / pronostiquer à une phase donnée. */
export function isEligible(stage: number, candidateId: string, statuses: Map<string, CandidateStatus>): boolean {
  const st = statuses.get(candidateId)
  if (stage === 1) return true
  if (stage === 2) return !!st && st.stage > 0
  // finale : Top 5 si connu, sinon Top 12, sinon tout le monde
  const all = [...statuses.values()]
  if (all.some((s) => s.stage === FINAL_SIZE)) return !!st && st.stage === FINAL_SIZE
  if (all.some((s) => s.stage > 0)) return !!st && st.stage > 0
  return true
}

export const ordinal = (n: number) => (n === 1 ? '1er' : `${n}e`)
