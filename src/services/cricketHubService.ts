import type { MatchFormat, MatchRecord, MatchStatus } from '../types/cricket';
import { apiRequest, type ApiEnvelope } from './apiClient';

export interface PlayerMatchEntry {
  matchId: string;
  matchLabel: string;
  series: string;
  format: MatchFormat;
  dateLabel: string;
  status: MatchStatus;
  batting?: {
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number;
    dismissal: string;
    isOut: boolean;
  };
  bowling?: {
    overs: string;
    runs: number;
    wickets: number;
    economy: number;
    maidens: number;
    dots: number;
  };
}

export interface PlayerAggregate {
  id: string;
  name: string;
  team: string;
  teamCode: string;
  role: string;
  matches: number;
  battingInnings: number;
  runs: number;
  ballsFaced: number;
  outs: number;
  highestScore: number;
  highestNotOut: boolean;
  battingAverage: number | null;
  strikeRate: number | null;
  fifties: number;
  centuries: number;
  fours: number;
  sixes: number;
  bowlingInnings: number;
  wickets: number;
  runsConceded: number;
  legalBallsBowled: number;
  oversBowled: string;
  economy: number | null;
  bowlingAverage: number | null;
  bowlingStrikeRate: number | null;
  fourWicketHauls: number;
  fiveWicketHauls: number;
  bestWickets: number;
  bestRuns: number;
  bestBowling: string | null;
  formats: MatchFormat[];
  seriesList: string[];
  matchHistory: PlayerMatchEntry[];
}

export interface PlayerFormatSplit {
  format: MatchFormat;
  matches: number;
  runs: number;
  highestScore: number;
  strikeRate: number | null;
  wickets: number;
  economy: number | null;
}

export interface PlayersResponse {
  dataMode: string;
  disclaimer: string;
  totalPlayers: number;
  allPlayers: PlayerAggregate[];
  topBatters: PlayerAggregate[];
  topBowlers: PlayerAggregate[];
  categories: {
    mostRuns: PlayerAggregate | null;
    highestScore: PlayerAggregate | null;
    mostFifties: PlayerAggregate | null;
    mostCenturies: PlayerAggregate | null;
    mostWickets: PlayerAggregate | null;
    bestBowling: PlayerAggregate | null;
  };
  availableSeries: string[];
}

export interface SeriesSummary {
  id: string;
  name: string;
  participatingTeams: { id: string; name: string; shortName: string; code: string }[];
  formats: MatchFormat[];
  isTournament: boolean;
  status: 'ONGOING' | 'UPCOMING' | 'COMPLETED';
  startDate: string;
  endDate: string;
  totalMatches: number;
  completedMatches: number;
  remainingMatches: number;
  winner: string | null;
  matches: MatchRecord[];
}

export interface SeriesListResponse {
  dataMode: string;
  counts: {
    total: number;
    ongoing: number;
    upcoming: number;
    completed: number;
  };
  series: SeriesSummary[];
}

export interface RankingsResponse {
  dataMode: string;
  disclaimer: string;
  teamRankings: {
    odi: { team: string; code: string; rank: number }[];
    t20i: { team: string; code: string; rank: number }[];
    test: { team: string; code: string; rank: number }[];
  };
  playerLeaders: {
    batting: { rank: number; playerId: string; name: string; team: string; teamCode: string; metricLabel: string; metricValue: string }[];
    bowling: { rank: number; playerId: string; name: string; team: string; teamCode: string; metricLabel: string; metricValue: string }[];
    allRounder: { rank: number; playerId: string; name: string; team: string; teamCode: string; metricLabel: string; metricValue: string }[];
  };
}

export interface NewsArticle {
  title: string;
  description: string;
  url: string;
  imageUrl: string | null;
  publishedAt: string;
  sourceName: string;
}

export interface NewsResponse {
  configured: boolean;
  provider: string;
  articles: NewsArticle[];
  message?: string;
}

export const cricketHubService = {
  async fetchPlayers(filters: {
    format?: string;
    team?: string;
    series?: string;
    sort?: string;
  } = {}): Promise<PlayersResponse> {
    const params = new URLSearchParams();
    if (filters.format && filters.format !== 'ALL') params.set('format', filters.format);
    if (filters.team && filters.team !== 'ALL') params.set('team', filters.team);
    if (filters.series && filters.series !== 'ALL') params.set('series', filters.series);
    if (filters.sort) params.set('sort', filters.sort);
    const qs = params.toString();
    const res = await apiRequest<ApiEnvelope<PlayersResponse>>(
      qs ? `/api/players?${qs}` : '/api/players'
    );
    return res.data;
  },

  async fetchPlayerById(playerId: string): Promise<{
    dataMode: string;
    disclaimer: string;
    player: PlayerAggregate;
    formatBreakdown: PlayerFormatSplit[];
  }> {
    const res = await apiRequest<
      ApiEnvelope<{
        dataMode: string;
        disclaimer: string;
        player: PlayerAggregate;
        formatBreakdown: PlayerFormatSplit[];
      }>
    >(`/api/players/${encodeURIComponent(playerId)}`);
    return res.data;
  },

  async fetchSeries(filters: {
    format?: string;
    team?: string;
    status?: string;
  } = {}): Promise<SeriesListResponse> {
    const params = new URLSearchParams();
    if (filters.format && filters.format !== 'ALL') params.set('format', filters.format);
    if (filters.team && filters.team !== 'ALL') params.set('team', filters.team);
    if (filters.status && filters.status !== 'ALL') params.set('status', filters.status);
    const qs = params.toString();
    const res = await apiRequest<ApiEnvelope<SeriesListResponse>>(
      qs ? `/api/series?${qs}` : '/api/series'
    );
    return res.data;
  },

  async fetchSeriesById(seriesId: string): Promise<{
    dataMode: string;
    series: SeriesSummary;
  }> {
    const res = await apiRequest<
      ApiEnvelope<{ dataMode: string; series: SeriesSummary }>
    >(`/api/series/${encodeURIComponent(seriesId)}`);
    return res.data;
  },

  async fetchRankings(): Promise<RankingsResponse> {
    const res = await apiRequest<ApiEnvelope<RankingsResponse>>('/api/rankings');
    return res.data;
  },

  async fetchNews(): Promise<NewsResponse> {
    const res = await apiRequest<ApiEnvelope<NewsResponse>>('/api/news');
    return res.data;
  },
};
