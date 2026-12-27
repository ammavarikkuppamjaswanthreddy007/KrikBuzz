import { prisma } from '../database/prisma.js';
import {
  findPollDefinition,
  getPollsForMatch,
  POLL_DEFINITIONS,
  type PollDefinition,
} from '../data/pollDefinitions.js';
import { AppError } from '../middleware/errorHandler.js';
import { isSportScoreMatchId } from './sportScoreService.js';

// In-memory live chat rooms for real SportScore matches (keeps SQLite Demo DB strictly separate)
interface LiveChatRecord {
  id: string;
  matchId: string;
  userId: string | null;
  author: string;
  teamCode: string;
  text: string;
  isAnalyst: boolean;
  isPinned: boolean;
  reactions: number;
  timestamp: string;
  createdAt: Date;
}
const realChatByMatch = new Map<string, LiveChatRecord[]>();

export interface HydratedPollOption {
  id: string;
  label: string;
  sublabel?: string;
  votes: number;
  oddsMultiplier: string;
}

export interface HydratedPoll {
  id: string;
  matchId: string;
  matchShortLabel: string;
  question: string;
  category: PollDefinition['category'];
  status: PollDefinition['status'];
  closesIn: string;
  totalParticipants: number;
  pointsReward: number;
  userSelectedOptionId: string | null;
  options: HydratedPollOption[];
}

export interface LeaderboardRow {
  rank: number;
  prevRank: number;
  userId: string;
  handle: string;
  displayName: string;
  favoriteTeamCode: string;
  points: number;
  accuracy: number;
  streak: number;
  predictionsWon: number;
  predictionsTotal: number;
  matchPicksCount: number;
  badge?: string;
  timeframe: 'MATCH' | 'WEEKLY' | 'SEASON';
}

async function hydratePolls(
  definitions: PollDefinition[],
  userId?: string
): Promise<HydratedPoll[]> {
  if (definitions.length === 0) return [];
  const pollIds = definitions.map((d) => d.id);

  const [dbVotes, userVotes] = await Promise.all([
    prisma.prediction.findMany({
      where: { pollId: { in: pollIds } },
      select: { pollId: true, selectedOptionId: true },
    }),
    userId
      ? prisma.prediction.findMany({
          where: { userId, pollId: { in: pollIds } },
          select: { pollId: true, selectedOptionId: true },
        })
      : Promise.resolve([]),
  ]);

  const countsByPoll = new Map<string, Map<string, number>>();
  for (const row of dbVotes) {
    let map = countsByPoll.get(row.pollId);
    if (!map) {
      map = new Map();
      countsByPoll.set(row.pollId, map);
    }
    map.set(row.selectedOptionId, (map.get(row.selectedOptionId) ?? 0) + 1);
  }

  const userPickMap = new Map(userVotes.map((u) => [u.pollId, u.selectedOptionId]));

  return definitions.map((def) => {
    const dbOptionCounts = countsByPoll.get(def.id);
    const options: HydratedPollOption[] = def.options.map((opt) => ({
      id: opt.id,
      label: opt.label,
      sublabel: opt.sublabel,
      oddsMultiplier: opt.oddsMultiplier,
      // Combine real SQLite rows cleanly with initial demo baseline
      votes: opt.seedVotes + (dbOptionCounts?.get(opt.id) ?? 0),
    }));
    const totalParticipants = options.reduce((sum, o) => sum + o.votes, 0);

    return {
      id: def.id,
      matchId: def.matchId,
      matchShortLabel: def.matchShortLabel,
      question: def.question,
      category: def.category,
      status: def.status,
      closesIn: def.closesIn,
      pointsReward: def.pointsReward,
      totalParticipants,
      userSelectedOptionId: userPickMap.get(def.id) ?? null,
      options,
    };
  });
}

