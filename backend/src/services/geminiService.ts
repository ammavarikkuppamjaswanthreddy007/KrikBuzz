import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { prisma } from '../database/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { matchService } from './matchService.js';
import {
  isSportScoreMatchId,
  sportScoreService,
} from './sportScoreService.js';

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface GeminiAssistantResponse {
  answer: string;
  model: string;
  source: 'GEMINI_LIVE';
  matchId: string;
  groundedAt: string;
}

export interface GeminiCommentaryResponse {
  ballId: string;
  over: string;
  aiCommentary: string;
  model: string;
  generatedBy: 'gemini';
  disclaimer: string;
}

export interface GeminiMatchPredictionResponse {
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

export interface GeminiSituationCommentaryResponse {
  matchId: string;
  headline: string;
  commentary: string;
  model: string;
  generatedBy: 'gemini';
  disclaimer: string;
  groundedAt: string;
}

const GEMINI_TIMEOUT_MS = 18000;

async function withTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new AppError(
              `${label} timed out after ${Math.round(GEMINI_TIMEOUT_MS / 1000)}s. Please try again.`,
              504,
              'GEMINI_TIMEOUT'
            )
          );
        }, GEMINI_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function getClient(): GoogleGenAI {
  if (!env.geminiApiKey) {
    throw new AppError(
      'Gemini AI is not configured on the backend yet. Add GEMINI_API_KEY to backend/.env and restart the server.',
      503,
      'GEMINI_NOT_CONFIGURED'
    );
  }
  return new GoogleGenAI({ apiKey: env.geminiApiKey });
}

function mapGeminiError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  const raw = err instanceof Error ? err.message : String(err);
  const status =
    typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : undefined;

  if (
    status === 429 ||
    raw.toLowerCase().includes('quota') ||
    raw.toLowerCase().includes('rate')
  ) {
    return new AppError(
      'Gemini AI rate limit reached. Please wait a moment and try again.',
      429,
      'GEMINI_RATE_LIMIT'
    );
  }

  if (
    status === 401 ||
    status === 403 ||
    raw.toLowerCase().includes('api key')
  ) {
    return new AppError(
      'Gemini API key was rejected. Verify GEMINI_API_KEY in backend/.env.',
      502,
      'GEMINI_AUTH_ERROR'
    );
  }

  if (raw.toLowerCase().includes('timeout') || raw.toLowerCase().includes('aborted')) {
    return new AppError(
      'Gemini AI request timed out. Please try again.',
      504,
      'GEMINI_TIMEOUT'
    );
  }

  return new AppError(
    'Unable to generate an AI response right now. Please try again shortly.',
    502,
    'GEMINI_UPSTREAM_ERROR'
  );
}

/**
 * Builds a concise, grounded JSON context snapshot strictly from EITHER
 * SportScore live real data (`ss-*`) OR SQLite demo data — never mixing both.
 */
