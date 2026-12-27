import { prisma } from '../database/prisma.js';
import { DEMO_MATCHES } from '../data/demoMatches.js';
import type { BallOutcome, BatterRow, BowlerRow, MatchRecord, OverSummary } from '../types/cricket.js';
import { matchService } from './matchService.js';
import { overPredictionService, type RunBucket } from './overPredictionService.js';
import { structuredPredictionService } from './structuredPredictionService.js';

export const LIVE_MATCH_ID = 'ind-vs-aus-2026';
const DELIVERY_INTERVAL_MS = 3000;

interface BaselineState {
  target: number;
  maxOvers: number;
  baseRuns: number;
  baseWickets: number;
  baseLegalBalls: number; // 41.2 = 248
  baseBatters: BatterRow[];
  nextBattersQueue: { id: string; name: string; role: string }[];
  baseBowlers: BowlerRow[];
  bowlerRotation: string[];
  baseRecentOvers: OverSummary[];
  initialStrikerIdx: number;
  initialNonStrikerIdx: number;
  initialBowlerIdx: number;
}

export interface MatchCompletedPayload {
  matchId: string;
  status: 'COMPLETED';
  winnerTeamId: string | null;
  winnerTeamName: string | null;
  loserTeamName: string | null;
  resultText: string;
  playerOfTheMatch: string | null;
  completedAt: string;
}

export interface EngineBroadcastHooks {
  onDelivery?: (payload: {
    matchId: string;
    seq: number;
    ball: NonNullable<MatchRecord['commentary']>[number];
    match: MatchRecord;
  }) => void;
  onMatchCompleted?: (payload: MatchCompletedPayload) => void;
  hasViewers?: () => boolean;
  onOverSettled?: (payload: {
    matchId: string;
    overNumber: number;
    actualRuns: number;
    actualBucket: RunBucket;
    settledCount: number;
  }) => void;
  onEngineReset?: (payload: { matchId: string; match: MatchRecord }) => void;
}

function getBaselineMatch(): MatchRecord {
  const found = DEMO_MATCHES.find((m) => m.id === LIVE_MATCH_ID);
  if (!found) {
    throw new Error(`Demo match "${LIVE_MATCH_ID}" not found in demoMatches.ts`);
  }
  return structuredClone(found);
}

function oversToLegalBalls(overs: string): number {
  const [oStr, bStr = '0'] = overs.split('.');
  return (Number.parseInt(oStr, 10) || 0) * 6 + (Number.parseInt(bStr, 10) || 0);
}

