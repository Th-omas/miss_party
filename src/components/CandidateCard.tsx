import type { Candidate } from '../lib/types'
import { useStore } from '../lib/store'
import { displayPhoto, fmtAvg, statusLabel } from '../lib/helpers'
import { CandidatePhoto } from './CandidatePhoto'

export function CandidateCard({ candidate, nComments, onOpen }: { candidate: Candidate; nComments: number; onOpen: () => void }) {
  const { stats, statuses, photos, live } = useStore()
  const st = stats.get(candidate.id)
  const status = statusLabel(statuses.get(candidate.id))
  const isLive = live.active_candidate_id === candidate.id
  return (
    <button
      onClick={onOpen}
      className={`group relative overflow-hidden rounded-2xl bg-night-2 text-left shadow-lg ring-1 transition active:scale-[.98] ${
        isLive ? 'ring-2 ring-red-500 animate-live' : 'ring-white/10'
      }`}
    >
      <CandidatePhoto candidate={candidate} src={displayPhoto(candidate, photos, live.phase)} className="aspect-[3/4] w-full" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" />

      <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
        {isLive && <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-black tracking-wider">● DIRECT</span>}
        {status && <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${status.cls}`}>{status.text}</span>}
      </div>

      <div className="absolute right-2 top-2 flex flex-col items-end gap-1">
        {st?.mine != null ? (
          <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-black text-night shadow">✓ {st.mine}</span>
        ) : (
          <span className="rounded-full bg-black/50 px-2 py-0.5 text-[10px] text-white/70 backdrop-blur">à noter</span>
        )}
      </div>

      <div className="absolute inset-x-0 bottom-0 p-2.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-gold-2/90">{candidate.region}</div>
        <div className="truncate font-display text-base font-bold leading-tight">{candidate.name}</div>
        <div className="mt-1 flex items-center gap-2 text-xs text-white/70">
          <span className="font-bold text-white">★ {fmtAvg(st?.avg)}</span>
          <span>({st?.count ?? 0})</span>
          {nComments > 0 && <span>💬 {nComments}</span>}
        </div>
      </div>
    </button>
  )
}
