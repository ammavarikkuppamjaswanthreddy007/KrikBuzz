import { useEffect, useState } from 'react';
import { ExternalLink, Info, Newspaper } from 'lucide-react';
import { CricketBallLoader } from '../components/common/PageLoader';
import { EmptyStatePanel } from '../components/common/StateFeedback';
import {
  cricketHubService,
  type NewsResponse,
} from '../services/cricketHubService';

export function NewsPage() {
  const [data, setData] = useState<NewsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    cricketHubService
      .fetchNews()
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load cricket news.');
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
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Newspaper className="w-6 h-6 text-[#0f8a4f]" />
            <h1 className="text-[32px] sm:text-[38px] font-bold uppercase tracking-[0.035em] text-[#0f1722] leading-[1.02]">
              Top Stories
            </h1>
            <span className="font-mono text-[11px] font-semibold uppercase px-2 py-0.5 rounded-[3px] bg-[#eef2f6] border border-[#cbd5e1] text-[#334155]">
              {data?.configured ? 'Live News API' : 'API Not Configured'}
            </span>
          </div>
          <p className="text-[14px] text-[#64748b] max-w-2xl">
            International cricket headlines, IPL news, tournament updates, team and player stories with verified publication dates and source links.
          </p>
        </div>
      </section>

      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-6">
        {loading ? (
          <CricketBallLoader label="Checking live cricket headlines..." />
        ) : error ? (
          <EmptyStatePanel title="Unable to load Top Stories" description={error} />
        ) : !data?.configured ? (
          <div className="glass-light rounded-[6px] p-8 sm:p-10 text-center space-y-3 max-w-2xl mx-auto">
            <span className="w-11 h-11 rounded-full bg-[#fef6e7] border border-[#f2d49b] inline-flex items-center justify-center">
              <Info className="w-5 h-5 text-[#b87508]" />
            </span>
            <h2 className="text-[19px] font-bold text-[#0f1722]">
              Live News API Not Configured Yet
            </h2>
            <p className="text-[14px] text-[#475569] leading-relaxed">
              {data?.message ??
                'Add NEWS_API_KEY to backend/.env and restart the backend server to display live, verified cricket headlines. No fake or outdated articles are generated here.'}
            </p>
            <div className="pt-2">
              <code className="px-3 py-1.5 rounded-[4px] bg-[#0f1a2b] text-[#e2e8f0] text-[12px] font-mono">
                NEWS_API_KEY=your-newsapi-key
              </code>
            </div>
          </div>
        ) : data.articles.length === 0 ? (
          <EmptyStatePanel
            title="No cricket stories returned right now"
            description="The configured news source returned zero headlines for this query."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {data.articles.map((article) => (
              <article
                key={article.url}
                className="glass-light glass-light-hover rounded-[6px] overflow-hidden flex flex-col justify-between ui-transition"
              >
                <div>
                  {article.imageUrl && (
                    <img
                      src={article.imageUrl}
                      alt={article.title}
                      className="w-full h-44 object-cover bg-[#e2e8f0]"
                      loading="lazy"
                    />
                  )}
                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[12px] text-[#64748b]">
                      <span className="font-semibold text-[#0f8a4f] truncate">
                        {article.sourceName}
                      </span>
                      <span className="font-mono shrink-0">
                        {article.publishedAt
                          ? new Date(article.publishedAt).toLocaleDateString()
                          : ''}
                      </span>
                    </div>
                    <h2 className="text-[16px] font-bold text-[#0f1722] leading-snug line-clamp-2">
                      {article.title}
                    </h2>
                    <p className="text-[13.5px] text-[#475569] leading-relaxed line-clamp-3">
                      {article.description}
                    </p>
                  </div>
                </div>
                <div className="px-5 pb-4">
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0f8a4f] hover:underline"
                  >
                    Read More
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
