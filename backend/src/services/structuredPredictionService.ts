import {
  buildStructuredPollId,
  getScoreRangesForFormat,
  matchRunsToRangeId,
  PREDICTION_POINTS,
  type StructuredPredictionCategory,
} from '../config/predictionConfig.js';
import { prisma } from '../database/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import type { MatchRecord } from '../types/cricket.js';
import { matchService } from './matchService.js';

function cleanPlayerName(raw: string): string {
  return raw.replace(/\s*\([^)]*\)\s*/g, '').trim();
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export interface PredictionOptionItem {
  id: string;
  label: string;
  sublabel?: string;
}

export interface StructuredPredictionSlot {
  category: StructuredPredictionCategory;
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

const NON_WIN_RE =
  /\b(abandon(?:ed)?|no\s*result|cancel(?:led|ed)?|washed\s*out|drawn|draw|match\s*tied|tied)\b/i;

function extractWinnerTeamId(match: MatchRecord): string | null {
  if (match.status !== 'COMPLETED') return null;
  const note = match.statusNote.trim();
  if (!note || NON_WIN_RE.test(note)) return null;
  const m = note.match(/^(.+?)\s+(?:won|defeated)\b/i);
  if (!m) return null;
  const candidate = m[1].trim().toLowerCase();
  const team = [match.teamA, match.teamB].find(
    (t) =>
      t.name.toLowerCase() === candidate ||
      t.shortName.toLowerCase() === candidate ||
      t.code.toLowerCase() === candidate
  );
  return team?.id ?? null;
}

function extractMatchPlayers(match: MatchRecord): {
  batters: PredictionOptionItem[];
  bowlers: PredictionOptionItem[];
} {
  const batterMap = new Map<string, PredictionOptionItem>();
  const bowlerMap = new Map<string, PredictionOptionItem>();

  const addOption = (
    target: Map<string, PredictionOptionItem>,
    rawName: string,
    teamLabel: string,
    role?: string
  ) => {
    const name = cleanPlayerName(rawName);
    if (!name) return;
    const id = slugify(name);
    if (!target.has(id)) {
      target.set(id, {
        id,
        label: name,
        sublabel: role ? `${teamLabel} · ${role}` : teamLabel,
      });
    }
  };

  // 1. Players from this match's actual scorecards (never unrelated matches)
  for (const sc of match.scorecards ?? []) {
    const battingTeam = sc.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
    const bowlingTeam = sc.battingTeamId === match.teamA.id ? match.teamB : match.teamA;

    for (const b of sc.batters) {
      addOption(batterMap, b.name, battingTeam.shortName, b.role ?? 'Batter');
    }
    for (const dnb of sc.didNotBat ?? []) {
      addOption(batterMap, dnb, battingTeam.shortName, 'Squad');
    }
    for (const bw of sc.bowlers) {
      addOption(bowlerMap, bw.name, bowlingTeam.shortName, 'Bowler');
    }
  }

  // 2. For upcoming matches (no scorecards yet), pull strictly from announced Playing XI / squad / captains
  if (batterMap.size === 0 && bowlerMap.size === 0) {
    for (const team of [match.teamA, match.teamB]) {
      const members = [
        ...(team.playingXi ?? []),
        ...(team.squad ?? []),
      ];
      if (members.length > 0) {
        for (const member of members) {
          addOption(batterMap, member.name, team.shortName, member.role);
          addOption(bowlerMap, member.name, team.shortName, member.role);
        }
      } else if (team.captain) {
        addOption(batterMap, team.captain, team.shortName, 'Captain');
        addOption(bowlerMap, team.captain, team.shortName, 'Captain');
      }
    }
  }

  return {
    batters: Array.from(batterMap.values()).sort((a, b) => a.label.localeCompare(b.label)),
    bowlers: Array.from(bowlerMap.values()).sort((a, b) => a.label.localeCompare(b.label)),
  };
}

function buildFirstInningsLocked(match: MatchRecord): { locked: boolean; reason?: string } {
  if (match.status === 'COMPLETED') {
    return { locked: true, reason: 'Match is completed — predictions closed.' };
  }
  const secondInnings = match.innings[1];
  if (secondInnings && (secondInnings.runs > 0 || secondInnings.overs !== '0.0')) {
    return { locked: true, reason: 'First innings is already complete.' };
  }
  if (match.statusNote.toLowerCase().includes('innings break')) {
    return { locked: true, reason: 'First innings has ended.' };
  }
  return { locked: false };
}

function mapPredictionStatus(dbStatus: string): 'PENDING' | 'CORRECT' | 'INCORRECT' {
  if (dbStatus === 'WON') return 'CORRECT';
  if (dbStatus === 'LOST') return 'INCORRECT';
  return 'PENDING';
}

function buildSlotsForMatch(
  match: MatchRecord,
  userRows: {
    id: string;
    pollId: string;
    selectedOptionId: string;
    selectedLabel: string;
    status: string;
    pointsReward: number;
    createdAt: Date;
  }[]
): StructuredPredictionSlot[] {
  const byPollId = new Map(userRows.map((r) => [r.pollId, r]));
  const matchEnded = match.status === 'COMPLETED';
  const matchLockReason = matchEnded ? 'Match is completed — predictions closed.' : undefined;
  const firstInnLock = buildFirstInningsLocked(match);
  const { batters, bowlers } = extractMatchPlayers(match);

  const winnerOptions: PredictionOptionItem[] = [
    { id: match.teamA.id, label: match.teamA.name, sublabel: match.teamA.shortName },
    { id: match.teamB.id, label: match.teamB.name, sublabel: match.teamB.shortName },
  ];

  const rangeOptions = getScoreRangesForFormat(match.format).map((r) => ({
    id: r.id,
    label: r.label,
    sublabel: r.description,
  }));

  const makeUserState = (cat: StructuredPredictionCategory) => {
    const row = byPollId.get(buildStructuredPollId(match.id, cat));
    if (!row) return null;
    const status = mapPredictionStatus(row.status);
    return {
      id: row.id,
      selectedOptionId: row.selectedOptionId,
      selectedLabel: row.selectedLabel,
      status,
      pointsEarned: status === 'CORRECT' ? row.pointsReward : 0,
      createdAt: row.createdAt.toISOString(),
    };
  };

  return [
    {
      category: 'MATCH_WINNER',
      title: 'Match Winner Prediction',
      description: 'Pick which team will win this match. One submission per user.',
      points: PREDICTION_POINTS.MATCH_WINNER,
      locked: matchEnded,
      lockReason: matchLockReason,
      options: winnerOptions,
      userPrediction: makeUserState('MATCH_WINNER'),
    },
    {
      category: 'TOP_BATTER',
      title: 'Top Batter Prediction',
      description: 'Pick the player who will score the most runs in this match.',
      points: PREDICTION_POINTS.TOP_BATTER,
      locked: matchEnded,
      lockReason: matchLockReason,
      options: batters,
      emptyMessage:
        batters.length === 0
          ? 'No confirmed squad or scorecard players are available for this match yet.'
          : undefined,
      userPrediction: makeUserState('TOP_BATTER'),
    },
    {
      category: 'TOP_BOWLER',
      title: 'Top Bowler Prediction',
      description: 'Pick the player who will take the most wickets in this match.',
      points: PREDICTION_POINTS.TOP_BOWLER,
      locked: matchEnded,
      lockReason: matchLockReason,
      options: bowlers,
      emptyMessage:
        bowlers.length === 0
          ? 'No confirmed squad or scorecard bowlers are available for this match yet.'
          : undefined,
      userPrediction: makeUserState('TOP_BOWLER'),
    },
    {
      category: 'FIRST_INNINGS_SCORE',
      title: 'First Innings Score Prediction',
      description: `Predict the total runs scored in the 1st innings (${match.format} ranges).`,
      points: PREDICTION_POINTS.FIRST_INNINGS_SCORE,
      locked: firstInnLock.locked,
      lockReason: firstInnLock.reason,
      options: rangeOptions,
      userPrediction: makeUserState('FIRST_INNINGS_SCORE'),
    },
  ];
}

export const structuredPredictionService = {
  getScoringRules() {
    return {
      points: PREDICTION_POINTS,
      descriptions: {
        MATCH_WINNER: 'Correct match winner prediction',
        TOP_BATTER: 'Correct top run scorer in the match',
        TOP_BOWLER: 'Correct top wicket taker in the match',
        FIRST_INNINGS_SCORE: 'Correct first innings total score range',
      },
    };
  },

  async getMatchBoard(matchId: string, userId?: string) {
    const match = await matchService.findMatchById(matchId);
    if (!match) {
      throw new AppError(`Match "${matchId}" not found.`, 404, 'MATCH_NOT_FOUND');
    }

    const userRows = userId
      ? await prisma.prediction.findMany({
          where: {
            userId,
            matchId: match.id,
            category: { in: Object.keys(PREDICTION_POINTS) },
          },
        })
      : [];

    return {
      matchId: match.id,
      matchLabel: `${match.teamA.name} vs ${match.teamB.name}`,
      series: match.series,
      format: match.format,
      status: match.status,
      scoringRules: PREDICTION_POINTS,
      slots: buildSlotsForMatch(match, userRows),
    };
  },

  async submit(input: {
    matchId: string;
    userId: string;
    category: StructuredPredictionCategory;
    selectedOptionId: string;
  }) {
    const match = await matchService.findMatchById(input.matchId);
    if (!match) {
      throw new AppError(`Match "${input.matchId}" not found.`, 404, 'MATCH_NOT_FOUND');
    }

    const pollId = buildStructuredPollId(match.id, input.category);

    // Prevent duplicate submissions strictly on the backend
    const existing = await prisma.prediction.findUnique({
      where: {
        userId_matchId_pollId: {
          userId: input.userId,
          matchId: match.id,
          pollId,
        },
      },
    });
    if (existing) {
      throw new AppError(
        'You have already submitted this prediction for this match. Each prediction can be submitted only once.',
        409,
        'PREDICTION_ALREADY_SUBMITTED'
      );
    }

    const slots = buildSlotsForMatch(match, []);
    const slot = slots.find((s) => s.category === input.category);
    if (!slot) {
      throw new AppError('Invalid prediction category.', 400, 'INVALID_CATEGORY');
    }
    if (slot.locked) {
      throw new AppError(
        slot.lockReason ?? 'Predictions are closed for this match.',
        409,
        'PREDICTION_DEADLINE_PASSED'
      );
    }

    const chosen = slot.options.find((o) => o.id === input.selectedOptionId);
    if (!chosen) {
      throw new AppError(
        'Selected option is not valid for this match.',
        400,
        'INVALID_OPTION'
      );
    }

    const pointsReward = PREDICTION_POINTS[input.category];

    const created = await prisma.prediction.create({
      data: {
        matchId: match.id,
        userId: input.userId,
        pollId,
        question: slot.title,
        category: input.category,
        selectedOptionId: chosen.id,
        selectedLabel: chosen.label,
        pointsReward,
        status: 'PENDING',
      },
    });

    return {
      prediction: {
        id: created.id,
        matchId: created.matchId,
        category: created.category,
        selectedOptionId: created.selectedOptionId,
        selectedLabel: created.selectedLabel,
        pointsReward: created.pointsReward,
        status: 'PENDING' as const,
        pointsEarned: 0,
        createdAt: created.createdAt.toISOString(),
      },
      board: await this.getMatchBoard(match.id, input.userId),
    };
  },

  async getUserPredictions(userId: string): Promise<UserPredictionRecord[]> {
    const rows = await prisma.prediction.findMany({
      where: { userId },
      include: {
        match: {
          select: {
            teamAName: true,
            teamBName: true,
            series: true,
            format: true,
            status: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map((r) => {
      const status = mapPredictionStatus(r.status);
      return {
        id: r.id,
        matchId: r.matchId,
        matchLabel: `${r.match.teamAName} vs ${r.match.teamBName}`,
        series: r.match.series,
        format: r.match.format,
        matchStatus: r.match.status,
        category: r.category,
        question: r.question,
        selectedOptionId: r.selectedOptionId,
        selectedLabel: r.selectedLabel,
        pointsReward: r.pointsReward,
        pointsEarned: status === 'CORRECT' ? r.pointsReward : 0,
        status,
        createdAt: r.createdAt.toISOString(),
      };
    });
  },

  /**
   * Idempotently evaluates all PENDING structured predictions for a COMPLETED match.
   * Uses conditional `updateMany({ where: { id, status: 'PENDING' } })` inside a DB transaction
   * so duplicate evaluations can NEVER double-award points.
   */
  async evaluateCompletedMatch(matchId: string) {
    const match = await matchService.findMatchById(matchId);
    if (!match) {
      throw new AppError(`Match "${matchId}" not found.`, 404, 'MATCH_NOT_FOUND');
    }
    if (match.status !== 'COMPLETED') {
      return { matchId, evaluatedCount: 0, skippedReason: 'MATCH_NOT_COMPLETED' };
    }

    const pendingRows = await prisma.prediction.findMany({
      where: {
        matchId: match.id,
        status: 'PENDING',
        category: { in: Object.keys(PREDICTION_POINTS) },
      },
    });

    if (pendingRows.length === 0) {
      return { matchId: match.id, evaluatedCount: 0 };
    }

    const winnerTeamId = extractWinnerTeamId(match);

    // Top batter IDs (ties allowed) strictly from match scorecards
    const batterTotals = new Map<string, number>();
    for (const sc of match.scorecards ?? []) {
      for (const b of sc.batters) {
        const key = slugify(cleanPlayerName(b.name));
        batterTotals.set(key, (batterTotals.get(key) ?? 0) + b.runs);
      }
    }
    const maxRuns = batterTotals.size > 0 ? Math.max(...batterTotals.values()) : -1;
    const topBatterIds = new Set(
      Array.from(batterTotals.entries())
        .filter(([, r]) => r === maxRuns && maxRuns > 0)
        .map(([id]) => id)
    );

    // Top bowler IDs (ties allowed) strictly from match scorecards
    const bowlerTotals = new Map<string, number>();
    for (const sc of match.scorecards ?? []) {
      for (const bw of sc.bowlers) {
        const key = slugify(cleanPlayerName(bw.name));
        bowlerTotals.set(key, (bowlerTotals.get(key) ?? 0) + bw.wickets);
      }
    }
    const maxWkts = bowlerTotals.size > 0 ? Math.max(...bowlerTotals.values()) : -1;
    const topBowlerIds = new Set(
      Array.from(bowlerTotals.entries())
        .filter(([, w]) => w === maxWkts && maxWkts > 0)
        .map(([id]) => id)
    );

    // First innings score range
    const firstInningsRuns = match.innings[0]?.runs;
    const firstInningsRangeId =
      typeof firstInningsRuns === 'number'
        ? matchRunsToRangeId(firstInningsRuns, match.format)
        : null;

    let evaluatedCount = 0;

    await prisma.$transaction(async (tx) => {
      for (const row of pendingRows) {
        let isCorrect: boolean | null = null;

        if (row.category === 'MATCH_WINNER' && winnerTeamId) {
          isCorrect = row.selectedOptionId === winnerTeamId;
        } else if (row.category === 'TOP_BATTER' && topBatterIds.size > 0) {
          isCorrect = topBatterIds.has(row.selectedOptionId);
        } else if (row.category === 'TOP_BOWLER' && topBowlerIds.size > 0) {
          isCorrect = topBowlerIds.has(row.selectedOptionId);
        } else if (row.category === 'FIRST_INNINGS_SCORE' && firstInningsRangeId) {
          isCorrect = row.selectedOptionId === firstInningsRangeId;
        }

        if (isCorrect === null) continue;

        // Atomic guard: ONLY transition if still PENDING (prevents duplicate awards!)
        const updated = await tx.prediction.updateMany({
          where: { id: row.id, status: 'PENDING' },
          data: {
            status: isCorrect ? 'WON' : 'LOST',
            isCorrect,
          },
        });

        if (updated.count === 1) {
          evaluatedCount += 1;
          const user = await tx.user.findUnique({
            where: { id: row.userId },
            select: {
              points: true,
              predictionsWon: true,
              predictionsTotal: true,
              streak: true,
            },
          });
          if (user) {
            const nextTotal = user.predictionsTotal + 1;
            const nextWon = user.predictionsWon + (isCorrect ? 1 : 0);
            const nextPoints = user.points + (isCorrect ? row.pointsReward : 0);
            const nextAccuracy =
              nextTotal > 0 ? Number(((nextWon / nextTotal) * 100).toFixed(1)) : 0;
            const nextStreak = isCorrect ? user.streak + 1 : 0;

            await tx.user.update({
              where: { id: row.userId },
              data: {
                points: nextPoints,
                predictionsWon: nextWon,
                predictionsTotal: nextTotal,
                accuracy: nextAccuracy,
                streak: nextStreak,
              },
            });
          }
        }
      }
    });

    return { matchId: match.id, evaluatedCount };
  },

  /**
   * Genuine Fan Leaderboard computed strictly from real SQLite Prediction rows.
   * Zero fake users, zero fabricated points, zero inflated multipliers.
   */
  async getGenuineLeaderboard(input: {
    scope?: 'ALL_TIME' | 'TOURNAMENT';
    series?: string;
    currentUserId?: string;
  }) {
    const scope = input.scope === 'TOURNAMENT' ? 'TOURNAMENT' : 'ALL_TIME';

    const [predictions, matchesWithSeries] = await Promise.all([
      prisma.prediction.findMany({
        where:
          scope === 'TOURNAMENT' && input.series
            ? { match: { series: input.series } }
            : undefined,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              handle: true,
              favoriteTeamCode: true,
              role: true,
            },
          },
        },
      }),
      prisma.match.findMany({ select: { series: true }, distinct: ['series'] }),
    ]);

    const agg = new Map<
      string,
      {
        userId: string;
        username: string;
        handle: string;
        favoriteTeamCode: string;
        totalPoints: number;
        correctPredictions: number;
        totalPredictions: number;
        evaluatedPredictions: number;
      }
    >();

    for (const p of predictions) {
      if (!p.user || p.user.role !== 'FAN') continue;
      let entry = agg.get(p.user.id);
      if (!entry) {
        entry = {
          userId: p.user.id,
          username: p.user.name,
          handle: p.user.handle,
          favoriteTeamCode: p.user.favoriteTeamCode,
          totalPoints: 0,
          correctPredictions: 0,
          totalPredictions: 0,
          evaluatedPredictions: 0,
        };
        agg.set(p.user.id, entry);
      }
      entry.totalPredictions += 1;
      if (p.status === 'WON') {
        entry.correctPredictions += 1;
        entry.evaluatedPredictions += 1;
        entry.totalPoints += p.pointsReward;
      } else if (p.status === 'LOST') {
        entry.evaluatedPredictions += 1;
      }
    }

    const rows: GenuineLeaderboardRow[] = Array.from(agg.values())
      .map((e) => ({
        ...e,
        accuracy:
          e.evaluatedPredictions > 0
            ? Number(((e.correctPredictions / e.evaluatedPredictions) * 100).toFixed(1))
            : 0,
        rank: 0,
        isCurrentUser: Boolean(input.currentUserId && e.userId === input.currentUserId),
      }))
      .sort(
        (a, b) =>
          b.totalPoints - a.totalPoints ||
          b.accuracy - a.accuracy ||
          b.correctPredictions - a.correctPredictions ||
          a.username.localeCompare(b.username)
      )
      .map((row, idx) => ({ ...row, rank: idx + 1 }));

    const myStanding =
      rows.find((r) => r.isCurrentUser) ?? null;

    return {
      scope,
      series: input.series ?? null,
      scoringRules: PREDICTION_POINTS,
      availableSeries: matchesWithSeries.map((m) => m.series).sort(),
      entries: rows,
      myStanding,
    };
  },
};
