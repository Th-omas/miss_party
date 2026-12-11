export type Candidate = {
  id: string
  name: string
  region: string
  age: number | null
  height: string | null
  bio: string | null
  photo: string | null
  /** Photos officielles supplémentaires */
  gallery?: string[]
  number?: number
  sourceUrl?: string
}

export type Vote = {
  id?: string
  candidate_id: string
  user_name: string
  score: number
  updated_at: string
}

export type Comment = {
  id: string
  candidate_id: string
  user_name: string
  content: string
  created_at: string
}

export type Photo = {
  id: string
  candidate_id: string
  phase: string
  path: string
  user_name: string
  created_at: string
}

export type LiveState = {
  id: number
  active_candidate_id: string | null
  phase: string
  game_stage: number // 1 = Top 12, 2 = Top 5, 3 = finale, 4 = terminé
  updated_at: string
}

export type CandidateStatus = {
  candidate_id: string
  stage: number // 0 = en lice, 12 = demi-finaliste, 5 = top 5
  final_rank: number | null
  updated_at?: string
}

export type Prediction = {
  user_name: string
  candidate_id: string | null // Miss France pronostiquée
  runner_up_id?: string | null // 1re dauphine pronostiquée
  updated_at: string
}

export type Bet = {
  user_name: string
  stage: number // 1 ou 2
  candidate_id: string
  points: number
  updated_at?: string
}

export type PlayerScore = {
  user_name: string
  p1: number
  p2: number
  p3: number
  total: number
}

export type CandidateStats = {
  avg: number | null
  count: number
  mine: number | null
}