export function legalBallsToOvers(legalBalls: number): string {
  const whole = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${whole}.${rem}`;
}

function getBaselineState(): BaselineState {
  const base = getBaselineMatch();
  const indInnings = base.innings.find((i) => i.battingTeamId === 'ind')!;
  const indCard = base.scorecards?.find((s) => s.battingTeamId === 'ind');

  return {
    target: base.target ?? 288,
    maxOvers: 50,
    baseRuns: indInnings.runs,
    baseWickets: indInnings.wickets,
    baseLegalBalls: oversToLegalBalls(indInnings.overs),
    baseBatters: structuredClone(indCard?.batters ?? base.currentCrease?.batters ?? []),
    nextBattersQueue: [
      { id: 'jadeja', name: 'Ravindra Jadeja', role: 'All-rounder' },
      { id: 'kuldeep', name: 'Kuldeep Yadav', role: 'Bowler' },
      { id: 'bumrah', name: 'Jasprit Bumrah', role: 'Bowler' },
      { id: 'siraj', name: 'Mohammed Siraj', role: 'Bowler' },
      { id: 'arshdeep', name: 'Arshdeep Singh', role: 'Bowler' },
    ],
    baseBowlers: structuredClone(indCard?.bowlers ?? base.currentCrease?.bowlers ?? []),
    bowlerRotation: ['Pat Cummins', 'Mitchell Starc', 'Josh Hazlewood', 'Adam Zampa'],
    baseRecentOvers: structuredClone(base.currentCrease?.recentOvers ?? []),
    initialStrikerIdx: 2, // Virat Kohli
    initialNonStrikerIdx: 5, // Hardik Pandya
    initialBowlerIdx: 2, // Pat Cummins
  };
}

interface GeneratedBall {
  outcome: BallOutcome;
  runs: number;
  batRuns: number;
  extrasRuns: number;
  isLegal: boolean;
  isWicket: boolean;
  isBoundary: boolean;
  headline: string;
  description: string;
}

const DELIVERY_TABLE: { weight: number; gen: (bowler: string, batter: string) => GeneratedBall }[] = [
  {
    weight: 24,
    gen: (bw, bt) => ({
      outcome: '0',
      runs: 0,
      batRuns: 0,
      extrasRuns: 0,
      isLegal: true,
      isWicket: false,
      isBoundary: false,
      headline: 'Dot ball — tight line outside off',
      description: `${bw} hits a hard length and ${bt} defends firmly into the off side. Pressure builds slightly.`,
    }),
  },
  {
    weight: 34,
    gen: (bw, bt) => ({
      outcome: '1',
      runs: 1,
      batRuns: 1,
      extrasRuns: 0,
      isLegal: true,
      isWicket: false,
      isBoundary: false,
      headline: 'Rotated smoothly into the gap',
      description: `${bt} guides ${bw} behind square for a comfortable single to keep the chase moving.`,
    }),
  },
  {
    weight: 14,
    gen: (bw, bt) => ({
      outcome: '2',
      runs: 2,
      batRuns: 2,
      extrasRuns: 0,
      isLegal: true,
      isWicket: false,
      isBoundary: false,
      headline: 'Hard running earns a brace',
      description: `${bt} punches ${bw} into the deep pocket and charges back for the second run.`,
    }),
  },
  {
    weight: 11,
    gen: (bw, bt) => ({
      outcome: '4',
      runs: 4,
      batRuns: 4,
      extrasRuns: 0,
      isLegal: true,
      isWicket: false,
      isBoundary: true,
      headline: 'FOUR! Pierces the outfield',
      description: `Too full from ${bw}! ${bt} leans in and drives cleanly through the covers to the rope.`,
    }),
  },
  {
    weight: 5,
    gen: (bw, bt) => ({
      outcome: '6',
      runs: 6,
      batRuns: 6,
      extrasRuns: 0,
      isLegal: true,
      isWicket: false,
      isBoundary: true,
      headline: 'SIX! Clean strike into the stands',
      description: `${bt} picks up the length early off ${bw} and launches it high over long-on!`,
    }),
  },
  {
    weight: 3,
    gen: (bw, bt) => ({
      outcome: 'W',
      runs: 0,
      batRuns: 0,
      extrasRuns: 0,
      isLegal: true,
      isWicket: true,
      isBoundary: false,
      headline: `BOWLED! ${bw} hits the stumps`,
      description: `Seam movement beats ${bt}'s inside edge and rattles the stumps! Clean bowled.`,
    }),
  },
  {
    weight: 3,
    gen: (bw, bt) => ({
      outcome: 'W',
      runs: 0,
      batRuns: 0,
      extrasRuns: 0,
      isLegal: true,
      isWicket: true,
      isBoundary: false,
      headline: `WICKET! Caught off ${bw}`,
      description: `${bt} looks to accelerate off ${bw} and mistimes a catch into the deep!`,
    }),
  },
  {
    weight: 2,
    gen: (bw, bt) => ({
      outcome: 'W',
      runs: 0,
      batRuns: 0,
      extrasRuns: 0,
      isLegal: true,
      isWicket: true,
      isBoundary: false,
      headline: `WICKET! LBW appeal upheld off ${bw}`,
      description: `Full and straight from ${bw} pinning ${bt} in front of middle stump. Out LBW!`,
    }),
  },
  {
    weight: 1,
    gen: (bw, bt) => ({
      outcome: 'W',
      runs: 0,
      batRuns: 0,
      extrasRuns: 0,
      isLegal: true,
      isWicket: true,
      isBoundary: false,
      headline: `WICKET! Direct hit — ${bt} run out`,
      description: `Sharp throw from the ring off ${bw} finds ${bt} short of the crease. Run out!`,
    }),
  },
  {
    weight: 5,
    gen: (bw) => ({
      outcome: 'Wd',
      runs: 1,
      batRuns: 0,
      extrasRuns: 1,
      isLegal: false,
      isWicket: false,
      isBoundary: false,
      headline: 'Wide ball — straying down leg',
      description: `${bw} drifts past the tramline. Extra run added and the delivery must be rebowled.`,
    }),
  },
  {
    weight: 3,
    gen: (bw, bt) => ({
      outcome: 'Nb',
      runs: 2,
      batRuns: 1,
      extrasRuns: 1,
      isLegal: false,
      isWicket: false,
      isBoundary: false,
      headline: 'NO BALL! Overstepped front foot',
      description: `${bw} oversteps the popping crease! ${bt} grabs a single plus the extra run.`,
    }),
  },
];

