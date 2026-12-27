import type { BallEvent, Innings, Match } from '@prisma/client';
import { prisma } from '../database/prisma.js';
import type {
  BallOutcome,
  CommentaryItem,
  InningsScorecard,
  MatchFormat,
  MatchRecord,
  MatchStatsData,
  MatchStatus,
} from '../types/cricket.js';

export interface MatchFilterQuery {
  status?: MatchStatus;
  format?: MatchFormat;
}

const VALID_STATUSES = new Set<MatchStatus>(['LIVE', 'UPCOMING', 'COMPLETED']);
const VALID_FORMATS = new Set<MatchFormat>(['TEST', 'ODI', 'T20I', 'T20']);

function safeParseJson<T>(raw: string | null | undefined): T | undefined {
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

function mapBallEvent(ev: BallEvent): CommentaryItem {
  return {
    id: ev.id,
    seq: ev.seq,
    over: ev.overLabel,
    overNumber: ev.overNumber,
    ballNumber: ev.ballNumber,
    bowler: ev.bowler,
    batter: ev.batter,
    outcome: ev.outcome as BallOutcome,
    runs: ev.runs,
    isLegal: ev.isLegal,
    overCompleted: ev.overCompleted,
    isWicket: ev.isWicket,
    isBoundary: ev.isBoundary,
    isMilestone: ev.isMilestone || undefined,
    headline: ev.headline,
    description: ev.description,
    timestamp: ev.timestamp,
    winProbShift: ev.winProbShift ?? undefined,
  };
}

function mapMatchRecord(
  row: Match & { innings: Innings[]; ballEvents: BallEvent[] }
): MatchRecord {
  const orderedInnings = [...row.innings].sort(
    (a, b) => a.inningsNumber - b.inningsNumber
  );
  const orderedCommentary = [...row.ballEvents]
    .sort((a, b) => {
      if (a.seq !== b.seq) return b.seq - a.seq;
      return a.overNumber !== b.overNumber
        ? b.overNumber - a.overNumber
        : b.ballNumber - a.ballNumber;
    })
    .map(mapBallEvent);

  return {
    id: row.id,
    slug: row.slug,
    series: row.series,
    matchNumber: row.matchNumber,
    format: row.format as MatchFormat,
    status: row.status as MatchStatus,
    featured: row.featured,
    venue: row.venue,
    city: row.city,
    dateLabel: row.dateLabel,
    startTimeLocal: row.startTimeLocal,
    toss: row.toss ?? undefined,
    umpires: safeParseJson<string[]>(row.umpiresJson),
    referee: row.referee ?? undefined,
    statusNote: row.statusNote,
    detailedSituation: row.detailedSituation ?? undefined,
    target: row.target ?? undefined,
    currentRunRate: row.currentRunRate ?? undefined,
    requiredRunRate: row.requiredRunRate ?? undefined,
    runsNeeded: row.runsNeeded ?? undefined,
    ballsRemaining: row.ballsRemaining ?? undefined,
    teamA: {
      id: row.teamAId,
      name: row.teamAName,
      shortName: row.teamAShortName,
      code: row.teamACode,
      accentHex: row.teamAAccentHex,
      ranking: row.teamARanking ?? undefined,
      captain: row.teamACaptain ?? undefined,
    },
    teamB: {
      id: row.teamBId,
      name: row.teamBName,
      shortName: row.teamBShortName,
      code: row.teamBCode,
      accentHex: row.teamBAccentHex,
      ranking: row.teamBRanking ?? undefined,
      captain: row.teamBCaptain ?? undefined,
    },
    innings: orderedInnings.map((i) => ({
      battingTeamId: i.battingTeamId,
      label: i.label,
      runs: i.runs,
      wickets: i.wickets,
      overs: i.overs,
      runRate: i.runRate,
      declared: i.declared || undefined,
      allOut: i.allOut || undefined,
    })),
    activeInningsIndex: row.activeInningsIndex ?? undefined,
    playerOfTheMatch: row.playerOfTheMatch ?? undefined,
    resultMargin: row.resultMargin ?? undefined,
    currentCrease: safeParseJson<MatchRecord['currentCrease']>(row.currentCreaseJson),
    scorecards: safeParseJson<InningsScorecard[]>(row.scorecardsJson),
    commentary: orderedCommentary,
    stats: safeParseJson<MatchStatsData>(row.statsJson),
  };
}

export const matchService = {
  async listMatches(query: MatchFilterQuery = {}): Promise<MatchRecord[]> {
    const where: { status?: string; format?: string } = {};
    if (query.status && VALID_STATUSES.has(query.status)) {
      where.status = query.status;
    }
    if (query.format && VALID_FORMATS.has(query.format)) {
      where.format = query.format;
    }

    const rows = await prisma.match.findMany({
      where,
      include: {
        innings: true,
        ballEvents: {
          orderBy: [{ overNumber: 'desc' }, { ballNumber: 'desc' }],
          take: 3,
        },
      },
      orderBy: [{ featured: 'desc' }, { status: 'asc' }, { id: 'asc' }],
    });

    return rows.map(mapMatchRecord);
  },

  async findMatchById(idOrSlug: string): Promise<MatchRecord | undefined> {
    const normalized = idOrSlug.trim();
    const row = await prisma.match.findFirst({
      where: {
        OR: [{ id: normalized }, { slug: normalized }],
      },
      include: {
        innings: true,
        ballEvents: true,
      },
    });
    return row ? mapMatchRecord(row) : undefined;
  },

  async updateMatchStatus(
    id: string,
    payload: { status?: MatchStatus; statusNote?: string }
  ): Promise<MatchRecord | undefined> {
    const existing = await prisma.match.findUnique({ where: { id } });
    if (!existing) return undefined;

    const updated = await prisma.match.update({
      where: { id },
      data: {
        ...(payload.status && VALID_STATUSES.has(payload.status)
          ? { status: payload.status }
          : {}),
        ...(typeof payload.statusNote === 'string' && payload.statusNote.trim().length > 0
          ? { statusNote: payload.statusNote.trim() }
          : {}),
      },
      include: {
        innings: true,
        ballEvents: true,
      },
    });
    return mapMatchRecord(updated);
  },
};
