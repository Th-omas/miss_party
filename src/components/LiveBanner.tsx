import { candidateById, phaseById } from '../lib/config'
import { useStore } from '../lib/store'
import { displayPhoto } from '../lib/helpers'
import { CandidatePhoto } from './CandidatePhoto'

export function LiveBanner({ onOpen }: { onOpen: (id: string) => void }) {
  const { live, myBets, photos } = useStore()
  const c = live.active_candidate_id ? candidateById.get(live.active_candidate_id) : undefined
  if (!c) return null
  const stage = live.game_stage ?? 1
  const mine = stage <= 2 ? myBets(stage).get(c.id) : undefined
  const phase = phaseById.get(live.phase)
  return (
    <button
      onClick={() => onOpen(c.id)}
      className="mx-3 mb-2 flex w-[calc(100%-1.5rem)] items-center gap-3 rounded-2xl bg-gradient-to-r from-red-600 to-rose p-2 pr-3 text-left shadow-lg shadow-red-900/40 animate-fade-in"
    >
      <CandidatePhoto candidate={c} src={displayPhoto(c, photos, live.phase)} className="h-12 w-10 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-[10px] font-black tracking-widest">
          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-white" /> EN DIRECT
          {phase && <span className="truncate font-semibold tracking-normal opacity-80">· {phase.emoji} {phase.label}</span>}
        </div>
        <div className="truncate font-bold leading-tight">Miss {c.region} — {c.name}</div>
      </div>
      <span className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-black text-red-600">{mine ? `✓ ${mine}/10` : stage <= 2 ? 'Noter →' : 'Voir →'}</span>
    </button>
  )
}