function pickDelivery(bowler: string, batter: string): GeneratedBall {
  const totalWeight = DELIVERY_TABLE.reduce((sum, item) => sum + item.weight, 0);
  let r = Math.random() * totalWeight;
  for (const item of DELIVERY_TABLE) {
    r -= item.weight;
    if (r <= 0) return item.gen(bowler, batter);
  }
  return DELIVERY_TABLE[1].gen(bowler, batter);
}

/**
 * Pure deterministic scoreboard & crease recalculation from stored SQLite
 * simulated deliveries (`seq > 0`). Guarantees zero contradictory match state.
 */
export function computeLiveStateFromEvents(
  simEvents: {
    id: string;
    seq: number;
    overLabel: string;
    overNumber: number;
    ballNumber: number;
    bowler: string;
    batter: string;
    outcome: string;
    runs: number;
    batRuns: number;
    extrasRuns: number;
    isLegal: boolean;
    overCompleted: boolean;
    isWicket: boolean;
    headline?: string;
    description?: string;
  }[]
) {
  const state = getBaselineState();
  let runs = state.baseRuns;
  let wickets = state.baseWickets;
  let legalBalls = state.baseLegalBalls;
  let extrasTotal = 11;
  let extrasWides = 7;
  let extrasNoBalls = 1;

  const batters = state.baseBatters.map((b) => ({ ...b }));
  const bowlers = state.baseBowlers.map((bw) => ({ ...bw }));
  let strikerIdx = state.initialStrikerIdx;
  let nonStrikerIdx = state.initialNonStrikerIdx;
  let nextBatterCursor = 0;

  let partnershipRuns = 62;
  let partnershipBalls = 55;
  let activeBowlerName = bowlers[state.initialBowlerIdx]?.name ?? 'Pat Cummins';
  const oversMap = new Map<number, OverSummary>();

  for (const ov of state.baseRecentOvers) {
    oversMap.set(ov.overNumber, {
      ...ov,
      balls: [...ov.balls],
    });
  }

  for (const ev of simEvents) {
    runs += ev.runs;
    if (ev.isLegal) {
      legalBalls += 1;
      partnershipBalls += 1;
    } else {
      extrasTotal += ev.extrasRuns;
      if (ev.outcome === 'Wd') extrasWides += 1;
      if (ev.outcome === 'Nb') extrasNoBalls += 1;
    }

    partnershipRuns += ev.runs;

    const striker = batters[strikerIdx];
    if (striker) {
      striker.runs += ev.batRuns;
      if (ev.isLegal) striker.balls += 1;
      if (ev.outcome === '4') striker.fours += 1;
      if (ev.outcome === '6') striker.sixes += 1;
      striker.strikeRate =
        striker.balls > 0 ? Number(((striker.runs / striker.balls) * 100).toFixed(2)) : 0;
    }

    const bowlerRow = bowlers.find((bw) => bw.name === ev.bowler) ?? bowlers[0];
    if (bowlerRow) {
      const prevLegal = oversToLegalBalls(bowlerRow.overs);
      const nextLegal = ev.isLegal ? prevLegal + 1 : prevLegal;
      bowlerRow.overs = legalBallsToOvers(nextLegal);
      bowlerRow.runs += ev.runs;
      if (ev.isWicket) bowlerRow.wickets += 1;
      if (ev.isLegal && ev.runs === 0) bowlerRow.dots += 1;
      if (ev.outcome === 'Wd') bowlerRow.wides += 1;
      if (ev.outcome === 'Nb') bowlerRow.noBalls += 1;
      bowlerRow.economy =
        nextLegal > 0 ? Number(((bowlerRow.runs / nextLegal) * 6).toFixed(2)) : 0;
      activeBowlerName = bowlerRow.name;
    }

    // Track over summary
    const ovNum = ev.overNumber;
    let ovSummary = oversMap.get(ovNum);
    if (!ovSummary) {
      ovSummary = {
        overNumber: ovNum,
        bowler: ev.bowler,
        runsConceded: 0,
        wicketsTaken: 0,
        balls: [],
      };
      oversMap.set(ovNum, ovSummary);
    }
    ovSummary.runsConceded += ev.runs;
    if (ev.isWicket) ovSummary.wicketsTaken += 1;
    ovSummary.balls.push(ev.outcome as BallOutcome);

    // Wicket handling — match dismissal text to actual delivery type
    if (ev.isWicket && striker) {
      wickets += 1;
      striker.isOut = true;
      striker.isStriker = false;
      const lowerDesc = `${ev.headline} ${ev.description}`.toLowerCase();
      if (lowerDesc.includes('bowled')) {
        striker.dismissal = `b ${ev.bowler}`;
      } else if (lowerDesc.includes('lbw')) {
        striker.dismissal = `lbw b ${ev.bowler}`;
      } else if (lowerDesc.includes('run out')) {
        striker.dismissal = 'run out';
      } else {
        striker.dismissal = `c field b ${ev.bowler}`;
      }
      partnershipRuns = 0;
      partnershipBalls = 0;

      const incoming = state.nextBattersQueue[nextBatterCursor];
      if (incoming && wickets < 10) {
        nextBatterCursor += 1;
        batters.push({
          id: incoming.id,
          name: incoming.name,
          role: incoming.role,
          dismissal: 'not out',
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          strikeRate: 0,
          isStriker: true,
          isOut: false,
        });
        strikerIdx = batters.length - 1;
      }
    }

    // Strike rotation on odd bat runs
    if (!ev.isWicket && ev.batRuns % 2 === 1) {
      const tmp = strikerIdx;
      strikerIdx = nonStrikerIdx;
      nonStrikerIdx = tmp;
    }

    // End of over swap + next bowler selection
    if (ev.overCompleted) {
      const tmp = strikerIdx;
      strikerIdx = nonStrikerIdx;
      nonStrikerIdx = tmp;

      const nextOverIdx = Math.floor(legalBalls / 6);
      activeBowlerName =
        state.bowlerRotation[nextOverIdx % state.bowlerRotation.length];
    }
  }

  for (let i = 0; i < batters.length; i++) {
    batters[i].isStriker = i === strikerIdx && !batters[i].isOut;
    batters[i].isNonStriker = i === nonStrikerIdx && !batters[i].isOut;
  }
  for (const bw of bowlers) {
    bw.isCurrent = bw.name === activeBowlerName;
  }

  const maxLegalBalls = state.maxOvers * 6;
  const oversFormatted = legalBallsToOvers(legalBalls);
  const runsNeeded = Math.max(0, state.target - runs);
  const ballsRemaining = Math.max(0, maxLegalBalls - legalBalls);
  const currentRunRate =
    legalBalls > 0 ? Number(((runs / legalBalls) * 6).toFixed(2)) : 0;
  const requiredRunRate =
    ballsRemaining > 0 ? Number(((runsNeeded / ballsRemaining) * 6).toFixed(2)) : 0;

  let matchStatus: 'LIVE' | 'COMPLETED' = 'LIVE';
  let statusNote = `India need ${runsNeeded} runs in ${ballsRemaining} balls`;
  let winnerTeamId: string | null = null;
  let winnerTeamName: string | null = null;
  let loserTeamName: string | null = null;

  if (runs >= state.target) {
    matchStatus = 'COMPLETED';
    winnerTeamId = 'ind';
    winnerTeamName = 'India';
    loserTeamName = 'Australia';
    statusNote = `India won by ${10 - wickets} wickets (SIMULATED)`;
  } else if (wickets >= 10) {
    matchStatus = 'COMPLETED';
    winnerTeamId = 'aus';
    winnerTeamName = 'Australia';
    loserTeamName = 'India';
    statusNote = `Australia won by ${runsNeeded - 1} runs (SIMULATED)`;
  } else if (ballsRemaining === 0) {
    matchStatus = 'COMPLETED';
    if (runsNeeded === 1) {
      statusNote = 'Match tied! (SIMULATED)';
    } else {
      winnerTeamId = 'aus';
      winnerTeamName = 'Australia';
      loserTeamName = 'India';
      statusNote = `Australia won by ${runsNeeded - 1} runs (SIMULATED)`;
    }
  }

  // Dynamic bounded win probability based on chase equation
  const winProbA =
    matchStatus === 'COMPLETED'
      ? runs >= state.target
        ? 100
        : 0
      : Math.max(
          8,
          Math.min(
            94,
            Math.round(58 + (currentRunRate - requiredRunRate) * 9 + (6 - wickets) * 5)
          )
        );

  const recentOvers = Array.from(oversMap.values())
    .sort((a, b) => b.overNumber - a.overNumber)
    .slice(0, 5);

  const activeBatters = [batters[strikerIdx], batters[nonStrikerIdx]].filter(
    (b): b is BatterRow => Boolean(b)
  );
  const activeBowlers = bowlers
    .filter((bw) => bw.name === activeBowlerName)
    .concat(bowlers.filter((bw) => bw.name !== activeBowlerName))
    .slice(0, 2);

  return {
    runs,
    wickets,
    legalBalls,
    oversFormatted,
    runsNeeded,
    ballsRemaining,
    currentRunRate,
    requiredRunRate,
    matchStatus,
    statusNote,
    winnerTeamId,
    winnerTeamName,
    loserTeamName,
    winProbA,
    winProbB: 100 - winProbA,
    extrasTotal,
    extrasWides,
    extrasNoBalls,
    batters,
    bowlers,
    activeBatters,
    activeBowlers,
    activeBowlerName,
    striker: batters[strikerIdx],
    recentOvers,
    partnershipRuns,
    partnershipBalls,
    batterA: activeBatters[0],
    batterB: activeBatters[1],
  };
}

