import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Info, Trophy } from 'lucide-react';
import { CricketBallLoader } from '../components/common/PageLoader';
import { EmptyStatePanel } from '../components/common/StateFeedback';
import { TeamBadge } from '../components/common/TeamBadge';
import {
  cricketHubService,
  type RankingsResponse,
} from '../services/cricketHubService';

type RankSection = 'TEAM' | 'PLAYER';

export function RankingsPage() {
  const [section, setSection] = useState<RankSection>('TEAM');
  const [data, setData] = useState<RankingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    cricketHubService
      .fetchRankings()
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load rankings.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div>
      <section className="glass-subnav border-b border-[#e2e8f0]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 pt-8 pb-0 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Trophy className="w-6 h-6 text-[#b87508]" />
                <h1 className="text-[32px] sm:text-[38px] font-bold uppercase tracking-[0.035em] text-[#0f1722] leading-[1.02]">
                  Cricket Rankings
                </h1>
                <span className="font-mono text-[11px] font-semibold uppercase px-2 py-0.5 rounded-[3px] bg-[#fef6e7] border border-[#f2d49b] text-[#9b6206]">
                  DEMO · Not Official ICC
                </span>
              </div>
              <p className="mt-1.5 text-[14px] text-[#64748b] max-w-2xl">
                Team standings and top performers calculated from recorded demo matches. Official ICC ratings require a live rankings API.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-6 -mb-[1px] text-[14px]">
            {[
              { id: 'TEAM' as const, label: 'Team Rankings (ODI · T20I · Test)' },
              { id: 'PLAYER' as const, label: 'Player Leaders (Bat · Bowl · All-Round)' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`pb-3 font-semibold border-b-[3px] ui-transition ${
                  section === tab.id
                    ? 'border-[#0f8a4f] text-[#0f1722]'
                    : 'border-transparent text-[#64748b] hover:text-[#0f1722]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="p-3.5 rounded-[5px] bg-[#fef6e7]/85 border border-[#f2d49b] flex items-start gap-2.5 text-[13px] text-[#8a5504]">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#b87508]" />
          <span>
            No official ICC rating points are fabricated here. Team positions reflect demo seed standings; player leaderboards are calculated from available match scorecards.
          </span>
        </div>

        {loading ? (
          <CricketBallLoader label="Loading rankings..." />
        ) : error || !data ? (
          <EmptyStatePanel title="Rankings unavailable" description={error ?? 'No data found.'} />
        ) : section === 'TEAM' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              { title: 'ODI Team Rankings (DEMO)', rows: data.teamRankings.odi },
              { title: 'T20I Team Rankings (DEMO)', rows: data.teamRankings.t20i },
              { title: 'Test Team Rankings (DEMO)', rows: data.teamRankings.test },
            ].map((table) => (
              <div key={table.title} className="glass-light rounded-[6px] overflow-hidden">
                <div className="px-4 py-3 bg-[#0f1a2b] text-white text-[14px] font-bold">
                  {table.title}
                </div>
                {table.rows.length === 0 ? (
                  <p className="p-6 text-[13px] text-[#64748b]">No rankings stored yet.</p>
                ) : (
                  <ul className="divide-y divide-[#eef2f6]">
                    {table.rows.map((r) => (
                      <li key={`${table.title}-${r.code}`} className="px-4 py-3 flex items-center justify-between text-[14px]">
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-bold text-[#64748b] w-6">#{r.rank}</span>
                          <TeamBadge
                            team={{ id: r.code, name: r.team, shortName: r.code, code: r.code, accentHex: '#0f8a4f' }}
                            size="sm"
                          />
                          <span className="font-semibold text-[#0f1722]">{r.team}</span>
                        </div>
                        <span className="text-[11px] font-mono text-[#94a3b8]">Seeded</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              { title: 'Top Batting (DEMO)', rows: data.playerLeaders.batting },
              { title: 'Top Bowling (DEMO)', rows: data.playerLeaders.bowling },
              { title: 'Top All-Rounders (DEMO)', rows: data.playerLeaders.allRounder },
            ].map((table) => (
              <div key={table.title} className="glass-light rounded-[6px] overflow-hidden">
                <div className="px-4 py-3 bg-[#0f1a2b] text-white text-[14px] font-bold">
                  {table.title}
                </div>
                {table.rows.length === 0 ? (
                  <p className="p-6 text-[13px] text-[#64748b]">No recorded performances yet.</p>
                ) : (
                  <ul className="divide-y divide-[#eef2f6]">
                    {table.rows.map((r) => (
                      <li key={`${table.title}-${r.playerId}`} className="px-4 py-3 flex items-center justify-between gap-2 text-[13.5px]">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-mono font-bold text-[#64748b] w-6 shrink-0">#{r.rank}</span>
                          <div className="min-w-0">
                            <Link
                              to={`/players/${r.playerId}`}
                              className="font-semibold text-[#0f1722] hover:text-[#0f8a4f] hover:underline truncate block"
                            >
                              {r.name}
                            </Link>
                            <span className="text-[11.5px] text-[#64748b]">{r.team}</span>
                          </div>
                        </div>
                        <span className="font-mono text-[12.5px] font-bold text-[#0f8a4f] shrink-0">
                          {r.metricValue}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
