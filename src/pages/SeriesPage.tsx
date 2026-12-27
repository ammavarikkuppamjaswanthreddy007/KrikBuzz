import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Filter, X } from 'lucide-react';
import { CricketBallLoader } from '../components/common/PageLoader';
import { EmptyStatePanel } from '../components/common/StateFeedback';
import { FormatTag } from '../components/common/StatusBadge';
import { TeamBadge } from '../components/common/TeamBadge';
import {
  cricketHubService,
  type SeriesListResponse,
} from '../services/cricketHubService';

export function SeriesPage() {
  const [status, setStatus] = useState('ALL');
  const [format, setFormat] = useState('ALL');
  const [team, setTeam] = useState('ALL');
  const [data, setData] = useState<SeriesListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    cricketHubService
      .fetchSeries({ status, format, team })
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load series.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [status, format, team]);

  const hasFilters = status !== 'ALL' || format !== 'ALL' || team !== 'ALL';

  return (
    <div>
      <section className="glass-subnav border-b border-[#e2e8f0]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CalendarDays className="w-6 h-6 text-[#0f8a4f]" />
                <h1 className="text-[32px] sm:text-[38px] font-bold uppercase tracking-[0.035em] text-[#0f1722] leading-[1.02]">
                  Series & Tournaments
                </h1>
                <span className="font-mono text-[11px] font-semibold uppercase px-2 py-0.5 rounded-[3px] bg-[#fef6e7] border border-[#f2d49b] text-[#9b6206]">
                  DEMO · Simulated
                </span>
              </div>
              <p className="mt-1.5 text-[14px] text-[#64748b]">
                Grouped accurately by unique series and tournament — individual matches are never double-counted.
              </p>
            </div>

            {data && (
              <div className="flex flex-wrap items-center gap-2.5 text-[12px] font-mono">
                <span className="px-2.5 py-1 rounded-[3px] bg-[#eef2f6] text-[#0f1722] font-semibold">
                  {data.counts.total} total
                </span>
                <span className="px-2.5 py-1 rounded-[3px] bg-[#e8f6ef] text-[#0c7542] font-semibold">
                  {data.counts.ongoing} ongoing
                </span>
                <span className="px-2.5 py-1 rounded-[3px] bg-[#fef6e7] text-[#9b6206] font-semibold">
                  {data.counts.upcoming} upcoming
                </span>
                <span className="px-2.5 py-1 rounded-[3px] bg-[#f1f5f9] text-[#475569] font-semibold">
                  {data.counts.completed} completed
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 bg-white border border-[#cbd5e1] rounded-[4px] px-3 py-2 text-[13px]">
              <Filter className="w-3.5 h-3.5 text-[#64748b]" />
              <span className="text-[#64748b] text-[12px]">Status:</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="bg-transparent text-[#0f1722] font-medium focus:outline-none"
              >
                <option value="ALL">All</option>
                <option value="ONGOING">Ongoing</option>
                <option value="UPCOMING">Upcoming</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </label>

            <label className="flex items-center gap-2 bg-white border border-[#cbd5e1] rounded-[4px] px-3 py-2 text-[13px]">
              <span className="text-[#64748b] text-[12px]">Format:</span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="bg-transparent text-[#0f1722] font-medium focus:outline-none"
              >
                <option value="ALL">All Formats</option>
                <option value="TEST">Test</option>
                <option value="ODI">ODI</option>
                <option value="T20I">T20I</option>
                <option value="T20">T20</option>
                <option value="IPL">IPL / League T20</option>
              </select>
            </label>

            <label className="flex items-center gap-2 bg-white border border-[#cbd5e1] rounded-[4px] px-3 py-2 text-[13px]">
              <span className="text-[#64748b] text-[12px]">Team:</span>
              <select
                value={team}
                onChange={(e) => setTeam(e.target.value)}
                className="bg-transparent text-[#0f1722] font-medium focus:outline-none"
              >
                <option value="ALL">All Teams</option>
                <option value="IND">India</option>
                <option value="AUS">Australia</option>
                <option value="ENG">England</option>
                <option value="RSA">South Africa</option>
                <option value="NZ">New Zealand</option>
                <option value="PAK">Pakistan</option>
                <option value="WI">West Indies</option>
                <option value="AFG">Afghanistan</option>
                <option value="SL">Sri Lanka</option>
                <option value="BAN">Bangladesh</option>
              </select>
            </label>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setStatus('ALL');
                  setFormat('ALL');
                  setTeam('ALL');
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-[4px] bg-[#fef2f2] border border-[#fecaca] text-[12px] font-semibold text-[#991b1b]"
              >
                <X className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8">
        {loading ? (
          <CricketBallLoader label="Loading series and tournaments..." />
        ) : error ? (
          <EmptyStatePanel title="Unable to load series" description={error} />
        ) : !data || data.series.length === 0 ? (
          <EmptyStatePanel
            title="No series match these filters"
            description="Try clearing filters to see all available DEMO series and tournaments."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {data.series.map((s) => (
              <Link
                key={s.id}
                to={`/series/${s.id}`}
                className="group glass-light glass-light-hover rounded-[6px] p-5 flex flex-col justify-between gap-4 border-t-[3px] border-t-[#0f8a4f] ui-transition"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {s.formats.map((fmt) => (
                        <FormatTag key={fmt} format={fmt} />
                      ))}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-[3px] text-[11px] font-mono font-semibold uppercase ${
                        s.status === 'ONGOING'
                          ? 'bg-[#e8f6ef] text-[#0c7542]'
                          : s.status === 'UPCOMING'
                            ? 'bg-[#fef6e7] text-[#9b6206]'
                            : 'bg-[#eef2f6] text-[#475569]'
                      }`}
                    >
                      {s.status}
                    </span>
                  </div>

                  <h2 className="text-[17px] font-bold text-[#0f1722] leading-snug group-hover:text-[#0f8a4f] ui-transition">
                    {s.name}
                  </h2>

                  <div className="flex flex-wrap items-center gap-2">
                    {s.participatingTeams.map((t) => (
                      <span
                        key={t.id}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[3px] bg-[#f8fafc] border border-[#e2e8f0] text-[12px] font-medium text-[#334155]"
                      >
                        <TeamBadge
                          team={{
                            id: t.id,
                            name: t.name,
                            shortName: t.shortName,
                            code: t.code,
                            accentHex: '#0f8a4f',
                          }}
                          size="sm"
                        />
                        {t.shortName}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#eef2f6] space-y-2 text-[12.5px] text-[#475569]">
                  <div className="flex items-center justify-between">
                    <span>Dates</span>
                    <span className="font-mono text-[#0f1722]">
                      {s.startDate === s.endDate ? s.startDate : `${s.startDate} – ${s.endDate}`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Matches</span>
                    <span className="font-mono text-[#0f1722]">
                      {s.completedMatches} completed · {s.remainingMatches} remaining
                    </span>
                  </div>
                  {s.winner && (
                    <div className="flex items-center justify-between font-semibold text-[#0c7542]">
                      <span>Series Winner</span>
                      <span>{s.winner}</span>
                    </div>
                  )}
                  <div className="pt-1 flex items-center justify-end gap-1 text-[12.5px] font-semibold text-[#0f8a4f]">
                    View Matches
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 ui-transition" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
