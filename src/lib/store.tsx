import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js'
import { supabase, PHOTO_BUCKET, isConfigured } from './supabase'
import { compressImage } from './image'
import type { CandidateStats, CandidateStatus, Comment, LiveState, Photo, Prediction, Vote } from './types'

type Row = Record<string, unknown>

function applyChange<T extends Row>(list: T[], p: RealtimePostgresChangesPayload<T>, keyOf: (r: Partial<T>) => string): T[] {
  if (p.eventType === 'DELETE') {
    // Avec RLS, l'ancienne ligne ne contient que la clé primaire
    const old = p.old as Partial<T>
    if (old.id !== undefined) return list.filter((x) => x.id !== old.id)
    const k = keyOf(old)
    return list.filter((x) => keyOf(x) !== k)
  }
  const row = p.new as T
  const k = keyOf(row)
  const i = list.findIndex((x) => keyOf(x) === k)
  if (i >= 0) {
    const copy = list.slice()
    copy[i] = row
    return copy
  }
  return [...list, row]
}

const voteKey = (v: Partial<Vote>) => `${v.candidate_id}|${v.user_name}`
const idKey = (r: { id?: string }) => String(r.id)
const statusKey = (s: Partial<CandidateStatus>) => String(s.candidate_id)
const predKey = (p: Partial<Prediction>) => String(p.user_name)

const ADMIN_PIN_KEY = 'missfrance.adminPin'

interface Store {
  user: string
  loaded: boolean
  connected: boolean
  votes: Vote[]
  comments: Comment[]
  photos: Photo[]
  predictions: Prediction[]
  statuses: Map<string, CandidateStatus>
  live: LiveState
  stats: Map<string, CandidateStats>
  toast: string | null
  notify: (msg: string) => void
  vote: (candidateId: string, score: number | null) => Promise<void>
  addComment: (candidateId: string, content: string) => Promise<boolean>
  uploadPhoto: (candidateId: string, file: File, phase: string) => Promise<boolean>
  predict: (candidateId: string) => Promise<void>
  renameUser: (oldName: string, newName: string) => Promise<void>
  // admin
  adminPin: string | null
  adminLogin: (pin: string) => Promise<boolean>
  adminLogout: () => void
  setLive: (candidateId: string | null, phase?: string) => Promise<void>
  setStatus: (candidateId: string, stage: number, finalRank: number | null) => Promise<void>
  deletePhoto: (id: string) => Promise<void>
  deleteComment: (id: string) => Promise<void>
  resetAll: () => Promise<void>
}

const Ctx = createContext<Store | null>(null)

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore hors provider')
  return s
}

const EMPTY_LIVE: LiveState = { id: 1, active_candidate_id: null, phase: 'avant', updated_at: '' }

