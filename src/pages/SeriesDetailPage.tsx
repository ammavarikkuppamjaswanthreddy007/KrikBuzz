import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { CricketBallLoader } from '../components/common/PageLoader';
import { EmptyStatePanel } from '../components/common/StateFeedback';
import { TeamBadge } from '../components/common/TeamBadge';
import { MatchCard } from '../components/match/MatchCard';
import {
  cricketHubService,
  type SeriesSummary,
} from '../services/cricketHubService';

export function SeriesDetailPage() {
  const { seriesId } = useParams<{ seriesId: string }>();
  const [series, setSeries] = useState<SeriesSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!seriesId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    cricketHubService
      .fetchSeriesById(seriesId)
      .then((res) => {
        if (!cancelled) setSeries(res.series);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Series not found.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [seriesId]);

  if (loading) return <CricketBallLoader label="Loading series fixtures..." />;

  if (error || !series) {
    return (
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-12">
        <EmptyStatePanel
          title="Series not found"
          description={error ?? 'No fixtures exist for this series.'}
        />
        <div className="mt-4 text-center">
          <Link to="/series" className="text-[14px] font-semibold text-[#0f8a4f] hover:underline">
            Back to Series & Tournaments
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <section className="glass-dark text-white border-b">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <Link
            to="/series"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#b4c4d8] hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            All Series
          </Link>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <h1 className="text-[26px] sm:text-[30px] font-bold leading-tight text-white">
                {series.name}
              </h1>
              <p className="text-[14px] text-[#a8b8cd]">
                {series.status} · {series.completedMatches} completed · {series.remainingMatches} remaining
                {series.winner ? ` · Winner: ${series.winner}` : ''}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {series.participatingTeams.map((t) => (
                  <span
                    key={t.id}
                    className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[3px] bg-white/10 text-[12.5px] font-medium"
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
                      onDark
                    />
                    {t.name}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {series.matches.map((match) => (
            <MatchCard key={match.id} match={match} />
          ))}
        </div>
      </div>
    </div>
  );
}
