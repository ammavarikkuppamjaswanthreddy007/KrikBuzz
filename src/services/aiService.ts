import { apiRequest, type ApiEnvelope } from './apiClient';

export interface AiStatus {
  configured: boolean;
  model: string;
  provider: string;
}

export interface AiChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AiChatResult {
  answer: string;
  model: string;
  source: 'GEMINI_LIVE';
  matchId: string;
  groundedAt: string;
}

export interface AiBallCommentaryResult {
  ballId: string;
  over: string;
  aiCommentary: string;
  model: string;
  generatedBy: 'gemini';
  disclaimer: string;
}

export interface AiMatchPredictionResult {
  matchId: string;
  model: string;
  summary: string;
  predictedWinner?: string | null;
  predictedResult?: string | null;
  keyFactors: string[];
  estimatedWinProbability: {
    teamAName: string;
    teamAPercent: number;
    teamBName: string;
    teamBPercent: number;
    drawPercent?: number;
  } | null;
  disclaimer: string;
  groundedAt: string;
}

export interface AiSituationCommentaryResult {
  matchId: string;
  headline: string;
  commentary: string;
  model: string;
  generatedBy: 'gemini';
  disclaimer: string;
  groundedAt: string;
}

export const MATCH_AI_SUGGESTIONS = [
  'What is the current score?',
  'Who is batting?',
  'Who is bowling?',
  'How many runs are required?',
  'Who is the top scorer?',
  'What happened in the last over?',
  'Explain the current match situation.',
  'Compare the two teams.',
  'What are the chances of winning?',
  'Give me an analysis of the current innings.',
  'What is the next scheduled match?',
];

export const aiService = {
  async getStatus(): Promise<AiStatus> {
    const res = await apiRequest<ApiEnvelope<AiStatus>>('/api/ai/status', {
      timeoutMs: 4000,
    });
    return res.data;
  },

  async askAssistant(params: {
    matchId: string;
    question: string;
    history: AiChatTurn[];
  }): Promise<AiChatResult> {
    const res = await apiRequest<ApiEnvelope<AiChatResult>>('/api/ai/chat', {
      method: 'POST',
      timeoutMs: 25000,
      body: params,
    });
    return res.data;
  },

  async predictMatch(matchId: string): Promise<AiMatchPredictionResult> {
    const res = await apiRequest<ApiEnvelope<AiMatchPredictionResult>>('/api/ai/predict', {
      method: 'POST',
      timeoutMs: 25000,
      body: { matchId },
    });
    return res.data;
  },

  async generateSituationCommentary(
    matchId: string
  ): Promise<AiSituationCommentaryResult> {
    const res = await apiRequest<ApiEnvelope<AiSituationCommentaryResult>>(
      '/api/ai/situation-commentary',
      {
        method: 'POST',
        timeoutMs: 25000,
        body: { matchId },
      }
    );
    return res.data;
  },

  async generateBallCommentary(params: {
    matchId: string;
    ballId: string;
  }): Promise<AiBallCommentaryResult> {
    const res = await apiRequest<ApiEnvelope<AiBallCommentaryResult>>(
      `/api/matches/${encodeURIComponent(params.matchId)}/balls/${encodeURIComponent(
        params.ballId
      )}/ai-commentary`,
      {
        method: 'POST',
        timeoutMs: 20000,
      }
    );
    return res.data;
  },
};
