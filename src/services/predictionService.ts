import { apiRequest, type ApiEnvelope } from './apiClient';

export type StructuredCategory =
  | 'MATCH_WINNER'
  | 'TOP_BATTER'
  | 'TOP_BOWLER'
  | 'FIRST_INNINGS_SCORE';

export interface PredictionOptionItem {
  id: string;
  label: string;
  sublabel?: string;
}

export interface StructuredPredictionSlot {
  category: StructuredCategory;
  title: string;
  description: string;
  points: number;
  locked: boolean;
  lockReason?: string;
  options: PredictionOptionItem[];
  emptyMessage?: string;
  userPrediction: {
    id: string;
    selectedOptionId: string;
    selectedLabel: string;
    status: 'PENDING' | 'CORRECT' | 'INCORRECT';
    pointsEarned: number;
    createdAt: string;
  } | null;
}

export interface MatchPredictionBoard {
  matchId: string;
  matchLabel: string;
  series: string;
  format: string;
  status: string;
  scoringRules: Record<StructuredCategory, number>;
  slots: StructuredPredictionSlot[];
}

export interface UserPredictionRecord {
  id: string;
  matchId: string;
  matchLabel: string;
  series: string;
  format: string;
  matchStatus: string;
  category: string;
  question: string;
  selectedOptionId: string;
  selectedLabel: string;
  pointsReward: number;
  pointsEarned: number;
  status: 'PENDING' | 'CORRECT' | 'INCORRECT';
  createdAt: string;
}

export interface GenuineLeaderboardRow {
  rank: number;
  userId: string;
  username: string;
  handle: string;
  favoriteTeamCode: string;
  totalPoints: number;
  correctPredictions: number;
  totalPredictions: number;
  evaluatedPredictions: number;
  accuracy: number;
  isCurrentUser: boolean;
}

export interface GenuineLeaderboardResponse {
  scope: 'ALL_TIME' | 'TOURNAMENT';
  series: string | null;
  scoringRules: Record<StructuredCategory, number>;
  availableSeries: string[];
  entries: GenuineLeaderboardRow[];
  myStanding: GenuineLeaderboardRow | null;
}

export const predictionService = {
  async fetchMatchBoard(
    matchId: string,
    token?: string | null
  ): Promise<MatchPredictionBoard> {
    const res = await apiRequest<ApiEnvelope<MatchPredictionBoard>>(
      `/api/predictions/board/${encodeURIComponent(matchId)}`,
      { token: token ?? undefined }
    );
    return res.data;
  },

  async submit(input: {
    matchId: string;
    category: StructuredCategory;
    selectedOptionId: string;
    token: string;
  }): Promise<{ board: MatchPredictionBoard }> {
    const res = await apiRequest<
      ApiEnvelope<{ board: MatchPredictionBoard }>
    >('/api/predictions/submit', {
      method: 'POST',
      token: input.token,
      body: {
        matchId: input.matchId,
        category: input.category,
        selectedOptionId: input.selectedOptionId,
      },
    });
    return res.data;
  },

  async fetchMine(token: string): Promise<UserPredictionRecord[]> {
    const res = await apiRequest<ApiEnvelope<UserPredictionRecord[]>>(
      '/api/predictions/mine',
      { token }
    );
    return res.data;
  },

  async fetchLeaderboard(input: {
    scope: 'ALL_TIME' | 'TOURNAMENT';
    series?: string;
    token?: string | null;
  }): Promise<GenuineLeaderboardResponse> {
    const params = new URLSearchParams({ scope: input.scope });
    if (input.scope === 'TOURNAMENT' && input.series) {
      params.set('series', input.series);
    }
    const res = await apiRequest<ApiEnvelope<GenuineLeaderboardResponse>>(
      `/api/leaderboard?${params.toString()}`,
      { token: input.token ?? undefined }
    );
    return res.data;
  },
};
