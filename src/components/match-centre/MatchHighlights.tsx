import { useMemo } from 'react';
import { ArrowRight, Award, Flame, Star, Zap } from 'lucide-react';
import type { MatchRecord } from '../../types/cricket';

interface HighlightCard {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  metric: string;
  tone: 'green' | 'amber' | 'navy';
  targetTab: 'commentary' | 'scorecard';
}

interface MatchHighlightsProps {
  match: MatchRecord;
  onJumpToTab: (tab: 'commentary' | 'scorecard') => void;
}

/**
 * Match Highlights — surfaces the highest-impact events and standout
 * performers from the actual match commentary and scorecard datasets.
 */
export function MatchHighlights({ match, onJumpToTab }: MatchHighlightsProps) {
  const highlights = useMemo<HighlightCard[]>(() => {
    const cards: HighlightCard[] = [];

    // 1. Top scorer from scorecards
    const allBatters = (match.scorecards ?? []).flatMap((sc) =>
      sc.batters.map((b) => ({ ...b, team: sc.battingTeamName }))
    );
    if (allBatters.length > 0) {
      const topBatter = [...allBatters].sort((a, b) => b.runs - a.runs)[0];
      cards.push({
        id: 'hl-top-batter',
        tag: 'Top Knock',
        title: `${topBatter.name} (${topBatter.team})`,
        subtitle: `${topBatter.fours} fours · ${topBatter.sixes} sixes · SR ${topBatter.strikeRate.toFixed(1)}`,
        metric: `${topBatter.runs}${topBatter.isOut ? '' : '*'} (${topBatter.balls})`,
        tone: 'green',
        targetTab: 'scorecard',
      });
    }

    // 2. Best bowler from scorecards
    const allBowlers = (match.scorecards ?? []).flatMap((sc) => sc.bowlers);
    if (allBowlers.length > 0) {
      const bestBowler = [...allBowlers].sort((a, b) =>
        b.wickets !== a.wickets ? b.wickets - a.wickets : a.economy - b.economy
      )[0];
      cards.push({
        id: 'hl-best-bowler',
        tag: 'Best Bowling',
        title: bestBowler.name,
        subtitle: `${bestBowler.overs} overs · ${bestBowler.dots} dots · Econ ${bestBowler.economy.toFixed(2)}`,
        metric: `${bestBowler.wickets}/${bestBowler.runs}`,
        tone: 'navy',
        targetTab: 'scorecard',
      });
    }

    // 3. Key turning-point wicket or six from commentary
    const bigWicket = (match.commentary ?? []).find((c) => c.isWicket);
    if (bigWicket) {
      cards.push({
        id: `hl-wkt-${bigWicket.id}`,
        tag: 'Key Wicket',
        title: bigWicket.headline,
        subtitle: `${bigWicket.bowler} to ${bigWicket.batter}`,
        metric: `Ov ${bigWicket.over}`,
        tone: 'amber',
        targetTab: 'commentary',
      });
    }

    const bigSix = (match.commentary ?? []).find((c) => c.runs === 6);
    if (bigSix) {
      cards.push({
        id: `hl-six-${bigSix.id}`,
        tag: 'Momentum Six',
        title: bigSix.headline,
        subtitle: `${bigSix.batter} off ${bigSix.bowler}`,
        metric: `Ov ${bigSix.over}`,
        tone: 'green',
        targetTab: 'commentary',
      });
    }

    const milestone = (match.commentary ?? []).find((c) => c.isMilestone);
    if (milestone) {
      cards.push({
        id: `hl-ms-${milestone.id}`,
        tag: 'Milestone',
        title: milestone.headline,
        subtitle: `${milestone.batter} · ${milestone.bowler}`,
        metric: `Ov ${milestone.over}`,
        tone: 'navy',
        targetTab: 'commentary',
      });
    }

    return cards.slice(0, 4);
  }, [match]);

  if (highlights.length === 0) return null;

  return (
    <div className="glass-light rounded-[6px] overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 bg-[#f8fafc] border-b border-[#e2e8f0] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Star className="w-4 h-4 text-[#b87508]" />
          <div>
            <h3 className="text-[14px] font-bold text-[#0f1722] leading-none">
              Match Highlights
            </h3>
            <p className="mt-1 text-[11px] text-[#64748b]">
              {match.dataSource === 'SPORTSCORE_LIVE'
                ? 'Standout performances from current match scorecards'
                : 'Standout performances & turning points (DEMO / SIMULATED)'}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-px bg-[#e2e8f0]">
        {highlights.map((hl) => {
          const Icon =
            hl.tone === 'amber' ? Flame : hl.tone === 'green' ? Zap : Award;
          const badgeClass =
            hl.tone === 'amber'
              ? 'bg-[#fef6e7] text-[#9b6206] border-[#f2d49b]'
              : hl.tone === 'green'
                ? 'bg-[#e8f6ef] text-[#0c7542] border-[#b6e3cb]'
                : 'bg-[#eef2f6] text-[#0f1a2b] border-[#cbd5e1]';

          return (
            <button
              key={hl.id}
              type="button"
              onClick={() => onJumpToTab(hl.targetTab)}
              className="group bg-white hover:bg-[#f8fafc] p-4 text-left flex flex-col justify-between gap-3 ui-transition"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] border text-[10px] font-mono font-semibold uppercase ${badgeClass}`}
                  >
                    <Icon className="w-3 h-3" />
                    {hl.tag}
                  </span>
                  <span className="font-mono num-tabular text-[13px] font-bold text-[#0f1722]">
                    {hl.metric}
                  </span>
                </div>
                <p className="text-[13px] font-bold text-[#0f1722] leading-snug">
                  {hl.title}
                </p>
                <p className="text-[12px] text-[#64748b] truncate">{hl.subtitle}</p>
              </div>

              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0f8a4f]">
                Jump to {hl.targetTab === 'commentary' ? 'Commentary' : 'Scorecard'}
                <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 ui-transition" />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
