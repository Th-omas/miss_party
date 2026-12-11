import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js'
import { supabase, PHOTO_BUCKET, isConfigured } from './supabase'
import { compressImage } from './image'
import type { Bet, CandidateStatus, Comment, LiveState, Photo, PlayerScore, Prediction } from './types'
import { computeScores } from './game'
import { GAME, MAX_NOTE } from './config'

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

const idKey = (r: { id?: string }) => String(r.id)
const statusKey = (s: Partial<CandidateStatus>) => String(s.candidate_id)
const predKey = (p: Partial<Prediction>) => String(p.user_name)
const betKey = (b: Partial<Bet>) => `${b.user_name}|${b.stage}|${b.candidate_id}`

const ADMIN_PIN_KEY = 'missfrance.adminPin'

interface Store {
  user: string
  loaded: boolean
  connected: boolean
  comments: Comment[]
  photos: Photo[]
  predictions: Prediction[]
  bets: Bet[]
  scores: PlayerScore[]
  /** Mes notes de la phase en cours : candidate_id -> points */
  myBets: (stage: number) => Map<string, number>
  setBet: (candidateId: string, stage: number, points: number) => Promise<void>
  setFinalPick: (kind: 'winner' | 'runnerUp', candidateId: string | null) => Promise<void>
  setGameStage: (stage: number) => Promise<void>
  statuses: Map<string, CandidateStatus>
  live: LiveState
  /** Notes du groupe pour une phase : candidate_id -> total + détail par joueur */
  groupBets: (stage: number) => Map<string, { pts: number; players: { user: string; pts: number }[] }>
  toast: string | null
  notify: (msg: string) => void
  addComment: (candidateId: string, content: string) => Promise<boolean>
  uploadPhoto: (candidateId: string, file: File, phase: string) => Promise<boolean>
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

const EMPTY_LIVE: LiveState = { id: 1, active_candidate_id: null, phase: 'avant', game_stage: 1, updated_at: '' }

export function StoreProvider({ user, children }: { user: string; children: ReactNode }) {
  const [comments, setComments] = useState<Comment[]>([])
  const [photos, setPhotos] = useState<Photo[]>([])
  const [predictions, setPredictions] = useState<Prediction[]>([])
  const [bets, setBets] = useState<Bet[]>([])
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
    const [c, p, pr, s, l, b] = await Promise.all([
      supabase.from('comments').select('*').order('created_at').limit(5000),
      supabase.from('photos').select('*').order('created_at').limit(2000),
      supabase.from('predictions').select('*'),
      supabase.from('candidate_status').select('*'),
      supabase.from('live_state').select('*').eq('id', 1).maybeSingle(),
      supabase.from('bets').select('*').limit(10000),
    ])
    const err = c.error || p.error || pr.error || s.error || l.error
    if (b.error) console.warn('Table bets indisponible (migration_jeu.sql non exécutée ?)', b.error)
    if (err) {
      console.error(err)
      notify(err.code === '42501' ? 'Droits manquants : exécute supabase/grants.sql' : 'Erreur de connexion à la base 😕')
      return
    }
    setComments(c.data as Comment[])
    setPhotos(p.data as Photo[])
    setPredictions(pr.data as Prediction[])
    setStatusList(s.data as CandidateStatus[])
    if (l.data) setLiveState({ ...EMPTY_LIVE, ...(l.data as LiveState) })
    if (!b.error) setBets(b.data as Bet[])
    setLoaded(true)
  }, [notify])

  // Abonnement temps réel (recréé si la connexion tombe, ex: téléphone en veille)
  useEffect(() => {
    if (!isConfigured) return
    const channel = supabase
      .channel(`soiree-${reconnectKey}`)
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
      .on<Bet>('postgres_changes', { event: '*', schema: 'public', table: 'bets' }, (p) =>
        setBets((l) => applyChange(l, p, betKey)),
      )
      .on<LiveState>('postgres_changes', { event: '*', schema: 'public', table: 'live_state' }, (p) => {
        if (p.eventType !== 'DELETE') setLiveState({ ...EMPTY_LIVE, ...(p.new as LiveState) })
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

  // ---------------------------------------------------------------- actions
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

  const groupBets = useCallback(
    (stage: number) => {
      const m = new Map<string, { pts: number; players: { user: string; pts: number }[] }>()
      for (const b of bets) {
        if (b.stage !== stage || b.points <= 0) continue
        const x = m.get(b.candidate_id) ?? { pts: 0, players: [] }
        x.pts += b.points
        x.players.push({ user: b.user_name, pts: b.points })
        m.set(b.candidate_id, x)
      }
      for (const x of m.values()) x.players.sort((a, b) => b.pts - a.pts)
      return m
    },
    [bets],
  )

  const myBets = useCallback(
    (stage: number) => new Map(bets.filter((b) => b.user_name === user && b.stage === stage && b.points > 0).map((b) => [b.candidate_id, b.points])),
    [bets, user],
  )

  const setBet = useCallback(
    async (candidateId: string, stage: number, points: number) => {
      const budget = GAME[stage as 1 | 2].budget
      const others = bets
        .filter((b) => b.user_name === user && b.stage === stage && b.candidate_id !== candidateId)
        .reduce((a, b) => a + b.points, 0)
      const pts = Math.max(0, Math.min(points, MAX_NOTE, budget - others))
      const row: Bet = { user_name: user, stage, candidate_id: candidateId, points: pts }
      const key = betKey(row)
      let previous: Bet | undefined
      setBets((l) => {
        previous = l.find((b) => betKey(b) === key)
        return [...l.filter((b) => betKey(b) !== key), row]
      })
      const { error } = await supabase.from('bets').upsert(row, { onConflict: 'user_name,stage,candidate_id' })
      if (error) {
        console.error(error)
        setBets((l) => [...l.filter((b) => betKey(b) !== key), ...(previous ? [previous] : [])])
        notify(error.message.includes('verrouill') ? 'Notes verrouillées 🔒' : error.message.includes('Budget') ? 'Budget dépassé' : 'Note non enregistrée')
      }
    },
    [bets, user, notify],
  )

  const setFinalPick = useCallback(
    async (kind: 'winner' | 'runnerUp', candidateId: string | null) => {
      const cur = predictions.find((p) => p.user_name === user)
      const row: Prediction = {
        user_name: user,
        candidate_id: cur?.candidate_id ?? null,
        runner_up_id: cur?.runner_up_id ?? null,
        updated_at: new Date().toISOString(),
      }
      if (kind === 'winner') {
        row.candidate_id = candidateId
        if (row.runner_up_id === candidateId) row.runner_up_id = null
      } else {
        row.runner_up_id = candidateId
        if (row.candidate_id === candidateId) row.candidate_id = null
      }
      setPredictions((l) => [...l.filter((p) => p.user_name !== user), row])
      const { error } = await supabase.from('predictions').upsert(row, { onConflict: 'user_name' })
      if (error) {
        console.error(error)
        notify(error.message.includes('verrouill') ? 'Pronostics verrouillés 🔒' : 'Pronostic non enregistré')
        fetchAll()
      }
    },
    [predictions, user, notify, fetchAll],
  )

  const scores = useMemo(() => {
    const players = new Set<string>()
    for (const b of bets) if (b.points > 0) players.add(b.user_name)
    for (const p of predictions) players.add(p.user_name)
    return computeScores(bets, predictions, statuses, [...players])
  }, [bets, predictions, statuses])

  const renameUser = useCallback(
    async (oldName: string, newName: string) => {
    if (!oldName || oldName === newName) return
    // Best effort : on transfère les notes / commentaires / prono vers le nouveau pseudo
    await Promise.all([
      supabase.from('comments').update({ user_name: newName }).eq('user_name', oldName),
      supabase.from('predictions').update({ user_name: newName }).eq('user_name', oldName),
      supabase.from('bets').update({ user_name: newName }).eq('user_name', oldName),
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

  const setGameStage = useCallback(
    async (stage: number) => {
      setLiveState((l) => ({ ...l, game_stage: stage }))
      await adminCall('admin_set_game_stage', { p_stage: stage })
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
    comments,
    photos,
    predictions,
    bets,
    scores,
    myBets,
    setBet,
    setFinalPick,
    setGameStage,
    statuses,
    live,
    groupBets,
    toast,
    notify,
    addComment,
    uploadPhoto,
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