let engineTimer: NodeJS.Timeout | null = null;
let resetTimer: NodeJS.Timeout | null = null;
let isTicking = false;
let hooks: EngineBroadcastHooks = {};

export const liveMatchEngine = {
  setHooks(nextHooks: EngineBroadcastHooks) {
    hooks = nextHooks;
  },

  start() {
    if (engineTimer) return;
    console.log(
      `[live-engine] Starting simulated cricket engine for ${LIVE_MATCH_ID} (every ${DELIVERY_INTERVAL_MS / 1000}s)`
    );
    engineTimer = setInterval(() => {
      // Skip database queries & writes when zero Socket.IO viewers are watching
      // (protects Neon Free compute hours and Render Free CPU)
      if (hooks.hasViewers && !hooks.hasViewers()) return;
      void this.tickOnce();
    }, DELIVERY_INTERVAL_MS);
  },

  stop() {
    if (engineTimer) {
      clearInterval(engineTimer);
      engineTimer = null;
    }
    if (resetTimer) {
      clearTimeout(resetTimer);
      resetTimer = null;
    }
  },

  async resetDemoChase() {
    console.log(`[live-engine] Resetting simulated chase for ${LIVE_MATCH_ID}...`);
    const base = getBaselineMatch();
    const indInnings = base.innings.find((i) => i.battingTeamId === 'ind')!;

    await prisma.$transaction([
      prisma.ballEvent.deleteMany({
        where: { matchId: LIVE_MATCH_ID, seq: { gt: 0 } },
      }),
      prisma.innings.update({
        where: {
          matchId_inningsNumber: { matchId: LIVE_MATCH_ID, inningsNumber: 2 },
        },
        data: {
          runs: indInnings.runs,
          wickets: indInnings.wickets,
          overs: indInnings.overs,
          runRate: indInnings.runRate,
        },
      }),
      prisma.match.update({
        where: { id: LIVE_MATCH_ID },
        data: {
          status: 'LIVE',
          statusNote: base.statusNote,
          detailedSituation: base.detailedSituation ?? null,
          currentRunRate: base.currentRunRate ?? null,
          requiredRunRate: base.requiredRunRate ?? null,
          runsNeeded: base.runsNeeded ?? null,
          ballsRemaining: base.ballsRemaining ?? null,
          currentCreaseJson: base.currentCrease ? JSON.stringify(base.currentCrease) : null,
          scorecardsJson: base.scorecards ? JSON.stringify(base.scorecards) : null,
          statsJson: base.stats ? JSON.stringify(base.stats) : null,
        },
      }),
    ]);

    const refreshed = await matchService.findMatchById(LIVE_MATCH_ID);
    if (refreshed && hooks.onEngineReset) {
      hooks.onEngineReset({ matchId: LIVE_MATCH_ID, match: refreshed });
    }
  },

  async tickOnce(): Promise<{ seq: number; matchId: string } | null> {
    if (isTicking) return null;
    isTicking = true;

    try {
      const simEvents = await prisma.ballEvent.findMany({
        where: { matchId: LIVE_MATCH_ID, seq: { gt: 0 } },
        orderBy: { seq: 'asc' },
      });

      const current = computeLiveStateFromEvents(simEvents);
      if (current.matchStatus === 'COMPLETED') {
        // Freeze the completed match permanently: stop live deliveries, commentary, and score updates.
        console.log(
          `[live-engine] Match ${LIVE_MATCH_ID} completed (${current.statusNote}). Stopping live engine permanently.`
        );
        this.stop();
        return null;
      }

      const nextSeq = (simEvents[simEvents.length - 1]?.seq ?? 0) + 1;
      const bowlerName = current.activeBowlerName;
      const batterName = current.striker?.name ?? 'Virat Kohli';
      const generated = pickDelivery(bowlerName, batterName);

      // Delivery coordinates BEFORE committing
      const overNumber = Math.floor(current.legalBalls / 6) + 1; // 1-indexed (e.g., 42)
      const legalBallInOver = current.legalBalls % 6; // 0..5
      const nextLegalBallInOver = generated.isLegal
        ? legalBallInOver + 1
        : legalBallInOver;
      const overCompleted = generated.isLegal && nextLegalBallInOver === 6;
      const displayBallNum = generated.isLegal
        ? nextLegalBallInOver
        : Math.max(1, legalBallInOver);
      const overLabel = `${overNumber - 1}.${displayBallNum}`;

      const now = new Date();
      const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

      const createdBall = await prisma.ballEvent.create({
        data: {
          id: `sim-${LIVE_MATCH_ID}-${nextSeq}`,
          matchId: LIVE_MATCH_ID,
          seq: nextSeq,
          inningsNumber: 2,
          overLabel,
          overNumber,
          ballNumber: generated.isLegal ? nextLegalBallInOver : legalBallInOver + 1,
          bowler: bowlerName,
          batter: batterName,
          outcome: generated.outcome,
          runs: generated.runs,
          batRuns: generated.batRuns,
          extrasRuns: generated.extrasRuns,
          isLegal: generated.isLegal,
          overCompleted,
          isWicket: generated.isWicket,
          isBoundary: generated.isBoundary,
          isMilestone: false,
          headline: generated.headline,
          description: `[SIMULATED] ${generated.description}`,
          timestamp,
          winProbShift: generated.isWicket
            ? 'AUS +'
            : generated.isBoundary
              ? 'IND +'
              : null,
        },
      });

      // Recalculate entire match scoreboard directly from ALL stored deliveries
      const allSim = [...simEvents, createdBall];
      const next = computeLiveStateFromEvents(allSim);
      const base = getBaselineMatch();

      const updatedScorecards = (base.scorecards ?? []).map((sc) =>
        sc.battingTeamId === 'ind'
          ? {
              ...sc,
              totalRuns: next.runs,
              wickets: next.wickets,
              overs: next.oversFormatted,
              runRate: next.currentRunRate,
              extras: {
                ...sc.extras,
                total: next.extrasTotal,
                wides: next.extrasWides,
                noBalls: next.extrasNoBalls,
              },
              batters: next.batters,
              bowlers: next.bowlers,
            }
          : sc
      );

      const updatedStats = base.stats
        ? {
            ...base.stats,
            winProbability: { teamA: next.winProbA, teamB: next.winProbB },
            partnership: {
              runs: next.partnershipRuns,
              balls: next.partnershipBalls,
              batterA: next.batterA?.name ?? 'V. Kohli',
              batterARuns: next.batterA?.runs ?? 0,
              batterABalls: next.batterA?.balls ?? 0,
              batterB: next.batterB?.name ?? 'H. Pandya',
              batterBRuns: next.batterB?.runs ?? 0,
              batterBBalls: next.batterB?.balls ?? 0,
            },
          }
        : undefined;

      await prisma.$transaction([
        prisma.innings.update({
          where: {
            matchId_inningsNumber: { matchId: LIVE_MATCH_ID, inningsNumber: 2 },
          },
          data: {
            runs: next.runs,
            wickets: next.wickets,
            overs: next.oversFormatted,
            runRate: next.currentRunRate,
          },
        }),
        prisma.match.update({
          where: { id: LIVE_MATCH_ID },
          data: {
            status: next.matchStatus,
            statusNote: next.statusNote,
            detailedSituation: `SIMULATED LIVE · Seq #${nextSeq} · Over ${overNumber} (${next.oversFormatted} ov)`,
            currentRunRate: next.currentRunRate,
            requiredRunRate: next.requiredRunRate,
            runsNeeded: next.runsNeeded,
            ballsRemaining: next.ballsRemaining,
            currentCreaseJson: JSON.stringify({
              batters: next.activeBatters,
              bowlers: next.activeBowlers,
              recentOvers: next.recentOvers,
            }),
            scorecardsJson: JSON.stringify(updatedScorecards),
            statsJson: updatedStats ? JSON.stringify(updatedStats) : null,
          },
        }),
      ]);

      // Settle next-over predictions strictly from stored BallEvent rows when over finishes
      if (overCompleted) {
        const overBalls = await prisma.ballEvent.findMany({
          where: { matchId: LIVE_MATCH_ID, overNumber, seq: { gt: 0 } },
          select: { runs: true },
        });
        const actualOverRuns = overBalls.reduce((sum, b) => sum + b.runs, 0);
        const settled = await overPredictionService.settleOver(
          LIVE_MATCH_ID,
          overNumber,
          actualOverRuns
        );
        if (hooks.onOverSettled) {
          hooks.onOverSettled({ matchId: LIVE_MATCH_ID, ...settled });
        }
      }

      const hydratedMatch = await matchService.findMatchById(LIVE_MATCH_ID);
      if (hydratedMatch && hooks.onDelivery) {
        hooks.onDelivery({
          matchId: LIVE_MATCH_ID,
          seq: nextSeq,
          ball: {
            id: createdBall.id,
            seq: createdBall.seq,
            over: createdBall.overLabel,
            overNumber: createdBall.overNumber,
            ballNumber: createdBall.ballNumber,
            bowler: createdBall.bowler,
            batter: createdBall.batter,
            outcome: createdBall.outcome as BallOutcome,
            runs: createdBall.runs,
            isWicket: createdBall.isWicket,
            isBoundary: createdBall.isBoundary,
            isMilestone: createdBall.isMilestone || undefined,
            headline: createdBall.headline,
            description: createdBall.description,
            timestamp: createdBall.timestamp,
            winProbShift: createdBall.winProbShift ?? undefined,
          } as NonNullable<MatchRecord['commentary']>[number],
          match: hydratedMatch,
        });
      }

      if (next.matchStatus === 'COMPLETED') {
        // Freeze the final scoreboard immediately once the winning ball is committed
        this.stop();
        // Idempotently evaluate all pending structured predictions for this completed match
        await structuredPredictionService
          .evaluateCompletedMatch(LIVE_MATCH_ID)
          .catch((err) => {
            console.error('[live-engine] prediction evaluation error:', err);
          });
        if (hooks.onMatchCompleted) {
          hooks.onMatchCompleted({
            matchId: LIVE_MATCH_ID,
            status: 'COMPLETED',
            winnerTeamId: next.winnerTeamId,
            winnerTeamName: next.winnerTeamName,
            loserTeamName: next.loserTeamName,
            resultText: next.statusNote,
            playerOfTheMatch: hydratedMatch?.playerOfTheMatch ?? null,
            completedAt: new Date().toISOString(),
          });
        }
      }

      return { seq: nextSeq, matchId: LIVE_MATCH_ID };
    } catch (err) {
      console.error('[live-engine] tick error:', err);
      return null;
    } finally {
      isTicking = false;
    }
  },
};
