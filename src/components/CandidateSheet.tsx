import { useEffect, useMemo, useRef, useState } from 'react'
import { candidateById, candidates, PHASES, phaseLabel, phaseById } from '../lib/config'
import { useStore } from '../lib/store'
import { fmtAvg, statusLabel, timeAgo, userColor } from '../lib/helpers'
import { photoUrl } from '../lib/supabase'
import { CandidatePhoto } from './CandidatePhoto'
import { ScorePicker } from './ScorePicker'

export function CandidateSheet({ id, onClose, onNavigate }: { id: string; onClose: () => void; onNavigate: (id: string) => void }) {
  const store = useStore()
  const { user, votes, comments, photos, statuses, live, stats, adminPin } = store
  const c = candidateById.get(id)!
  const st = stats.get(id)
  const status = statusLabel(statuses.get(id))
  const isLive = live.active_candidate_id === id

  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadPhase, setUploadPhase] = useState(live.phase === 'avant' ? 'costumes' : live.phase)
  const fileRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const commentsEnd = useRef<HTMLDivElement>(null)

  const idx = candidates.findIndex((x) => x.id === id)
  const prev = candidates[(idx - 1 + candidates.length) % candidates.length]
  const next = candidates[(idx + 1) % candidates.length]

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
    setDraft('')
  }, [id])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  const groupVotes = useMemo(
    () => votes.filter((v) => v.candidate_id === id).sort((a, b) => b.score - a.score),
    [votes, id],
  )
  const thread = useMemo(() => comments.filter((x) => x.candidate_id === id), [comments, id])
  const gallery = useMemo(
    () =>
      photos
        .filter((p) => p.candidate_id === id)
        .sort((a, b) => {
          const pa = PHASES.findIndex((x) => x.id === a.phase)
          const pb = PHASES.findIndex((x) => x.id === b.phase)
          return pb - pa || b.created_at.localeCompare(a.created_at)
        }),
    [photos, id],
  )

  // Défile vers le bas uniquement quand un nouveau commentaire arrive (pas à l'ouverture)
  const prevThread = useRef({ id, n: thread.length })
  useEffect(() => {
    if (prevThread.current.id === id && thread.length > prevThread.current.n) {
      commentsEnd.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
    prevThread.current = { id, n: thread.length }
  }, [thread.length, id])

  const send = async () => {
    if (!draft.trim() || sending) return
    setSending(true)
    if (await store.addComment(id, draft)) setDraft('')
    setSending(false)
  }

  const onFile = async (f: File | undefined) => {
    if (!f) return
    setUploading(true)
    await store.uploadPhoto(id, f, uploadPhase)
    setUploading(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div
        className="relative mx-auto mt-auto flex h-[94dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-night-2 shadow-2xl animate-slide-up sm:my-auto sm:h-[90dvh] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* barre du haut */}
        <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between p-3">
          <button onClick={() => onNavigate(prev.id)} className="rounded-full bg-black/50 px-3 py-1.5 text-sm backdrop-blur" aria-label="Précédente">
            ◀
          </button>
          <div className="h-1.5 w-12 rounded-full bg-white/40" />
          <div className="flex gap-2">
            <button onClick={() => onNavigate(next.id)} className="rounded-full bg-black/50 px-3 py-1.5 text-sm backdrop-blur" aria-label="Suivante">
              ▶
            </button>
            <button onClick={onClose} className="rounded-full bg-black/50 px-3 py-1.5 text-sm backdrop-blur" aria-label="Fermer">
              ✕
            </button>
          </div>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain">
          {/* photos : portrait officiel + photos par phase */}
          <div className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto">
            <div className="relative w-full shrink-0 snap-center">
              <CandidatePhoto candidate={c} className="aspect-[4/5] max-h-[50dvh] w-full" />
              <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-2 py-0.5 text-[11px] backdrop-blur">Portrait officiel</span>
            </div>
            {gallery.map((p) => (
              <div key={p.id} className="relative w-full shrink-0 snap-center">
                <img src={photoUrl(p.path)} alt="" className="aspect-[4/5] max-h-[50dvh] w-full bg-black object-contain" />
                <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-2 py-0.5 text-[11px] backdrop-blur">
                  {phaseById.get(p.phase)?.emoji} {phaseLabel(p.phase)} · par {p.user_name}
                </span>
                {adminPin && (
                  <button
                    onClick={() => confirm('Supprimer cette photo ?') && store.deletePhoto(p.id)}
                    className="absolute bottom-3 right-3 rounded-full bg-red-600/80 px-2 py-0.5 text-[11px]"
                  >
                    🗑 Suppr.
                  </button>
                )}
              </div>
            ))}
          </div>
          {gallery.length > 0 && (
            <p className="mt-1 text-center text-[11px] text-white/40">← glisse pour voir les {gallery.length} photo(s) de la soirée →</p>
          )}

          <div className="space-y-6 p-4">
            {/* identité */}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {isLive && <span className="rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-black">● EN DIRECT</span>}
                {status && <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${status.cls}`}>{status.text}</span>}
              </div>
              <div className="mt-1 text-sm font-semibold uppercase tracking-widest text-gold-2">Miss {c.region}</div>
              <h2 className="font-display text-3xl font-extrabold leading-tight">{c.name}</h2>
              <div className="mt-2 flex flex-wrap gap-2 text-sm">
                {c.age && <span className="rounded-full bg-white/8 px-3 py-1">🎂 {c.age} ans</span>}
                {c.height && <span className="rounded-full bg-white/8 px-3 py-1">📏 {c.height}</span>}
                <span className="rounded-full bg-white/8 px-3 py-1">📍 {c.region}</span>
              </div>
              {c.bio && <p className="mt-3 text-[15px] leading-relaxed text-white/80">{c.bio}</p>}
            </div>

            {/* note perso */}
            <section className="rounded-2xl border border-gold/20 bg-night/60 p-4">
              <div className="mb-3 flex items-baseline justify-between">
                <h3 className="font-bold">Ta note</h3>
                <span className="text-xs text-white/50">sur 10</span>
              </div>
              <ScorePicker value={st?.mine ?? null} onChange={(v) => store.vote(id, v)} />
            </section>

            {/* note du groupe */}
            <section>
              <div className="flex items-end gap-3">
                <div className="font-display text-5xl font-extrabold text-gold-grad">{fmtAvg(st?.avg)}</div>
                <div className="pb-1.5 text-sm text-white/60">
                  moyenne du groupe
                  <br />
                  {st?.count ?? 0} vote{(st?.count ?? 0) > 1 ? 's' : ''}
                </div>
              </div>
              {groupVotes.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {groupVotes.map((v) => (
                    <span
                      key={v.user_name}
                      className={`rounded-full px-2.5 py-1 text-xs ${v.user_name === user ? 'bg-gold text-night font-bold' : 'bg-white/8'}`}
                    >
                      <span style={{ color: v.user_name === user ? undefined : userColor(v.user_name) }}>{v.user_name}</span> · {v.score}
                    </span>
                  ))}
                </div>
              )}
            </section>

            {/* ajout photo */}
            <section className="rounded-2xl bg-white/5 p-3">
              <div className="flex items-center gap-2">
                <select
                  value={uploadPhase}
                  onChange={(e) => setUploadPhase(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-white/10 bg-night-2 px-2 py-2 text-sm"
                >
                  {PHASES.filter((p) => p.id !== 'avant').map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.emoji} {p.label}
                    </option>
                  ))}
                </select>
                <button
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  className="shrink-0 rounded-xl bg-rose px-3 py-2 text-sm font-bold disabled:opacity-50"
                >
                  {uploading ? 'Envoi…' : '📸 Ajouter une photo'}
                </button>
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
              </div>
              <p className="mt-1.5 text-[11px] text-white/40">Prends l'écran en photo : elle s'affichera chez tout le monde pour cette phase.</p>
            </section>

            {/* commentaires */}
            <section>
              <h3 className="mb-2 font-bold">💬 Commentaires ({thread.length})</h3>
              <div className="space-y-2">
                {thread.length === 0 && <p className="text-sm text-white/40">Sois le premier à balancer ton avis 😏</p>}
                {thread.map((m) => (
                  <div key={m.id} className={`rounded-2xl px-3 py-2 ${m.user_name === user ? 'ml-8 bg-gold/15' : 'mr-8 bg-white/6'}`}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold" style={{ color: userColor(m.user_name) }}>
                        {m.user_name}
                      </span>
                      <span className="flex items-center gap-2 text-white/40">
                        {timeAgo(m.created_at)}
                        {adminPin && (
                          <button onClick={() => store.deleteComment(m.id)} className="text-red-400">
                            ✕
                          </button>
                        )}
                      </span>
                    </div>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-[15px]">{m.content}</p>
                  </div>
                ))}
                <div ref={commentsEnd} />
              </div>
            </section>
          </div>
        </div>

        {/* saisie commentaire */}
        <form
          className="safe-bottom flex gap-2 border-t border-white/10 bg-night-2 p-3"
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
        >
          <input
            value={draft}
            maxLength={500}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Un avis sur ${c.name.split(' ')[0]} ?`}
            className="min-w-0 flex-1 rounded-full border border-white/10 bg-white/5 px-4 py-2.5 outline-none focus:border-gold"
          />
          <button disabled={!draft.trim() || sending} className="rounded-full bg-gold px-4 font-bold text-night disabled:opacity-40">
            ➤
          </button>
        </form>
      </div>
    </div>
  )
}
