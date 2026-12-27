import { prisma } from '../database/prisma.js';
import { AppError } from '../middleware/errorHandler.js';

export type RunBucket = '0-5' | '6-10' | '11+';

const BUCKET_ORDER: RunBucket[] = ['0-5', '6-10', '11+'];

export function isValidBucket(value: unknown): value is RunBucket {
  return value === '0-5' || value === '6-10' || value === '11+';
}

export function getBucketForRuns(runs: number): RunBucket {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function scoreBucketPrediction(
  predicted: RunBucket,
  actual: RunBucket
): { status: 'EXACT' | 'ADJACENT' | 'MISS'; points: number } {
  const diff = Math.abs(
    BUCKET_ORDER.indexOf(predicted) - BUCKET_ORDER.indexOf(actual)
  );
  if (diff === 0) return { status: 'EXACT', points: 10 };
  if (diff === 1) return { status: 'ADJACENT', points: 3 };
  return { status: 'MISS', points: 0 };
}

export interface OverPredictionState {
  matchId: string;
  currentOverNumber: number; // 1-indexed over currently being bowled (e.g., 42)
  currentOverLegalBalls: number; // 0..5
  openOverNumber: number; // next over open for prediction (e.g., 43)
  ballsUntilLock: number;
  poolCounts: Record<RunBucket, number>;
  totalPoolVotes: number;
  userOpenPrediction: {
    id: string;
    overNumber: number;
    bucket: RunBucket;
    status: string;
  } | null;
  history: {
    id: string;
    overNumber: number;
    bucket: RunBucket;
    actualRuns: number | null;
    actualBucket: string | null;
    pointsAwarded: number | null;
    status: string;
    createdAt: string;
  }[];
}

export interface LiveOverProgress {
  currentOverNumber: number;
  currentOverLegalBalls: number;
  matchComplete: boolean;
}

/**
 * Computes current over progress directly from SQLite `Innings` / `Match` row.
 */
export async function getCurrentOverProgress(matchId: string): Promise<LiveOverProgress> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: { innings: true },
  });
  if (!match) {
    throw new AppError(`Match "${matchId}" not found.`, 404, 'MATCH_NOT_FOUND');
  }

  const orderedInnings = [...match.innings].sort(
    (a, b) => a.inningsNumber - b.inningsNumber
  );
  const activeIdx = match.activeInningsIndex ?? orderedInnings.length - 1;
  const active = orderedInnings[activeIdx] ?? orderedInnings[orderedInnings.length - 1];

  if (!active) {
    return {
      currentOverNumber: 1,
      currentOverLegalBalls: 0,
      matchComplete: match.status === 'COMPLETED',
    };
  }

  const [wholeStr, ballStr = '0'] = active.overs.split('.');
  const completedOvers = Number.parseInt(wholeStr, 10) || 0;
  const ballsInCurrent = Number.parseInt(ballStr, 10) || 0;
  const currentOverNumber = completedOvers + 1;

  return {
    currentOverNumber,
    currentOverLegalBalls: ballsInCurrent,
    matchComplete: match.status === 'COMPLETED',
  };
}

