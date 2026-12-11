import type { Candidate } from '../lib/types'
import { useStore } from '../lib/store'
import { displayPhoto, statusLabel } from '../lib/helpers'
import { isEligible } from '../lib/game'
import { CandidatePhoto } from './CandidatePhoto'

export function CandidateCard({ candidate, nComments, onOpen }: { candidate: Candidate; nComments: number; onOpen: () => void }) {
  const { statuses, photos, live, myBets, groupBets, predictions, user } = useStore()
  const stage = live.game_stage ?? 1
  const eligible = stage <= 3 && isEligible(stage, candidate.id, statuses)
  const bet = stage <= 2 ? myBets(stage).get(candidate.id) ?? 0 : 0
  // Notes du groupe de la dernière phase verrouillée (révélées)
  const revealedStage = Math.min(stage - 1, 2)
  const group = revealedStage >= 1 ? groupBets(revealedStage).get(candidate.id) : undefined
  const pick = predictions.find((p) => p.user_name === user)
  const status = statusLabel(statuses.get(candidate.id))
  const isLive = live.active_candidate_id === candidate.id
  return (
    <button
      onClick={onOpen}
      className={`group relative overflow-hidden rounded-2xl bg-night-2 text-left shadow-lg ring-1 transition active:scale-[.98] ${
        isLive ? 'ring-2 ring-red-500 animate-live' : bet ? 'ring-gold/60' : 'ring-white/10'
      }`}
    >
      <CandidatePhoto candidate={candidate} src={displayPhoto(candidate, photos, live.phase)} className="aspect-[3/4] w-full" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" />

      <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
        {isLive && <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-black tracking-wider">● DIRECT</span>}
        {status && <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${status.cls}`}>{status.text}</span>}
      </div>

      <div className="absolute right-2 top-2 flex flex-col items-end gap-1">
        {stage <= 2 && bet > 0 && <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-black text-night shadow">✓ {bet}/10</span>}
        {stage <= 2 && bet === 0 && eligible && (
          <span className="rounded-full bg-black/50 px-2 py-0.5 text-[10px] text-white/70 backdrop-blur">à noter</span>
        )}
        {pick?.candidate_id === candidate.id && <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-black text-night">👑 mon prono</span>}
        {pick?.runner_up_id === candidate.id && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-black text-night">🥈 mon prono</span>}
      </div>

      <div className="absolute inset-x-0 bottom-0 p-2.5">
        <div className="font-display text-xl font-extrabold uppercase leading-[1.05] tracking-wide text-gold-2 drop-shadow-[0_2px_4px_rgba(0,0,0,.9)] [overflow-wrap:anywhere]">
          {candidate.region}
        </div>
        <div className="truncate text-xs font-medium text-white/80">{candidate.name}</div>
        {(group || nComments > 0) && (
          <div className="mt-1 flex items-center gap-2 text-xs text-white/70">
            {group && (
              <span>
                👯 <b className="text-white">{group.pts}</b> pts
              </span>
            )}
            {nComments > 0 && <span>💬 {nComments}</span>}
          </div>
        )}
      </div>
    </button>
  )
}