export const fanArenaService = {
  async listAllPolls(userId?: string): Promise<HydratedPoll[]> {
    return hydratePolls(POLL_DEFINITIONS, userId);
  },

  async listMatchPolls(matchId: string, userId?: string): Promise<HydratedPoll[]> {
    return hydratePolls(getPollsForMatch(matchId), userId);
  },

  async submitPrediction(input: {
    matchId: string;
    userId: string;
    pollId: string;
    selectedOptionId: string;
  }): Promise<{ poll: HydratedPoll; savedPredictionId: string }> {
    const matchExists = await prisma.match.findUnique({
      where: { id: input.matchId },
      select: { id: true },
    });
    if (!matchExists) {
      throw new AppError(`Match "${input.matchId}" not found.`, 404, 'MATCH_NOT_FOUND');
    }

    const pollDef = findPollDefinition(input.pollId);
    if (!pollDef || pollDef.matchId !== input.matchId) {
      throw new AppError(
        `Prediction poll "${input.pollId}" does not exist for match "${input.matchId}".`,
        404,
        'POLL_NOT_FOUND'
      );
    }

    if (pollDef.status !== 'OPEN') {
      throw new AppError('This prediction poll is locked.', 409, 'POLL_LOCKED');
    }

    const option = pollDef.options.find((o) => o.id === input.selectedOptionId);
    if (!option) {
      throw new AppError(
        `Option "${input.selectedOptionId}" is invalid for this poll.`,
        400,
        'INVALID_OPTION'
      );
    }

    const saved = await prisma.prediction.upsert({
      where: {
        userId_matchId_pollId: {
          userId: input.userId,
          matchId: input.matchId,
          pollId: input.pollId,
        },
      },
      update: {
        selectedOptionId: option.id,
        selectedLabel: option.label,
      },
      create: {
        userId: input.userId,
        matchId: input.matchId,
        pollId: input.pollId,
        question: pollDef.question,
        category: pollDef.category,
        selectedOptionId: option.id,
        selectedLabel: option.label,
        pointsReward: pollDef.pointsReward,
        status: 'PENDING',
      },
    });

    const [hydrated] = await hydratePolls([pollDef], input.userId);
    return { poll: hydrated, savedPredictionId: saved.id };
  },

  async getMatchLeaderboard(
    matchId: string,
    timeframe: 'MATCH' | 'WEEKLY' | 'SEASON' = 'SEASON'
  ): Promise<LeaderboardRow[]> {
    if (timeframe === 'MATCH') {
      // Strictly real per-match prediction records (no artificial global point additions)
      const [polls, overs] = await Promise.all([
        prisma.prediction.findMany({
          where: { matchId },
          include: {
            user: {
              select: {
                id: true,
                handle: true,
                name: true,
                favoriteTeamCode: true,
                accuracy: true,
                streak: true,
                badge: true,
              },
            },
          },
        }),
        prisma.overPrediction.findMany({
          where: { matchId },
          include: {
            user: {
              select: {
                id: true,
                handle: true,
                name: true,
                favoriteTeamCode: true,
                accuracy: true,
                streak: true,
                badge: true,
              },
            },
          },
        }),
      ]);

      const agg = new Map<
        string,
        {
          userId: string;
          handle: string;
          displayName: string;
          favoriteTeamCode: string;
          points: number;
          won: number;
          total: number;
          streak: number;
          badge?: string;
        }
      >();

      const ensure = (u: {
        id: string;
        handle: string;
        name: string;
        favoriteTeamCode: string;
        streak: number;
        badge: string | null;
      }) => {
        let entry = agg.get(u.id);
        if (!entry) {
          entry = {
            userId: u.id,
            handle: u.handle,
            displayName: u.name,
            favoriteTeamCode: u.favoriteTeamCode,
            points: 0,
            won: 0,
            total: 0,
            streak: u.streak,
            badge: u.badge ?? undefined,
          };
          agg.set(u.id, entry);
        }
        return entry;
      };

      for (const p of polls) {
        const entry = ensure(p.user);
        entry.total += 1;
        if (p.status === 'WON' || p.isCorrect === true) {
          entry.won += 1;
          entry.points += p.pointsReward;
        }
      }

      for (const op of overs) {
        const entry = ensure(op.user);
        entry.total += 1;
        if (op.status === 'EXACT' || op.status === 'ADJACENT') {
          if (op.status === 'EXACT') entry.won += 1;
          entry.points += op.pointsAwarded ?? 0;
        }
      }

      const rows = Array.from(agg.values()).map((e) => ({
        userId: e.userId,
        handle: e.handle,
        displayName: e.displayName,
        favoriteTeamCode: e.favoriteTeamCode,
        points: e.points,
        accuracy: e.total > 0 ? Number(((e.won / e.total) * 100).toFixed(1)) : 0,
        streak: e.streak,
        predictionsWon: e.won,
        predictionsTotal: e.total,
        matchPicksCount: e.total,
        badge: e.badge,
        timeframe: 'MATCH' as const,
      }));

      rows.sort(
        (a, b) =>
          b.points - a.points ||
          b.predictionsWon - a.predictionsWon ||
          b.predictionsTotal - a.predictionsTotal ||
          a.displayName.localeCompare(b.displayName)
      );

      return rows.map((row, idx) => ({
        ...row,
        rank: idx + 1,
        prevRank: idx + 1,
      }));
    }

    const users = await prisma.user.findMany({
      where: { role: 'FAN' },
      include: {
        predictions: { select: { id: true, pointsReward: true } },
      },
      orderBy: [{ points: 'desc' }, { accuracy: 'desc' }, { streak: 'desc' }],
    });

    const rows = users.map((u) => {
      const matchPicksCount = u.predictions.length;
      const computedPoints =
        timeframe === 'WEEKLY' ? Math.round(u.points * 0.16) : u.points;

      return {
        userId: u.id,
        handle: u.handle,
        displayName: u.name,
        favoriteTeamCode: u.favoriteTeamCode,
        points: computedPoints,
        accuracy: u.accuracy,
        streak: u.streak,
        predictionsWon: u.predictionsWon,
        predictionsTotal: u.predictionsTotal,
        matchPicksCount,
        badge: u.badge ?? undefined,
        timeframe,
      };
    });

    rows.sort((a, b) => b.points - a.points || b.accuracy - a.accuracy);

    return rows.map((row, idx) => ({
      ...row,
      rank: idx + 1,
      prevRank: idx + 1,
    }));
  },

  async listChatMessages(matchId: string) {
    if (isSportScoreMatchId(matchId)) {
      return realChatByMatch.get(matchId) ?? [];
    }
    return prisma.chatMessage.findMany({
      where: { matchId },
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'asc' }],
    });
  },

  async createChatMessage(input: {
    matchId: string;
    userId: string;
    text: string;
  }) {
    const user = await prisma.user.findUnique({
      where: { id: input.userId },
      select: { id: true, name: true, favoriteTeamCode: true, role: true },
    });
    if (!user) {
      throw new AppError('User account not found.', 401, 'UNAUTHORIZED');
    }

    const now = new Date();
    const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    if (isSportScoreMatchId(input.matchId)) {
      const msg: LiveChatRecord = {
        id: `rc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        matchId: input.matchId,
        userId: user.id,
        author: user.name,
        teamCode: user.favoriteTeamCode,
        text: input.text.trim(),
        isAnalyst: user.role === 'ADMIN',
        isPinned: false,
        reactions: 0,
        timestamp,
        createdAt: now,
      };
      const existing = realChatByMatch.get(input.matchId) ?? [];
      existing.push(msg);
      if (existing.length > 100) existing.shift();
      realChatByMatch.set(input.matchId, existing);
      return msg;
    }

    const matchExists = await prisma.match.findUnique({
      where: { id: input.matchId },
      select: { id: true },
    });
    if (!matchExists) {
      throw new AppError(`Match "${input.matchId}" not found.`, 404, 'MATCH_NOT_FOUND');
    }

    return prisma.chatMessage.create({
      data: {
        matchId: input.matchId,
        userId: user.id,
        author: user.name,
        teamCode: user.favoriteTeamCode,
        text: input.text.trim(),
        isAnalyst: user.role === 'ADMIN',
        timestamp,
      },
    });
  },
};