export const overPredictionService = {
  async getState(matchId: string, userId?: string): Promise<OverPredictionState> {
    const progress = await getCurrentOverProgress(matchId);
    const openOverNumber = progress.currentOverNumber + 1;
    const ballsUntilLock = Math.max(0, 6 - progress.currentOverLegalBalls);

    const [openVotes, userRows] = await Promise.all([
      prisma.overPrediction.findMany({
        where: { matchId, overNumber: openOverNumber },
        select: { bucket: true },
      }),
      userId
        ? prisma.overPrediction.findMany({
            where: { matchId, userId },
            orderBy: { overNumber: 'desc' },
            take: 15,
          })
        : Promise.resolve([]),
    ]);

    const poolCounts: Record<RunBucket, number> = { '0-5': 0, '6-10': 0, '11+': 0 };
    for (const v of openVotes) {
      if (isValidBucket(v.bucket)) {
        poolCounts[v.bucket] += 1;
      }
    }
    const totalPoolVotes = poolCounts['0-5'] + poolCounts['6-10'] + poolCounts['11+'];

    const userOpen = userRows.find((r) => r.overNumber === openOverNumber) ?? null;

    return {
      matchId,
      currentOverNumber: progress.currentOverNumber,
      currentOverLegalBalls: progress.currentOverLegalBalls,
      openOverNumber,
      ballsUntilLock,
      poolCounts,
      totalPoolVotes,
      userOpenPrediction: userOpen
        ? {
            id: userOpen.id,
            overNumber: userOpen.overNumber,
            bucket: userOpen.bucket as RunBucket,
            status: userOpen.status,
          }
        : null,
      history: userRows.map((r) => ({
        id: r.id,
        overNumber: r.overNumber,
        bucket: r.bucket as RunBucket,
        actualRuns: r.actualRuns,
        actualBucket: r.actualBucket,
        pointsAwarded: r.pointsAwarded,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  },

  async submitPrediction(input: {
    matchId: string;
    userId: string;
    overNumber: number;
    bucket: RunBucket;
  }): Promise<{ prediction: { id: string; overNumber: number; bucket: RunBucket; status: string }; state: OverPredictionState }> {
    const progress = await getCurrentOverProgress(input.matchId);
    if (progress.matchComplete) {
      throw new AppError(
        'This match has finished; predictions are closed.',
        409,
        'OVER_LOCKED'
      );
    }

    // Rule: Once an over begins (<= currentOverNumber), predictions for it are LOCKED.
    if (input.overNumber <= progress.currentOverNumber) {
      throw new AppError(
        `Predictions for Over ${input.overNumber} are locked because the over has already started.`,
        409,
        'OVER_LOCKED'
      );
    }

    // Only allow predicting the immediate next over (keeps UX crisp & prevents far-future stuffing)
    const openOverNumber = progress.currentOverNumber + 1;
    if (input.overNumber !== openOverNumber) {
      throw new AppError(
        `Only Over ${openOverNumber} is currently open for prediction.`,
        400,
        'INVALID_OVER_NUMBER'
      );
    }

    // Rule: Strictly ONE prediction per user per over (checked + DB unique constraint)
    const existing = await prisma.overPrediction.findUnique({
      where: {
        userId_matchId_overNumber: {
          userId: input.userId,
          matchId: input.matchId,
          overNumber: input.overNumber,
        },
      },
      select: { id: true },
    });

    if (existing) {
      throw new AppError(
        `You already submitted a prediction for Over ${input.overNumber}. Only one prediction per over is allowed.`,
        409,
        'DUPLICATE_PREDICTION'
      );
    }

    const created = await prisma.overPrediction.create({
      data: {
        matchId: input.matchId,
        userId: input.userId,
        overNumber: input.overNumber,
        bucket: input.bucket,
        status: 'PENDING',
      },
    });

    const state = await this.getState(input.matchId, input.userId);
    return {
      prediction: {
        id: created.id,
        overNumber: created.overNumber,
        bucket: created.bucket as RunBucket,
        status: created.status,
      },
      state,
    };
  },

  /**
   * Settles all PENDING predictions for a completed over using ACTUAL runs
   * summed from stored `BallEvent` records, updating user points, accuracy,
   * and consecutive exact prediction streak atomically.
   */
  async settleOver(
    matchId: string,
    overNumber: number,
    actualRuns: number
  ): Promise<{
    overNumber: number;
    actualRuns: number;
    actualBucket: RunBucket;
    settledCount: number;
  }> {
    const actualBucket = getBucketForRuns(actualRuns);
    const pending = await prisma.overPrediction.findMany({
      where: { matchId, overNumber, status: 'PENDING' },
    });

    if (pending.length === 0) {
      return { overNumber, actualRuns, actualBucket, settledCount: 0 };
    }

    const now = new Date();
    for (const pred of pending) {
      const outcome = scoreBucketPrediction(pred.bucket as RunBucket, actualBucket);

      await prisma.$transaction(async (tx) => {
        await tx.overPrediction.update({
          where: { id: pred.id },
          data: {
            actualRuns,
            actualBucket,
            pointsAwarded: outcome.points,
            status: outcome.status,
            settledAt: now,
          },
        });

        const user = await tx.user.findUnique({ where: { id: pred.userId } });
        if (!user) return;

        const nextTotal = user.predictionsTotal + 1;
        const isExact = outcome.status === 'EXACT';
        const nextWon = user.predictionsWon + (isExact ? 1 : 0);
        const nextStreak = isExact ? user.streak + 1 : 0;
        const nextPoints = user.points + outcome.points;
        const nextAccuracy =
          nextTotal > 0 ? Number(((nextWon / nextTotal) * 100).toFixed(1)) : 0;

        await tx.user.update({
          where: { id: user.id },
          data: {
            points: nextPoints,
            predictionsTotal: nextTotal,
            predictionsWon: nextWon,
            accuracy: nextAccuracy,
            streak: nextStreak,
          },
        });
      });
    }

    return {
      overNumber,
      actualRuns,
      actualBucket,
      settledCount: pending.length,
    };
  },
};