async function buildMatchContext(matchId: string) {
  if (isSportScoreMatchId(matchId)) {
    const [{ match }, realListRes] = await Promise.all([
      sportScoreService.getMatchById(matchId),
      sportScoreService.listRealMatches(12).catch(() => ({ matches: [] })),
    ]);

    const otherReal = realListRes.matches
      .filter((m) => m.id !== match.id)
      .slice(0, 6)
      .map((m) => ({
        id: m.id,
        teams: `${m.teamA.name} vs ${m.teamB.name}`,
        competition: m.series,
        status: m.status,
        statusNote: m.statusNote,
        innings: m.innings,
      }));

    const topBatters = (match.scorecards ?? []).flatMap((sc) =>
      sc.batters.map((b) => ({
        team: sc.battingTeamName,
        name: b.name,
        runs: b.runs,
        balls: b.balls,
        fours: b.fours,
        sixes: b.sixes,
        sr: b.strikeRate,
        dismissal: b.dismissal,
      }))
    );

    const bowlers = (match.scorecards ?? []).flatMap((sc) =>
      sc.bowlers.map((bw) => ({
        name: bw.name,
        overs: bw.overs,
        maidens: bw.maidens,
        runs: bw.runs,
        wickets: bw.wickets,
        economy: bw.economy,
      }))
    );

    const snapshot = {
      dataSource: 'SPORTSCORE_LIVE',
      activeMatch: {
        id: match.id,
        series: match.series,
        format: match.format,
        status: match.status,
        venue: match.venue,
        city: match.city,
        date: match.dateLabel,
        startTimeLocal: match.startTimeLocal,
        statusNote: match.statusNote,
        teamA: { name: match.teamA.name, shortName: match.teamA.shortName },
        teamB: { name: match.teamB.name, shortName: match.teamB.shortName },
        innings: match.innings,
        currentRunRate: match.currentRunRate ?? null,
        hasDetailedScorecard: Boolean(match.scorecards && match.scorecards.length > 0),
        batters: topBatters,
        bowlers,
        currentCrease: match.currentCrease ?? null,
        lastUpdated: match.lastUpdated ?? null,
      },
      otherRealMatches: otherReal,
      dataNotice:
        'Real live/recent cricket data provided by SportScore (Powered by SportScore). Do NOT mix with demo matches, and honestly state when scorecard, toss, venue, commentary, or player stats are unavailable.',
    };

    return { match, contextText: JSON.stringify(snapshot, null, 2) };
  }

  const [match, allMatches] = await Promise.all([
    matchService.findMatchById(matchId),
    matchService.listMatches(),
  ]);

  if (!match) {
    throw new AppError(
      `Match "${matchId}" was not found in the database.`,
      404,
      'MATCH_NOT_FOUND'
    );
  }

  const upcomingSchedule = allMatches
    .filter((m) => m.status === 'UPCOMING')
    .map((m) => ({
      id: m.id,
      teams: `${m.teamA.name} vs ${m.teamB.name}`,
      series: m.series,
      matchNumber: m.matchNumber,
      format: m.format,
      date: m.dateLabel,
      startTimeLocal: m.startTimeLocal,
      venue: `${m.venue}, ${m.city}`,
    }));

  const otherLive = allMatches
    .filter((m) => m.id !== match.id && m.status === 'LIVE')
    .map((m) => ({
      id: m.id,
      teams: `${m.teamA.name} vs ${m.teamB.name}`,
      statusNote: m.statusNote,
      innings: m.innings,
    }));

  const recentResults = allMatches
    .filter((m) => m.status === 'COMPLETED')
    .slice(0, 4)
    .map((m) => ({
      id: m.id,
      teams: `${m.teamA.name} vs ${m.teamB.name}`,
      format: m.format,
      date: m.dateLabel,
      result: m.statusNote,
      playerOfTheMatch: m.playerOfTheMatch ?? null,
    }));

  const topBatters = (match.scorecards ?? []).flatMap((sc) =>
    sc.batters.map((b) => ({
      team: sc.battingTeamName,
      name: b.name,
      runs: b.runs,
      balls: b.balls,
      dismissal: b.dismissal,
      sr: b.strikeRate,
    }))
  );

  const topScorer =
    topBatters.length > 0
      ? [...topBatters].sort((a, b) => b.runs - a.runs)[0]
      : null;

  const bowlers = (match.scorecards ?? []).flatMap((sc) =>
    sc.bowlers.map((bw) => ({
      name: bw.name,
      overs: bw.overs,
      runs: bw.runs,
      wickets: bw.wickets,
      economy: bw.economy,
    }))
  );

  const snapshot = {
    activeMatch: {
      id: match.id,
      series: match.series,
      matchNumber: match.matchNumber,
      format: match.format,
      status: match.status,
      venue: `${match.venue}, ${match.city}`,
      date: match.dateLabel,
      toss: match.toss ?? null,
      statusNote: match.statusNote,
      detailedSituation: match.detailedSituation ?? null,
      target: match.target ?? null,
      runsNeeded: match.runsNeeded ?? null,
      ballsRemaining: match.ballsRemaining ?? null,
      currentRunRate: match.currentRunRate ?? null,
      requiredRunRate: match.requiredRunRate ?? null,
      teamA: match.teamA,
      teamB: match.teamB,
      innings: match.innings,
      currentCrease: match.currentCrease ?? null,
      stats: match.stats
        ? {
            winProbability: match.stats.winProbability,
            partnership: match.stats.partnership,
            lastFiveOvers: match.stats.lastFiveOvers,
            projectedScore: match.stats.projectedScore ?? null,
            pitchReport: match.stats.pitchReport,
          }
        : null,
      topScorer,
      topBatters,
      bowlers,
      recentCommentary: (match.commentary ?? []).slice(0, 12).map((c) => ({
        seq: c.seq ?? 0,
        over: c.over,
        bowler: c.bowler,
        batter: c.batter,
        outcome: c.outcome,
        runs: c.runs,
        headline: c.headline,
        description: c.description,
      })),
    },
    upcomingSchedule,
    otherLiveMatches: otherLive,
    recentResults,
    dataNotice:
      'All fixtures and scores are DEMO seeded/simulated SQLite data for Krikbuzz Live. Do not invent future fixtures beyond `upcomingSchedule`.',
  };

  return {
    match,
    contextText: JSON.stringify(snapshot, null, 2),
  };
}

