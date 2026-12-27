import { useMemo, useState } from 'react';
import { Activity, ArrowRight, Award, Flame, Zap } from 'lucide-react';
import type { MatchRecord } from '../../types/cricket';

type PulseKind = 'ALL' | 'WICKET' | 'BOUNDARY' | 'MILESTONE';

interface PulseEvent {
  id: string;
  kind: Exclude<PulseKind, 'ALL'>;
  sortKey: number;
  label: string;
  title: string;
  detail: string;
  shift?: string;
  targetTab: 'commentary' | 'scorecard';
}

interface MatchPulseProps {
  match: MatchRecord;
  onJumpToTab: (tab: 'commentary' | 'scorecard') => void;
}

/**
 * Match Pulse — original Krikbuzz Live chronological visual timeline built
 * strictly from the active fixture's ball-by-ball commentary, fall-of-wickets,
 * and active partnership data.
 */
export function MatchPulse({ match, onJumpToTab }: MatchPulseProps) {
  const [filter, setFilter] = useState<PulseKind>('ALL');

  const events = useMemo<PulseEvent[]>(() => {
    const list: PulseEvent[] = [];

    for (const c of match.commentary ?? []) {
      if (c.isWicket) {
        list.push({
          id: `pulse-${c.id}`,
          kind: 'WICKET',
          sortKey: c.overNumber * 10 + c.ballNumber,
          label: `Ov ${c.over}`,
          title: c.headline,
          detail: `${c.bowler} to ${c.batter}`,
          shift: c.winProbShift,
          targetTab: 'commentary',
        });
      } else if (c.isMilestone) {
        list.push({
          id: `pulse-${c.id}`,
          kind: 'MILESTONE',
          sortKey: c.overNumber * 10 + c.ballNumber,
          label: `Ov ${c.over}`,
          title: c.headline,
          detail: `${c.batter} · ${c.bowler}`,
          shift: c.winProbShift,
          targetTab: 'commentary',
        });
      } else if (c.isBoundary) {
        list.push({
          id: `pulse-${c.id}`,
          kind: 'BOUNDARY',
          sortKey: c.overNumber * 10 + c.ballNumber,
          label: `Ov ${c.over}`,
          title: `${c.runs === 6 ? 'SIX' : 'FOUR'} · ${c.headline}`,
          detail: `${c.batter} off ${c.bowler}`,
          shift: c.winProbShift,
          targetTab: 'commentary',
        });
      }
    }

    // Add current partnership callout if available
    if (match.stats?.partnership && match.stats.partnership.runs >= 30) {
      list.push({
        id: 'pulse-partnership',
        kind: 'MILESTONE',
        sortKey: 9999,
        label: 'Active',
        title: `${match.stats.partnership.runs}-run partnership (${match.stats.partnership.balls} balls)`,
        detail: `${match.stats.partnership.batterA} (${match.stats.partnership.batterARuns}) & ${match.stats.partnership.batterB} (${match.stats.partnership.batterBRuns})`,
        targetTab: 'scorecard',
      });
    }

    // Fallback to scorecard fall-of-wickets when commentary is sparse
    if (list.length === 0 && match.scorecards?.length) {
      for (const fow of match.scorecards[0].fallOfWickets) {
        const parsedOver = Number.parseFloat(fow.over) || 0;
        list.push({
          id: `pulse-fow-${fow.wicketNumber}`,
          kind: 'WICKET',
          sortKey: parsedOver * 10,
          label: `Ov ${fow.over}`,
          title: `Wicket #${fow.wicketNumber} · ${fow.batter} (${fow.score})`,
          detail: `${match.scorecards[0].battingTeamName} innings`,
          targetTab: 'scorecard',
        });
      }
    }

    return list.sort((a, b) => b.sortKey - a.sortKey);
  }, [match]);

  const filtered =
    filter === 'ALL' ? events : events.filter((e) => e.kind === filter);

  return (
    <div className="glass-light rounded-[6px] overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 bg-[#f8fafc] border-b border-[#e2e8f0] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#0f8a4f]" />
          <div>
            <h3 className="text-[14px] font-bold text-[#0f1722] leading-none">
              Match Pulse
            </h3>
            <p className="mt-1 text-[11px] text-[#64748b]">
              {match.dataSource === 'SPORTSCORE_LIVE'
                ? 'Chronological timeline from available match data'
                : 'Chronological timeline of wickets, boundaries & milestones (DEMO / SIMULATED)'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {(
            [
              { id: 'ALL', label: 'All' },
              { id: 'WICKET', label: 'Wickets' },
              { id: 'BOUNDARY', label: '4s & 6s' },
              { id: 'MILESTONE', label: 'Milestones' },
            ] as { id: PulseKind; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`px-2.5 py-1 rounded-[3px] border font-medium ui-transition ${
                filter === item.id
                  ? 'bg-[#0f1a2b] border-[#0f1a2b] text-white'
                  : 'bg-white border-[#e2e8f0] text-[#475569] hover:border-[#cbd5e1]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 text-center text-[13px] text-[#64748b]">
          No pulse events available for this filter yet.
        </div>
      ) : (
        <ol className="relative p-4 sm:p-5 space-y-3">
          {filtered.map((ev, idx) => {
            const dotClass =
              ev.kind === 'WICKET'
                ? 'bg-[#b87508] text-white'
                : ev.kind === 'BOUNDARY'
                  ? 'bg-[#0f8a4f] text-white'
                  : 'bg-[#0f1a2b] text-[#f4b942]';
            const Icon =
              ev.kind === 'WICKET' ? Flame : ev.kind === 'BOUNDARY' ? Zap : Award;

            return (
              <li key={ev.id} className="relative flex items-start gap-3.5">
                {idx < filtered.length - 1 && (
                  <span
                    className="absolute left-[13px] top-7 bottom-[-14px] w-[2px] bg-[#e2e8f0]"
                    aria-hidden="true"
                  />
                )}

                <span
                  className={`relative z-10 w-7 h-7 rounded-full shrink-0 inline-flex items-center justify-center ${dotClass}`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>

                <button
                  type="button"
                  onClick={() => onJumpToTab(ev.targetTab)}
                  className="group flex-1 text-left p-3 rounded-[4px] bg-[#f8fafc] hover:bg-[#eef2f6] border border-[#e2e8f0] ui-transition"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#0f1722]">
                        {ev.label}
                      </span>
                      {ev.shift && (
                        <span
                          className={`px-1.5 py-[1px] rounded-[2px] font-mono text-[10px] font-semibold ${
                            ev.shift.startsWith('IND')
                              ? 'bg-[#e8f6ef] text-[#0c7542]'
                              : 'bg-[#fef6e7] text-[#9b6206]'
                          }`}
                        >
                          {ev.shift}
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0f8a4f]">
                      {ev.targetTab === 'commentary' ? 'Commentary' : 'Scorecard'}
                      <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 ui-transition" />
                    </span>
                  </div>
                  <p className="mt-1 text-[13px] font-bold text-[#0f1722]">{ev.title}</p>
                  <p className="mt-0.5 text-[12px] text-[#64748b]">{ev.detail}</p>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
