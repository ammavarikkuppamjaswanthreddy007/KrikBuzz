import { useEffect, useState } from 'react';
import type { InningsScorecard, MatchRecord, TeamInfo } from '../../types/cricket';
import { PlayerLink } from '../common/PlayerLink';
import { TeamBadge } from '../common/TeamBadge';

interface ScorecardViewProps {
  match: MatchRecord;
}

function InningsColumn({
  card,
  team,
  opposingTeam,
  isCurrentInnings,
  isCompleted,
}: {
  card: InningsScorecard;
  team: TeamInfo;
  opposingTeam: TeamInfo;
  isCurrentInnings: boolean;
  isCompleted: boolean;
}) {
  return (
    <div
      className={`glass-light rounded-[6px] overflow-hidden flex flex-col ${
        isCurrentInnings && !isCompleted ? 'ring-2 ring-[#0f8a4f]/60' : ''
      }`}
    >
      {/* Team header */}
      <div className="px-4 py-3.5 bg-[#0f1a2b] text-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <TeamBadge team={team} size="sm" onDark />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[14.5px] font-bold truncate">
                {card.battingTeamName}
              </h3>
              {isCurrentInnings && !isCompleted && (
                <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] px-1.5 py-0.5 rounded-[2px] bg-[#0d2f22] border border-[#1fb86c] text-[#2dd483]">
                  Current Innings
                </span>
              )}
              {isCompleted && (
                <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] px-1.5 py-0.5 rounded-[2px] bg-white/10 text-[#cbd5e1]">
                  Innings {card.inningsNumber}
                </span>
              )}
            </div>
          </div>
        </div>
        <span className="font-mono num-tabular text-[13px] font-bold text-white shrink-0">
          {card.totalRuns}/{card.wickets}{' '}
          <span className="text-[11.5px] font-normal text-[#c3d0e0]">
            ({card.overs} ov · RR {card.runRate.toFixed(2)})
          </span>
        </span>
      </div>

      {/* Batting Table — clean aligned columns */}
      <div className="overflow-x-auto scroll-slim">
        <table className="w-full table-fixed text-left border-collapse min-w-[540px]">
          <colgroup>
            <col className="w-[42%]" />
            <col className="w-[11%]" />
            <col className="w-[11%]" />
            <col className="w-[10%]" />
            <col className="w-[10%]" />
            <col className="w-[16%]" />
          </colgroup>
          <thead>
            <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#64748b]">
              <th className="py-2.5 px-4">Batter</th>
              <th className="py-2.5 px-2.5 text-right">Runs</th>
              <th className="py-2.5 px-2.5 text-right">Balls</th>
              <th className="py-2.5 px-2.5 text-right">4s</th>
              <th className="py-2.5 px-2.5 text-right">6s</th>
              <th className="py-2.5 px-4 text-right">SR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef2f6] text-[13px]">
            {card.batters.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 px-4 text-center text-[12.5px] text-[#64748b]">
                  Batting scorecard unavailable for this innings yet.
                </td>
              </tr>
            ) : (
              card.batters.map((b) => {
                const isBatting = !b.isOut && isCurrentInnings && !isCompleted;
                return (
                  <tr
                    key={b.id}
                    className={`hover:bg-[#f8fafc] ui-transition ${
                      !b.isOut
                        ? isBatting
                          ? 'bg-[#e8f6ef]/65 border-l-[3px] border-l-[#0f8a4f]'
                          : 'bg-[#e8f6ef]/35'
                        : ''
                    }`}
                  >
                    <td className="py-2.5 px-4 align-top">
                      <div className="font-semibold text-[#0f1722] flex items-center gap-1 min-w-0">
                        <span className="truncate">
                          <PlayerLink name={b.name} />
                        </span>
                        {!b.isOut && (
                          <span
                            className="font-mono font-bold text-[#0c7542] shrink-0"
                            title="Not out"
                          >
                            *
                          </span>
                        )}
                        {b.isStriker && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-[#0f8a4f] shrink-0 ml-0.5"
                            title="On strike"
                          />
                        )}
                      </div>
                      <div
                        className={`text-[11px] leading-snug mt-0.5 truncate ${
                          b.isOut ? 'text-[#64748b]' : 'text-[#0c7542] font-medium'
                        }`}
                        title={b.dismissal}
                      >
                        {b.dismissal}
                      </div>
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono num-tabular font-bold text-[#0f1722] align-middle">
                      {b.runs}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#475569] align-middle">
                      {b.balls}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#475569] align-middle">
                      {b.fours}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#475569] align-middle">
                      {b.sixes}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono num-tabular text-[#334155] align-middle">
                      {b.strikeRate.toFixed(1)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Extras, Total & Did Not Bat */}
      <div className="border-t border-[#e2e8f0] divide-y divide-[#eef2f6] text-[12px]">
        <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 bg-[#f8fafc]">
          <span className="text-[#475569] font-medium">Extras</span>
          <span className="font-mono num-tabular text-[#0f1722]">
            <strong>{card.extras.total}</strong>{' '}
            <span className="text-[#64748b]">
              (b {card.extras.byes}, lb {card.extras.legByes}, w {card.extras.wides}, nb{' '}
              {card.extras.noBalls})
            </span>
          </span>
        </div>
        <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-[#eef2f6]">
          <span className="text-[12.5px] font-bold text-[#0f1722]">Total</span>
          <span className="font-mono num-tabular text-[12.5px] font-bold text-[#0f1722]">
            {card.totalRuns}/{card.wickets}{' '}
            <span className="font-medium text-[#475569]">
              ({card.overs} ov, RR {card.runRate.toFixed(2)})
            </span>
          </span>
        </div>
        {card.didNotBat.length > 0 && (
          <div className="px-3.5 py-2.5 text-[#475569] leading-relaxed">
            <span className="text-[#0f1722] font-semibold">Did not bat: </span>
            {card.didNotBat.join(', ')}
          </div>
        )}
      </div>

      {/* Fall of Wickets */}
      {card.fallOfWickets.length > 0 && (
        <div className="px-3.5 py-3 border-t border-[#e2e8f0] bg-white space-y-2">
          <h4 className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#64748b]">
            Fall of Wickets
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {card.fallOfWickets.map((fow) => (
              <span
                key={fow.wicketNumber}
                className="inline-flex items-baseline gap-1 px-2 py-0.5 rounded-[3px] bg-[#f8fafc] border border-[#e2e8f0] text-[11px]"
              >
                <span className="font-mono font-bold text-[#9b6206] num-tabular">
                  {fow.score}
                </span>
                <span className="text-[#0f1722] font-medium">{fow.batter}</span>
                <span className="font-mono text-[10px] text-[#64748b]">({fow.over})</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Bowling Figures (clearly opposing team bowling against this innings) */}
      <div className="border-t border-[#e2e8f0] mt-auto">
        <div className="px-3.5 py-2 bg-[#16243a] text-white flex items-center justify-between">
          <h4 className="text-[12px] font-bold">{opposingTeam.name} Bowling</h4>
          <span className="font-mono text-[10.5px] text-[#9cb0c9]">vs {team.shortName}</span>
        </div>
        <div className="overflow-x-auto scroll-slim">
          <table className="w-full table-fixed text-left border-collapse min-w-[480px]">
            <colgroup>
              <col className="w-[42%]" />
              <col className="w-[12%]" />
              <col className="w-[10%]" />
              <col className="w-[11%]" />
              <col className="w-[10%]" />
              <col className="w-[15%]" />
            </colgroup>
            <thead>
              <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#64748b]">
                <th className="py-2 px-4">Bowler</th>
                <th className="py-2 px-2.5 text-right">O</th>
                <th className="py-2 px-2.5 text-right">M</th>
                <th className="py-2 px-2.5 text-right">R</th>
                <th className="py-2 px-2.5 text-right">W</th>
                <th className="py-2 px-4 text-right">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef2f6] text-[13px]">
              {card.bowlers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-5 px-4 text-center text-[12.5px] text-[#64748b]">
                    Bowling figures unavailable for this innings yet.
                  </td>
                </tr>
              ) : (
                card.bowlers.map((bw) => (
                  <tr
                    key={bw.id}
                    className={`hover:bg-[#f8fafc] ui-transition ${
                      bw.isCurrent && isCurrentInnings && !isCompleted
                        ? 'bg-[#e8f6ef]/55 border-l-[3px] border-l-[#0f8a4f]'
                        : ''
                    }`}
                  >
                    <td className="py-2.5 px-4 font-semibold text-[#0f1722] truncate">
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <span className="truncate">
                          <PlayerLink name={bw.name} />
                        </span>
                        {bw.isCurrent && isCurrentInnings && !isCompleted && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#0f8a4f] shrink-0" title="Currently bowling" />
                        )}
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#334155]">
                      {bw.overs}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#64748b]">
                      {bw.maidens}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#475569]">
                      {bw.runs}
                    </td>
                    <td
                      className={`py-2.5 px-2.5 text-right font-mono num-tabular font-bold ${
                        bw.wickets >= 2 ? 'text-[#9b6206]' : 'text-[#0f1722]'
                      }`}
                    >
                      {bw.wickets}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono num-tabular font-bold text-[#0f1722]">
                      {bw.economy.toFixed(2)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/**
 * Dual side-by-side team scorecard.
 * - Upcoming matches: two team squad columns (Confirmed Playing XI vs Announced Squad), zero fake stats.
 * - 1st innings live: batting team left, opposing team ("Yet to bat") right.
 * - 2nd innings live: 1st innings left, chasing team right with "CURRENT INNINGS" highlight.
 * - Completed: both innings side by side.
 */
export function ScorecardView({ match }: ScorecardViewProps) {
  const scorecards = [...(match.scorecards ?? [])].sort(
    (a, b) => a.inningsNumber - b.inningsNumber
  );

  // UPCOMING MATCH: Side-by-side squad lists with zero match statistics
  if (scorecards.length === 0) {
    if (match.status === 'UPCOMING') {
      return (
        <div className="glass-light rounded-[6px] overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 bg-[#0f1a2b] text-white flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[14px] font-bold">Squads &amp; Playing XI</h3>
            <span className="text-[11.5px] font-mono text-[#9cb0c9]">
              Match has not started · Scores appear at first ball
            </span>
          </div>

          <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
            {[match.teamA, match.teamB].map((team) => {
              const confirmedXi = team.playingXi ?? [];
              const announcedSquad =
                team.squad && team.squad.length > 0
                  ? team.squad
                  : team.captain
                    ? [{ name: team.captain, role: 'Captain' }]
                    : [];
              const hasRealFullSquad = Boolean(team.squad && team.squad.length > 0);
              return (
                <div
                  key={team.id}
                  className="rounded-[5px] border border-[#e2e8f0] bg-white overflow-hidden"
                >
                  <div className="px-3.5 py-2.5 bg-[#f8fafc] border-b border-[#e2e8f0] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <TeamBadge team={team} size="sm" />
                      <h4 className="text-[14px] font-bold text-[#0f1722] truncate">
                        {team.name}
                      </h4>
                    </div>
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.04em] text-[#64748b] shrink-0">
                      {confirmedXi.length > 0
                        ? `XI (${confirmedXi.length})`
                        : hasRealFullSquad
                          ? `Squad (${announcedSquad.length})`
                          : 'Squad'}
                    </span>
                  </div>

                  <div className="p-3.5 space-y-3 text-[13px]">
                    {confirmedXi.length > 0 && (
                      <div>
                        <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#0c7542] mb-1.5">
                          Confirmed Playing XI
                        </div>
                        <ul className="divide-y divide-[#eef2f6]">
                          {confirmedXi.map((p) => (
                            <li
                              key={p.name}
                              className="py-1.5 flex items-center justify-between gap-2 text-[13px]"
                            >
                              <span className="font-medium text-[#0f1722]">{p.name}</span>
                              {p.role && (
                                <span className="text-[11px] text-[#64748b]">{p.role}</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className={confirmedXi.length > 0 ? 'pt-2.5 border-t border-[#eef2f6]' : ''}>
                      <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#64748b] mb-1.5">
                        {confirmedXi.length > 0 ? 'Remaining Announced Squad' : 'Announced Squad'}
                      </div>
                      {announcedSquad.length > 0 ? (
                        <ul className="divide-y divide-[#eef2f6]">
                          {announcedSquad.map((p) => (
                            <li
                              key={p.name}
                              className="py-1.5 flex items-center justify-between gap-2 text-[13px]"
                            >
                              <span className="font-medium text-[#0f1722]">{p.name}</span>
                              {p.role && (
                                <span className="text-[11px] font-medium text-[#0c7542]">
                                  {p.role}
                                </span>
                              )}
                            </li>
                          ))}
                          {!hasRealFullSquad && (
                            <li className="pt-2 text-[11.5px] text-[#64748b] italic">
                              Remaining squad information unavailable.
                            </li>
                          )}
                        </ul>
                      ) : (
                        <p className="text-[12px] text-[#64748b] italic">
                          Squad information unavailable
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    return (
      <div className="bg-white border border-[#e2e8f0] rounded-[4px] p-10 text-center shadow-[0_1px_2px_rgba(15,23,34,0.04)]">
        <h3 className="text-[16px] font-bold text-[#0f1722]">
          Full scorecard unavailable for this fixture
        </h3>
        <p className="mt-1.5 text-[13px] text-[#64748b] max-w-md mx-auto">
          Innings-by-innings batting and bowling tables appear once live scoring starts.
        </p>
      </div>
    );
  }

  const getTeam = (teamId: string): TeamInfo =>
    match.teamA.id === teamId ? match.teamA : match.teamB;
  const getOpp = (teamId: string): TeamInfo =>
    match.teamA.id === teamId ? match.teamB : match.teamA;

  const isCompleted = match.status === 'COMPLETED';
  const activeInningsIdx = match.activeInningsIndex ?? scorecards.length - 1;
  const activeTeamId = match.innings[activeInningsIdx]?.battingTeamId;
  const defaultInningsNum =
    scorecards.find((s) => s.battingTeamId === activeTeamId)?.inningsNumber ??
    scorecards[scorecards.length - 1]?.inningsNumber ??
    1;

  const [selectedInningsNum, setSelectedInningsNum] = useState<number>(defaultInningsNum);
  const [userPickedInnings, setUserPickedInnings] = useState(false);

  // Reset selection when switching to a different match
  useEffect(() => {
    setUserPickedInnings(false);
    setSelectedInningsNum(defaultInningsNum);
  }, [match.id, defaultInningsNum]);

  // Keep following the current innings automatically until the user manually chooses another tab
  useEffect(() => {
    if (!userPickedInnings) {
      setSelectedInningsNum(defaultInningsNum);
    }
  }, [defaultInningsNum, userPickedInnings]);

  const activeCard =
    scorecards.find((s) => s.inningsNumber === selectedInningsNum) ??
    scorecards.find((s) => s.inningsNumber === defaultInningsNum) ??
    scorecards[0];

  const onlyFirstInnings = scorecards.length === 1;
  const waitingTeam = onlyFirstInnings ? getOpp(scorecards[0].battingTeamId) : null;

  return (
    <div className="space-y-4">
      {/* Innings Selection Bar — current batting innings selected by default */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Select innings scorecard"
        >
          {scorecards.map((card) => {
            const team = getTeam(card.battingTeamId);
            const selected = activeCard?.inningsNumber === card.inningsNumber;
            const isLiveCurrent = !isCompleted && card.inningsNumber === defaultInningsNum;
            return (
              <button
                key={`${match.id}-inn-${card.inningsNumber}`}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setUserPickedInnings(true);
                  setSelectedInningsNum(card.inningsNumber);
                }}
                className={`px-3.5 py-2 rounded-[6px] border flex items-center gap-2.5 text-left ui-transition ${
                  selected
                    ? 'bg-[#0f1a2b] border-[#0f1a2b] text-white shadow-[0_2px_8px_rgba(15,26,43,0.18)]'
                    : 'bg-white border-[#dce3ec] text-[#0f1722] hover:border-[#0f8a4f]/60 hover:bg-[#f8fafc]'
                }`}
              >
                <TeamBadge team={team} size="sm" onDark={selected} />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[13px] font-bold whitespace-nowrap">
                      {card.battingTeamName}
                    </span>
                    {isLiveCurrent && (
                      <span
                        className={`font-mono text-[9px] font-semibold uppercase px-1.5 py-[1px] rounded-[2px] ${
                          selected
                            ? 'bg-[#0d2f22] text-[#2dd483] border border-[#1fb86c]/70'
                            : 'bg-[#e8f6ef] text-[#0c7542] border border-[#b6e3cb]'
                        }`}
                      >
                        Batting
                      </span>
                    )}
                  </div>
                  <div
                    className={`font-mono num-tabular text-[11.5px] ${
                      selected ? 'text-[#cbd5e1]' : 'text-[#475569]'
                    }`}
                  >
                    {card.totalRuns}/{card.wickets} ({card.overs} ov)
                  </div>
                </div>
              </button>
            );
          })}

          {waitingTeam && (
            <div className="px-3.5 py-2 rounded-[6px] border border-dashed border-[#cbd5e1] bg-[#f8fafc] flex items-center gap-2 text-[12px] text-[#64748b]">
              <TeamBadge team={waitingTeam} size="sm" />
              <div>
                <div className="font-semibold text-[#334155]">{waitingTeam.name}</div>
                <div className="font-mono text-[10.5px] text-[#9b6206]">Yet to bat</div>
              </div>
            </div>
          )}
        </div>

        {match.stats?.partnership && match.status === 'LIVE' && (
          <span className="font-mono font-semibold text-[12px] text-[#0f1722] bg-white border border-[#e2e8f0] px-2.5 py-1.5 rounded-[4px] num-tabular">
            Partnership: {match.stats.partnership.runs} ({match.stats.partnership.balls}b)
          </span>
        )}
      </div>

      {/* Selected Innings Complete Scorecard */}
      {activeCard && (
        <div key={`${match.id}-card-${activeCard.inningsNumber}`} className="kbz-innings-enter">
          <InningsColumn
            card={activeCard}
            team={getTeam(activeCard.battingTeamId)}
            opposingTeam={getOpp(activeCard.battingTeamId)}
            isCurrentInnings={!isCompleted && activeCard.inningsNumber === defaultInningsNum}
            isCompleted={isCompleted}
          />
        </div>
      )}
    </div>
  );
}
