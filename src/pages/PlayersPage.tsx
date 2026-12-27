import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, BarChart3, Filter, Search, X } from 'lucide-react';
import { CricketBallLoader } from '../components/common/PageLoader';
import { PlayerAvatar } from '../components/common/PlayerAvatar';
import { EmptyStatePanel } from '../components/common/StateFeedback';
import { TeamBadge } from '../components/common/TeamBadge';
import {
  cricketHubService,
  type PlayersResponse,
} from '../services/cricketHubService';

const TEAM_FILTERS = [
  { code: 'ALL', name: 'All Teams' },
  { code: 'IND', name: 'India' },
  { code: 'AUS', name: 'Australia' },
  { code: 'ENG', name: 'England' },
  { code: 'RSA', name: 'South Africa' },
  { code: 'NZ', name: 'New Zealand' },
  { code: 'PAK', name: 'Pakistan' },
  { code: 'WI', name: 'West Indies' },
  { code: 'AFG', name: 'Afghanistan' },
  { code: 'SL', name: 'Sri Lanka' },
  { code: 'BAN', name: 'Bangladesh' },
];

export function PlayersPage() {
  const [format, setFormat] = useState('ALL');
  const [team, setTeam] = useState('ALL');
  const [series, setSeries] = useState('ALL');
  const [sort, setSort] = useState('runs');
  const [searchQuery, setSearchQuery] = useState('');
  const [directoryLimit, setDirectoryLimit] = useState(12);
  const [data, setData] = useState<PlayersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    cricketHubService
      .fetchPlayers({ format, team, series, sort })
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load player stats.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [format, team, series, sort]);

  const hasFilters = format !== 'ALL' || team !== 'ALL' || series !== 'ALL';

  return (
    <div>
      <section className="glass-subnav border-b border-[#e2e8f0]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <BarChart3 className="w-6 h-6 text-[#0f8a4f]" />
                <h1 className="text-[32px] sm:text-[38px] font-bold uppercase tracking-[0.035em] text-[#0f1722] leading-[1.02]">
                  Player Stats
                </h1>
              </div>
              <p className="mt-1.5 text-[14px] text-[#64748b] max-w-2xl">
                Top performers calculated from recorded match scorecards. Select any player to open their profile.
              </p>
            </div>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setFormat('ALL');
                  setTeam('ALL');
                  setSeries('ALL');
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[3px] bg-[#fef2f2] border border-[#fecaca] text-[12px] font-semibold text-[#991b1b]"
              >
                <X className="w-3.5 h-3.5" />
                Clear Filters
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="flex items-center gap-2 bg-white border border-[#cbd5e1] rounded-[4px] px-3 py-2 text-[13px]">
              <Filter className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
              <span className="text-[#64748b] text-[12px] shrink-0">Format:</span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="w-full bg-transparent text-[#0f1722] font-medium focus:outline-none"
              >
                <option value="ALL">All Formats</option>
                <option value="ODI">ODI</option>
                <option value="T20I">T20I</option>
                <option value="TEST">Test</option>
                <option value="IPL">IPL / League T20</option>
              </select>
            </label>

            <label className="flex items-center gap-2 bg-white border border-[#cbd5e1] rounded-[4px] px-3 py-2 text-[13px]">
              <span className="text-[#64748b] text-[12px] shrink-0">Team:</span>
              <select
                value={team}
                onChange={(e) => setTeam(e.target.value)}
                className="w-full bg-transparent text-[#0f1722] font-medium focus:outline-none"
              >
                {TEAM_FILTERS.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2 bg-white border border-[#cbd5e1] rounded-[4px] px-3 py-2 text-[13px]">
              <span className="text-[#64748b] text-[12px] shrink-0">Series:</span>
              <select
                value={series}
                onChange={(e) => setSeries(e.target.value)}
                className="w-full bg-transparent text-[#0f1722] font-medium focus:outline-none truncate"
              >
                <option value="ALL">All Series</option>
                {(data?.availableSeries ?? []).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2 bg-white border border-[#cbd5e1] rounded-[4px] px-3 py-2 text-[13px]">
              <span className="text-[#64748b] text-[12px] shrink-0">Sort by:</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="w-full bg-transparent text-[#0f1722] font-medium focus:outline-none"
              >
                <option value="runs">Most Runs</option>
                <option value="highestScore">Highest Score</option>
                <option value="average">Batting Average</option>
                <option value="strikeRate">Strike Rate</option>
                <option value="fifties">Most Fifties</option>
                <option value="centuries">Most Centuries</option>
                <option value="wickets">Most Wickets</option>
                <option value="bowlingAverage">Bowling Average</option>
                <option value="economy">Best Economy</option>
              </select>
            </label>
          </div>
        </div>
      </section>

      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-8">
        {loading ? (
          <CricketBallLoader label="Loading player statistics..." />
        ) : error ? (
          <EmptyStatePanel title="Unable to load player stats" description={error} />
        ) : !data || (data.topBatters.length === 0 && data.topBowlers.length === 0) ? (
          <EmptyStatePanel
            title="No recorded player stats match these filters"
            description="Upcoming matches do not have recorded scorecards yet. Try broadening your filters."
            actionLabel="Reset filters"
            onAction={() => {
              setFormat('ALL');
              setTeam('ALL');
              setSeries('ALL');
            }}
          />
        ) : (
          <>
            {/* Alphabetical Players Directory with Search & Illustrated Avatars */}
            {(() => {
              const q = searchQuery.trim().toLowerCase();
              const matching = data.allPlayers.filter((p) => {
                if (!q) return true;
                return (
                  p.name.toLowerCase().includes(q) ||
                  p.team.toLowerCase().includes(q) ||
                  p.role.toLowerCase().includes(q)
                );
              });
              const shown = matching.slice(0, directoryLimit);
              return (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-[18px] font-bold text-[#0f1722]">
                        Players Directory (A–Z · {matching.length})
                      </h2>
                      <p className="text-[12.5px] text-[#64748b]">
                        Alphabetical listing across all recorded match squads.
                      </p>
                    </div>
                    <div className="relative">
                      <Search className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setDirectoryLimit(12);
                        }}
                        placeholder="Search player, team, role..."
                        aria-label="Search players"
                        className="pl-9 pr-3 py-1.5 rounded-[4px] bg-white border border-[#cbd5e1] focus:border-[#0f8a4f] text-[13px] w-60 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {shown.map((p) => (
                      <Link
                        key={p.id}
                        to={`/players/${p.id}`}
                        className="group glass-light glass-light-hover rounded-[6px] p-4 flex items-center gap-3.5 ui-transition"
                      >
                        <PlayerAvatar name={p.name} teamCode={p.teamCode} role={p.role} size="md" />
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-[14.5px] text-[#0f1722] group-hover:text-[#0f8a4f] truncate ui-transition">
                            {p.name}
                          </div>
                          <div className="text-[12px] text-[#64748b] truncate">
                            {p.team} · {p.role}
                          </div>
                          <div className="mt-1 flex items-center gap-3 text-[11.5px] font-mono text-[#334155]">
                            <span>{p.runs}r</span>
                            <span>{p.wickets}w</span>
                            <span>SR {p.strikeRate !== null ? p.strikeRate.toFixed(0) : '—'}</span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>

                  {matching.length > shown.length && (
                    <div className="text-center pt-1">
                      <button
                        type="button"
                        onClick={() => setDirectoryLimit((n) => n + 12)}
                        className="px-4 py-2 rounded-[4px] bg-white hover:bg-[#f8fafc] border border-[#cbd5e1] text-[13px] font-semibold text-[#0f1722]"
                      >
                        Show More Players ({matching.length - shown.length} remaining)
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Performance Category Leaders */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { label: 'Most Runs', p: data.categories.mostRuns, val: data.categories.mostRuns ? `${data.categories.mostRuns.runs} runs` : '—' },
                { label: 'Highest Score', p: data.categories.highestScore, val: data.categories.highestScore ? `${data.categories.highestScore.highestScore}${data.categories.highestScore.highestNotOut ? '*' : ''}` : '—' },
                { label: 'Most Fifties', p: data.categories.mostFifties, val: data.categories.mostFifties ? `${data.categories.mostFifties.fifties}` : '—' },
                { label: 'Most Centuries', p: data.categories.mostCenturies, val: data.categories.mostCenturies ? `${data.categories.mostCenturies.centuries}` : '—' },
                { label: 'Most Wickets', p: data.categories.mostWickets, val: data.categories.mostWickets ? `${data.categories.mostWickets.wickets} wkts` : '—' },
                { label: 'Best Bowling', p: data.categories.bestBowling, val: data.categories.bestBowling?.bestBowling ?? '—' },
              ].map((card) => (
                <div key={card.label} className="glass-light rounded-[6px] p-3.5 space-y-1">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-[#64748b]">
                    <Award className="w-3.5 h-3.5 text-[#0f8a4f]" />
                    {card.label}
                  </div>
                  <div className="text-[18px] font-bold text-[#0f1722] num-tabular">
                    {card.val}
                  </div>
                  {card.p ? (
                    <Link
                      to={`/players/${card.p.id}`}
                      className="block text-[12px] font-medium text-[#0f8a4f] hover:underline truncate"
                    >
                      {card.p.name}
                    </Link>
                  ) : (
                    <span className="text-[12px] text-[#94a3b8]">No data</span>
                  )}
                </div>
              ))}
            </div>

            {/* Top 10 Batters */}
            <div className="glass-light rounded-[6px] overflow-hidden">
              <div className="px-5 py-3.5 bg-[#0f1a2b] text-white flex items-center justify-between gap-2">
                <h2 className="text-[15px] font-bold">Top 10 Batters</h2>
                <span className="text-[12px] font-mono text-[#9cb0c9]">
                  From stored match scorecards
                </span>
              </div>
              <div className="overflow-x-auto scroll-slim">
                <table className="w-full text-left border-collapse min-w-[920px] text-[13px]">
                  <thead>
                    <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#64748b]">
                      <th className="py-3 px-4">Rank</th>
                      <th className="py-3 px-4">Player</th>
                      <th className="py-3 px-3">Team</th>
                      <th className="py-3 px-2.5 text-right">Mat</th>
                      <th className="py-3 px-2.5 text-right">Inn</th>
                      <th className="py-3 px-2.5 text-right">Runs</th>
                      <th className="py-3 px-2.5 text-right">HS</th>
                      <th className="py-3 px-2.5 text-right">Avg</th>
                      <th className="py-3 px-2.5 text-right">SR</th>
                      <th className="py-3 px-2.5 text-right">4s</th>
                      <th className="py-3 px-2.5 text-right">6s</th>
                      <th className="py-3 px-2.5 text-right">50s</th>
                      <th className="py-3 px-4 text-right">100s</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef2f6]">
                    {data.topBatters.map((p, idx) => (
                      <tr key={p.id} className="hover:bg-[#f8fafc] ui-transition">
                        <td className="py-2.5 px-4 font-mono text-[#64748b]">{idx + 1}</td>
                        <td className="py-2.5 px-4 font-semibold text-[#0f1722] whitespace-nowrap">
                          <Link
                            to={`/players/${p.id}`}
                            className="inline-flex items-center gap-2.5 hover:text-[#0f8a4f] hover:underline"
                          >
                            <PlayerAvatar name={p.name} teamCode={p.teamCode} role={p.role} size="sm" />
                            <span>{p.name}</span>
                          </Link>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-2 text-[#475569]">
                            <TeamBadge team={{ id: p.teamCode, name: p.team, shortName: p.teamCode, code: p.teamCode, accentHex: '#0f8a4f' }} size="sm" />
                            <span className="hidden sm:inline">{p.team}</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#475569]">{p.matches}</td>
                        <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#475569]">{p.battingInnings}</td>
                        <td className="py-2.5 px-2.5 text-right font-mono num-tabular font-bold text-[#0f8a4f]">{p.runs}</td>
                        <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#0f1722]">
                          {p.highestScore}{p.highestNotOut ? '*' : ''}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#334155]">
                          {p.battingAverage !== null ? p.battingAverage.toFixed(1) : '—'}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#334155]">
                          {p.strikeRate !== null ? p.strikeRate.toFixed(1) : '—'}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#475569]">{p.fours}</td>
                        <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#475569]">{p.sixes}</td>
                        <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#475569]">{p.fifties}</td>
                        <td className="py-2.5 px-4 text-right font-mono num-tabular text-[#475569]">{p.centuries}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Top 10 Bowlers */}
            <div className="glass-light rounded-[6px] overflow-hidden">
              <div className="px-5 py-3.5 bg-[#0f1a2b] text-white flex items-center justify-between gap-2">
                <h2 className="text-[15px] font-bold">Top 10 Bowlers</h2>
                <span className="text-[12px] font-mono text-[#9cb0c9]">
                  From stored match scorecards
                </span>
              </div>
              <div className="overflow-x-auto scroll-slim">
                <table className="w-full text-left border-collapse min-w-[920px] text-[13px]">
                  <thead>
                    <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#64748b]">
                      <th className="py-3 px-4">Rank</th>
                      <th className="py-3 px-4">Player</th>
                      <th className="py-3 px-3">Team</th>
                      <th className="py-3 px-2.5 text-right">Mat</th>
                      <th className="py-3 px-2.5 text-right">Inn</th>
                      <th className="py-3 px-2.5 text-right">Overs</th>
                      <th className="py-3 px-2.5 text-right">Wkts</th>
                      <th className="py-3 px-2.5 text-right">Best</th>
                      <th className="py-3 px-2.5 text-right">Avg</th>
                      <th className="py-3 px-2.5 text-right">Econ</th>
                      <th className="py-3 px-2.5 text-right">SR</th>
                      <th className="py-3 px-2.5 text-right">4W</th>
                      <th className="py-3 px-4 text-right">5W</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef2f6]">
                    {data.topBowlers.map((p, idx) => (
                      <tr key={p.id} className="hover:bg-[#f8fafc] ui-transition">
                        <td className="py-2.5 px-4 font-mono text-[#64748b]">{idx + 1}</td>
                        <td className="py-2.5 px-4 font-semibold text-[#0f1722] whitespace-nowrap">
                          <Link
                            to={`/players/${p.id}`}
                            className="inline-flex items-center gap-2.5 hover:text-[#0f8a4f] hover:underline"
                          >
                            <PlayerAvatar name={p.name} teamCode={p.teamCode} role="Bowler" size="sm" />
                            <span>{p.name}</span>
                          </Link>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-2 text-[#475569]">
                            <TeamBadge team={{ id: p.teamCode, name: p.team, shortName: p.teamCode, code: p.teamCode, accentHex: '#0f8a4f' }} size="sm" />
                            <span className="hidden sm:inline">{p.team}</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#475569]">{p.matches}</td>
                        <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#475569]">{p.bowlingInnings}</td>
                        <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#475569]">{p.oversBowled}</td>
                        <td className="py-2.5 px-2.5 text-right font-mono num-tabular font-bold text-[#b87508]">{p.wickets}</td>
                        <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#0f1722]">{p.bestBowling ?? '—'}</td>
                        <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#334155]">
                          {p.bowlingAverage !== null ? p.bowlingAverage.toFixed(1) : '—'}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#334155]">
                          {p.economy !== null ? p.economy.toFixed(2) : '—'}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#334155]">
                          {p.bowlingStrikeRate !== null ? p.bowlingStrikeRate.toFixed(1) : '—'}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono num-tabular text-[#475569]">{p.fourWicketHauls}</td>
                        <td className="py-2.5 px-4 text-right font-mono num-tabular text-[#475569]">{p.fiveWicketHauls}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <p className="text-[12px] text-[#64748b] text-right">
              Note: Statistics reflect recorded simulated demo match scorecards, not official career records. Powerplay SR is omitted because phase-split ball records are not available.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