export const geminiService = {
  getStatus() {
    return {
      configured: Boolean(env.geminiApiKey),
      model: env.geminiModel,
      provider: 'google-genai',
    };
  },

  async askMatchAssistant(input: {
    matchId: string;
    question: string;
    history?: ChatTurn[];
  }): Promise<GeminiAssistantResponse> {
    const ai = getClient();
    const { match, contextText } = await buildMatchContext(input.matchId);

    const systemInstruction = [
      'You are the Krikbuzz Live Match Assistant, a concise, knowledgeable cricket analyst.',
      'STRICT GROUNDING RULES:',
      '1. For ANY match-specific question (current score, batting, bowling, scorecard, wickets, overs, situation, teams, or fixtures), answer ONLY using the JSON match and schedule context provided below.',
      '2. NEVER invent scores, players, wickets, statistics, tosses, or future fixtures.',
      '3. For general cricket rules or terminology questions (e.g., LBW, Powerplay, Free Hit, DLS, Super Over), you may explain the standard official cricket laws concisely.',
      '4. If a user asks about a future fixture or match statistic NOT present in the JSON context, explicitly say that information is not available in Krikbuzz Live right now.',
      '5. If the JSON context says `dataSource: "SPORTSCORE_LIVE"`, note that data is powered by SportScore (real match). Otherwise mention briefly when scores come from simulated/demo match data.',
      '6. Keep replies clear, factual, and crisp (2–4 sentences or short bullet points).',
      '',
      'MATCH & SCHEDULE CONTEXT (JSON):',
      contextText,
    ].join('\n');

    const safeHistory = (input.history ?? [])
      .slice(-8)
      .filter((t) => typeof t.text === 'string' && t.text.trim().length > 0)
      .map((t) => ({
        role: t.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: t.text.trim().slice(0, 1200) }],
      }));

    const contents = [
      ...safeHistory,
      {
        role: 'user',
        parts: [{ text: input.question.trim().slice(0, 1000) }],
      },
    ];

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: env.geminiModel,
          contents,
          config: {
            systemInstruction,
            temperature: 0.3,
            maxOutputTokens: 450,
          },
        }),
        'Gemini Match Assistant'
      );

      const answer = response.text?.trim();
      if (!answer || answer.length < 3) {
        throw new AppError(
          'Gemini returned an empty or invalid response. Please try again.',
          502,
          'GEMINI_EMPTY_RESPONSE'
        );
      }

      return {
        answer,
        model: env.geminiModel,
        source: 'GEMINI_LIVE',
        matchId: match.id,
        groundedAt: new Date().toISOString(),
      };
    } catch (err) {
      throw mapGeminiError(err);
    }
  },

  async predictMatchOutcome(matchId: string): Promise<GeminiMatchPredictionResponse> {
    const ai = getClient();
    const { match, contextText } = await buildMatchContext(matchId);

    const wp = match.stats?.winProbability;
    const baseWinProb = wp
      ? {
          teamAName: match.teamA.name,
          teamAPercent: wp.teamA,
          teamBName: match.teamB.name,
          teamBPercent: wp.teamB,
          ...(typeof wp.draw === 'number' ? { drawPercent: wp.draw } : {}),
        }
      : null;

    const systemInstruction = [
      'You are the Krikbuzz Live Match Intelligence analyst.',
      'Analyse ONLY the exact JSON match state provided. Do NOT invent statistics, players, or claim certainty.',
      'Return valid JSON matching exactly:',
      '{"summary": string, "predictedWinner": string, "predictedResult": string, "keyFactors": string[], "teamAPercent": number, "teamBPercent": number, "drawPercent": number}',
      '- summary: 2 concise sentences explaining the estimated match outlook based on runs, wickets, overs, and run rate.',
      '- predictedWinner: Name of the team currently favoured (or "Draw / Too close to call" if uncertain).',
      '- predictedResult: Short one-line estimated outcome (e.g., "India slight edge by chasing pace" or "Match finely poised").',
      '- keyFactors: 3 short bullet strings (max 18 words each) citing real numbers from the JSON.',
      '- teamAPercent, teamBPercent, drawPercent: non-negative integers summing to 100 estimating current outlook (use drawPercent: 0 for ODI/T20 unless tied).',
      'Return raw JSON only with no markdown fences.',
    ].join('\n');

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: env.geminiModel,
          contents: contextText,
          config: {
            systemInstruction,
            temperature: 0.25,
            maxOutputTokens: 380,
            responseMimeType: 'application/json',
          },
        }),
        'Gemini Match Analysis'
      );

      const rawText = response.text?.trim() ?? '';
      let parsed: {
        summary?: unknown;
        predictedWinner?: unknown;
        predictedResult?: unknown;
        keyFactors?: unknown;
        teamAPercent?: unknown;
        teamBPercent?: unknown;
        drawPercent?: unknown;
      };
      try {
        parsed = JSON.parse(rawText);
      } catch {
        throw new AppError(
          'Gemini returned malformed analysis output. Please retry.',
          502,
          'GEMINI_INVALID_OUTPUT'
        );
      }

      if (typeof parsed.summary !== 'string' || parsed.summary.trim().length < 5) {
        throw new AppError(
          'Gemini returned incomplete match analysis. Please retry.',
          502,
          'GEMINI_INVALID_OUTPUT'
        );
      }

      const keyFactors = Array.isArray(parsed.keyFactors)
        ? parsed.keyFactors
            .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
            .slice(0, 4)
        : [];

      let estimatedWinProbability = baseWinProb;
      if (
        !estimatedWinProbability &&
        typeof parsed.teamAPercent === 'number' &&
        typeof parsed.teamBPercent === 'number' &&
        Number.isFinite(parsed.teamAPercent) &&
        Number.isFinite(parsed.teamBPercent)
      ) {
        const dRaw =
          typeof parsed.drawPercent === 'number' && Number.isFinite(parsed.drawPercent)
            ? Math.max(0, Math.round(parsed.drawPercent))
            : 0;
        const aRaw = Math.max(0, Math.round(parsed.teamAPercent));
        const bRaw = Math.max(0, Math.round(parsed.teamBPercent));
        const total = aRaw + bRaw + dRaw;
        if (total > 0) {
          const teamAPercent = Math.round((aRaw / total) * 100);
          const drawPercent = Math.round((dRaw / total) * 100);
          const teamBPercent = Math.max(0, 100 - teamAPercent - drawPercent);
          estimatedWinProbability = {
            teamAName: match.teamA.name,
            teamAPercent,
            teamBName: match.teamB.name,
            teamBPercent,
            ...(drawPercent > 0 ? { drawPercent } : {}),
          };
        }
      }

      const isReal = match.dataSource === 'SPORTSCORE_LIVE';
      return {
        matchId: match.id,
        model: env.geminiModel,
        summary: parsed.summary.trim(),
        predictedWinner:
          typeof parsed.predictedWinner === 'string' && parsed.predictedWinner.trim()
            ? parsed.predictedWinner.trim()
            : null,
        predictedResult:
          typeof parsed.predictedResult === 'string' && parsed.predictedResult.trim()
            ? parsed.predictedResult.trim()
            : null,
        keyFactors,
        estimatedWinProbability,
        disclaimer: isReal
          ? 'Estimated AI analysis based on available match data — not a guaranteed result.'
          : 'Estimated analytical outlook based on current DEMO/simulated match data — not a guaranteed outcome.',
        groundedAt: new Date().toISOString(),
      };
    } catch (err) {
      throw mapGeminiError(err);
    }
  },

  async generateSituationCommentary(
    matchId: string
  ): Promise<GeminiSituationCommentaryResponse> {
    const ai = getClient();
    const { match, contextText } = await buildMatchContext(matchId);

    const systemInstruction = [
      'You are a concise, engaging cricket broadcaster for Krikbuzz Live.',
      'Write a short match-situation commentary update strictly grounded in the JSON data provided.',
      'CRITICAL: Do NOT invent any individual delivery, wicket, four, six, shot description, or bowling speed that is NOT in the JSON.',
      'Return valid JSON matching exactly: {"headline": string, "commentary": string}',
      '- headline: max 10 words summarizing the exact match state.',
      '- commentary: 2 concise sentences summarizing scores, overs, current batters, and bowler from the JSON.',
      'Return raw JSON only with no markdown fences.',
    ].join('\n');

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: env.geminiModel,
          contents: contextText,
          config: {
            systemInstruction,
            temperature: 0.35,
            maxOutputTokens: 240,
            responseMimeType: 'application/json',
          },
        }),
        'Gemini Situation Commentary'
      );

      const rawText = response.text?.trim() ?? '';
      let parsed: { headline?: unknown; commentary?: unknown };
      try {
        parsed = JSON.parse(rawText);
      } catch {
        throw new AppError(
          'Gemini returned malformed commentary output. Please retry.',
          502,
          'GEMINI_INVALID_OUTPUT'
        );
      }

      if (typeof parsed.commentary !== 'string' || parsed.commentary.trim().length < 8) {
        throw new AppError(
          'Gemini returned empty situation commentary. Please retry.',
          502,
          'GEMINI_EMPTY_RESPONSE'
        );
      }

      return {
        matchId: match.id,
        headline:
          typeof parsed.headline === 'string' && parsed.headline.trim()
            ? parsed.headline.trim()
            : `${match.teamA.shortName} vs ${match.teamB.shortName} — Live Update`,
        commentary: parsed.commentary.trim(),
        model: env.geminiModel,
        generatedBy: 'gemini',
        disclaimer:
          'AI Commentary summarizing available scoreboard data — not official ball-by-ball commentary.',
        groundedAt: new Date().toISOString(),
      };
    } catch (err) {
      throw mapGeminiError(err);
    }
  },

  async generateBallCommentary(input: {
    matchId: string;
    ballId: string;
  }): Promise<GeminiCommentaryResponse> {
    const ai = getClient();

    const [match, ball] = await Promise.all([
      prisma.match.findUnique({
        where: { id: input.matchId },
        select: {
          id: true,
          teamAName: true,
          teamBName: true,
          format: true,
          venue: true,
          statusNote: true,
        },
      }),
      prisma.ballEvent.findFirst({
        where: { id: input.ballId, matchId: input.matchId },
      }),
    ]);

    if (!match || !ball) {
      throw new AppError(
        `Delivery "${input.ballId}" for match "${input.matchId}" was not found.`,
        404,
        'BALL_NOT_FOUND'
      );
    }

    const systemInstruction = [
      'You are a concise cricket broadcast commentator for Krikbuzz Live.',
      'Write ONE short, natural cricket commentary line (max 32 words) describing ONLY the exact delivery data supplied.',
      'Do NOT invent extra events, different outcomes, fake speeds, or alter the score.',
      'Return plain text only without quotes or prefixes.',
    ].join('\n');

    const prompt = JSON.stringify({
      match: `${match.teamAName} vs ${match.teamBName} (${match.format})`,
      venue: match.venue,
      situation: match.statusNote,
      delivery: {
        over: ball.overLabel,
        bowler: ball.bowler,
        batter: ball.batter,
        outcome: ball.outcome,
        runs: ball.runs,
        isWicket: ball.isWicket,
        isBoundary: ball.isBoundary,
        headline: ball.headline,
        officialDescription: ball.description,
      },
    });

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: env.geminiModel,
          contents: prompt,
          config: {
            systemInstruction,
            temperature: 0.45,
            maxOutputTokens: 120,
          },
        }),
        'Gemini Ball Commentary'
      );

      const line = response.text?.trim();
      if (!line || line.length < 4) {
        throw new AppError(
          'Gemini returned empty commentary for this delivery.',
          502,
          'GEMINI_EMPTY_RESPONSE'
        );
      }

      return {
        ballId: ball.id,
        over: ball.overLabel,
        aiCommentary: line,
        model: env.geminiModel,
        generatedBy: 'gemini',
        disclaimer: 'AI-generated commentary — separate from official delivery data.',
      };
    } catch (err) {
      throw mapGeminiError(err);
    }
  },
};
