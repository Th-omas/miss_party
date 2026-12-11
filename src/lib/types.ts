export interface Candidate {
  id: string
  name: string
  region: string
  age: number | null
  height: string | null
  bio: string | null
  photo: string | null
  number?: number
  sourceUrl?: string
}

export interface Vote {
  id?: string
  candidate_id: string
  user_name: string
  score: number
  updated_at: string
}

export interface Comment {
  id: string
  candidate_id: string
  user_name: string
  content: string
  created_at: string
}

export interface Photo {
  id: string
  candidate_id: string
  phase: string
  path: string
  user_name: string
  created_at: string
}

export interface LiveState {
  id: number
  active_candidate_id: string | null
  phase: string
  updated_at: string
}

export interface CandidateStatus {
  candidate_id: string
  stage: number // 0 = en lice, 12 = demi-finaliste, 5 = top 5
  final_rank: number | null
  updated_at?: string
}

export interface Prediction {
  user_name: string
  candidate_id: string
  updated_at: string
}

export interface CandidateStats {
  avg: number | null
  count: number
  mine: number | null
}