export function StoreProvider({ user, children }: { user: string; children: ReactNode }) {
  const [votes, setVotes] = useState<Vote[]>([])
  const [comments, setComments] = useState<Comment[]>([])
  const [photos, setPhotos] = useState<Photo[]>([])
  const [predictions, setPredictions] = useState<Prediction[]>([])
  const [statusList, setStatusList] = useState<CandidateStatus[]>([])
  const [live, setLiveState] = useState<LiveState>(EMPTY_LIVE)
  const [loaded, setLoaded] = useState(false)
  const [connected, setConnected] = useState(false)
  const [reconnectKey, setReconnectKey] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  const [adminPin, setAdminPin] = useState<string | null>(() => localStorage.getItem(ADMIN_PIN_KEY))
  const toastTimer = useRef<number | undefined>(undefined)
  const connectedRef = useRef(false)

  const notify = useCallback((msg: string) => {
    setToast(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3000)
  }, [])

  const fetchAll = useCallback(async () => {
    if (!isConfigured) return
    const [v, c, p, pr, s, l] = await Promise.all([
      supabase.from('votes').select('*').limit(5000),
      supabase.from('comments').select('*').order('created_at').limit(5000),
      supabase.from('photos').select('*').order('created_at').limit(2000),
      supabase.from('predictions').select('*'),
      supabase.from('candidate_status').select('*'),
      supabase.from('live_state').select('*').eq('id', 1).maybeSingle(),
    ])
    const err = v.error || c.error || p.error || pr.error || s.error || l.error
    if (err) {
      console.error(err)
      notify(err.code === '42501' ? 'Droits manquants : exécute supabase/grants.sql' : 'Erreur de connexion à la base 😕')
      return
    }
    setVotes(v.data as Vote[])
    setComments(c.data as Comment[])
    setPhotos(p.data as Photo[])
    setPredictions(pr.data as Prediction[])
    setStatusList(s.data as CandidateStatus[])
    if (l.data) setLiveState(l.data as LiveState)
    setLoaded(true)
  }, [notify])

  // Abonnement temps réel (recréé si la connexion tombe, ex: téléphone en veille)
  useEffect(() => {
    if (!isConfigured) return
    const channel = supabase
      .channel(`soiree-${reconnectKey}`)
      .on<Vote>('postgres_changes', { event: '*', schema: 'public', table: 'votes' }, (p) =>
        setVotes((l) => applyChange(l, p, voteKey)),
      )
      .on<Comment>('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, (p) =>
        setComments((l) => applyChange(l, p, idKey)),
      )
      .on<Photo>('postgres_changes', { event: '*', schema: 'public', table: 'photos' }, (p) =>
        setPhotos((l) => applyChange(l, p, idKey)),
      )
      .on<Prediction>('postgres_changes', { event: '*', schema: 'public', table: 'predictions' }, (p) =>
        setPredictions((l) => applyChange(l, p, predKey)),
      )
      .on<CandidateStatus>('postgres_changes', { event: '*', schema: 'public', table: 'candidate_status' }, (p) =>
        setStatusList((l) => applyChange(l, p, statusKey)),
      )
      .on<LiveState>('postgres_changes', { event: '*', schema: 'public', table: 'live_state' }, (p) => {
        if (p.eventType !== 'DELETE') setLiveState(p.new as LiveState)
      })
      .subscribe((status) => {
        const ok = status === 'SUBSCRIBED'
        connectedRef.current = ok
        setConnected(ok)
        if (ok) fetchAll() // resynchronise tout ce qui a pu être manqué
      })
    return () => {
      supabase.removeChannel(channel)
    }
  }, [reconnectKey, fetchAll])

  // Au retour au premier plan : resynchro + reconnexion si besoin
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      if (!connectedRef.current) setReconnectKey((k) => k + 1)
      else fetchAll()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onVisible)
    }
  }, [fetchAll])

  const statuses = useMemo(() => new Map(statusList.map((s) => [s.candidate_id, s])), [statusList])

  const stats = useMemo(() => {
    const acc = new Map<string, { sum: number; count: number; mine: number | null }>()
    for (const v of votes) {
      const a = acc.get(v.candidate_id) ?? { sum: 0, count: 0, mine: null }
      a.sum += v.score
      a.count += 1
      if (v.user_name === user) a.mine = v.score
      acc.set(v.candidate_id, a)
    }
    const out = new Map<string, CandidateStats>()
    for (const [id, a] of acc) out.set(id, { avg: a.count ? a.sum / a.count : null, count: a.count, mine: a.mine })
    return out
  }, [votes, user])

  // ---------------------------------------------------------------- actions
  const vote = useCallback(
    async (candidateId: string, score: number | null) => {
      const key = voteKey({ candidate_id: candidateId, user_name: user })
      if (score === null) {
        setVotes((l) => l.filter((v) => voteKey(v) !== key))
        const { error } = await supabase.from('votes').delete().match({ candidate_id: candidateId, user_name: user })
        if (error) notify('Impossible de retirer la note')
        return
      }
      const row: Vote = { candidate_id: candidateId, user_name: user, score, updated_at: new Date().toISOString() }
      setVotes((l) => {
        const i = l.findIndex((v) => voteKey(v) === key)
        if (i < 0) return [...l, row]
        const c = l.slice()
        c[i] = { ...c[i], ...row }
        return c
      })
      const { error } = await supabase.from('votes').upsert(row, { onConflict: 'candidate_id,user_name' })
      if (error) {
        console.error(error)
        notify('Note non enregistrée, réessaie 🙏')
      }
    },
    [user, notify],
  )

  const addComment = useCallback(
    async (candidateId: string, content: string) => {
      const text = content.trim().slice(0, 500)
      if (!text) return false
      const { data, error } = await supabase
        .from('comments')
        .insert({ candidate_id: candidateId, user_name: user, content: text })
        .select()
        .single()
      if (error) {
        notify('Commentaire non envoyé')
        return false
      }
      setComments((l) => (l.some((c) => c.id === data.id) ? l : [...l, data as Comment]))
      return true
    },
    [user, notify],
  )

  const uploadPhoto = useCallback(
    async (candidateId: string, file: File, phase: string) => {
      try {
        const blob = await compressImage(file)
        const path = `${candidateId}/${phase}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
        const up = await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: 'image/jpeg' })
        if (up.error) throw up.error
        const { data, error } = await supabase
          .from('photos')
          .insert({ candidate_id: candidateId, phase, path, user_name: user })
          .select()
          .single()
        if (error) throw error
        setPhotos((l) => (l.some((p) => p.id === data.id) ? l : [...l, data as Photo]))
        notify('Photo ajoutée 📸')
        return true
      } catch (e) {
        console.error(e)
        notify("Échec de l'envoi de la photo")
        return false
      }
    },
    [user, notify],
  )

  const predict = useCallback(
    async (candidateId: string) => {
      const row: Prediction = { user_name: user, candidate_id: candidateId, updated_at: new Date().toISOString() }
      setPredictions((l) => [...l.filter((p) => p.user_name !== user), row])
      const { error } = await supabase.from('predictions').upsert(row, { onConflict: 'user_name' })
      if (error) notify('Pronostic non enregistré')
    },
    [user, notify],
  )

  const renameUser = useCallback(
    async (oldName: string, newName: string) => {
    if (!oldName || oldName === newName) return
    // Best effort : on transfère les notes / commentaires / prono vers le nouveau pseudo
    await Promise.all([
      supabase.from('votes').update({ user_name: newName }).eq('user_name', oldName),
      supabase.from('comments').update({ user_name: newName }).eq('user_name', oldName),
      supabase.from('predictions').update({ user_name: newName }).eq('user_name', oldName),
    ])
    await fetchAll()
    },
    [fetchAll],
  )

  // ---------------------------------------------------------------- admin
  const adminLogin = useCallback(async (pin: string) => {
    const { data, error } = await supabase.rpc('admin_check', { p_pin: pin })
    if (error || !data) return false
    localStorage.setItem(ADMIN_PIN_KEY, pin)
    setAdminPin(pin)
    return true
  }, [])

  const adminLogout = useCallback(() => {
    localStorage.removeItem(ADMIN_PIN_KEY)
    setAdminPin(null)
  }, [])

  const adminCall = useCallback(
    async (fn: string, args: Record<string, unknown>) => {
      const { error } = await supabase.rpc(fn, { p_pin: adminPin, ...args })
      if (error) {
        console.error(error)
        notify(error.message.includes('PIN') ? 'PIN admin invalide' : 'Action admin échouée')
        return false
      }
      return true
    },
    [adminPin, notify],
  )

  const setLive = useCallback(
    async (candidateId: string | null, phase?: string) => {
      setLiveState((l) => ({ ...l, active_candidate_id: candidateId, phase: phase ?? l.phase }))
      await adminCall('admin_set_live', { p_candidate_id: candidateId, p_phase: phase ?? null })
    },
    [adminCall],
  )

  const setStatus = useCallback(
    async (candidateId: string, stage: number, finalRank: number | null) => {
      setStatusList((l) => [
        ...l.filter((s) => s.candidate_id !== candidateId),
        { candidate_id: candidateId, stage, final_rank: finalRank },
      ])
      await adminCall('admin_set_status', { p_candidate_id: candidateId, p_stage: stage, p_final_rank: finalRank })
    },
    [adminCall],
  )

  const deletePhoto = useCallback(
    async (id: string) => {
      if (await adminCall('admin_delete_photo', { p_photo_id: id })) setPhotos((l) => l.filter((p) => p.id !== id))
    },
    [adminCall],
  )

  const deleteComment = useCallback(
    async (id: string) => {
      if (await adminCall('admin_delete_comment', { p_comment_id: id })) setComments((l) => l.filter((c) => c.id !== id))
    },
    [adminCall],
  )

  const resetAll = useCallback(async () => {
    if (await adminCall('admin_reset', {})) {
      await fetchAll()
      notify('Soirée remise à zéro')
    }
  }, [adminCall, fetchAll, notify])

  const value: Store = {
    user,
    loaded,
    connected,
    votes,
    comments,
    photos,
    predictions,
    statuses,
    live,
    stats,
    toast,
    notify,
    vote,
    addComment,
    uploadPhoto,
    predict,
    renameUser,
    adminPin,
    adminLogin,
    adminLogout,
    setLive,
    setStatus,
    deletePhoto,
    deleteComment,
    resetAll,
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
