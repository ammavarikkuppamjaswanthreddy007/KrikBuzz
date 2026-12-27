import type { InningsSummary, MatchRecord } from '../types/cricket';

export interface MatchWinProbability {
  teamAPct: number;
  teamBPct: number;
  drawPct: number;
  basis: string;
  source: 'model' | 'live-estimate' | 'result' | 'ranking';
  isEstimated: boolean;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function parseOversToBalls(oversStr: string | undefined): number {
  if (!oversStr) return 0;
  const parts = oversStr.trim().split('.');
  const completedOvers = Number.parseInt(parts[0] ?? '0', 10);
  const remBalls = parts.length > 1 ? Number.parseInt(parts[1] ?? '0', 10) : 0;
  if (!Number.isFinite(completedOvers) || !Number.isFinite(remBalls)) return 0;
  return Math.max(0, completedOvers * 6 + Math.min(remBalls, 5));
}

function normalizeTwo(aRaw: number, bRaw: number): { a: number; b: number } {
  const total = aRaw + bRaw;
  if (total <= 0) return { a: 50, b: 50 };
  const a = clamp(Math.round((aRaw / total) * 100), 0, 100);
  return { a, b: 100 - a };
}

function hasAnyPlay(inn: InningsSummary): boolean {
  return inn.runs > 0 || inn.wickets > 0 || parseOversToBalls(inn.overs) > 0;
}

/**
 * Single shared win-probability resolver used consistently across the Homepage,
 * Match Centre, and Predictions pages.
 *
 * Priority:
 * 1. Stored/live backend model `match.stats.winProbability` (demo liveMatchEngine).
 * 2. Completed match official result (100/0 or explicit draw/tie).
 * 3. Deterministic live-state estimate from real recorded innings data (Test/ODI/T20/IPL).
 * 4. Stored team ranking seed estimate (same formula as PredictionsPage / UpcomingMatchPreview).
 * 5. Returns `null` when valid data is unavailable — never fabricates random percentages.
 */
export function getMatchWinProbability(match: MatchRecord): MatchWinProbability | null {
  // 1. Existing backend/stored model win probability (exact existing source)
  if (match.stats?.winProbability) {
    const wp = match.stats.winProbability;
    const drawRaw = typeof wp.draw === 'number' && wp.draw > 0 ? Math.round(wp.draw) : 0;
    if (drawRaw > 0) {
      const d = clamp(drawRaw, 0, 96);
      const { a } = normalizeTwo(wp.teamA, wp.teamB);
      const rem = 100 - d;
      const teamAPct = Math.round((a / 100) * rem);
      const teamBPct = Math.max(0, rem - teamAPct);
      return {
        teamAPct,
        teamBPct,
        drawPct: d,
        basis: 'current score, wickets in hand & run rate',
        source: 'model',
        isEstimated: true,
      };
    }
    const { a, b } = normalizeTwo(wp.teamA, wp.teamB);
    return {
      teamAPct: a,
      teamBPct: b,
      drawPct: 0,
      basis: 'current score, wickets in hand & run rate',
      source: 'model',
      isEstimated: true,
    };
  }

  // 2. Completed match official outcome (strictly derived from statusNote)
  if (match.status === 'COMPLETED') {
    const note = (match.statusNote ?? '').toLowerCase();
    if (note.includes('draw')) {
      return {
        teamAPct: 0,
        teamBPct: 0,
        drawPct: 100,
        basis: 'match ended in a draw',
        source: 'result',
        isEstimated: false,
      };
    }
    if (note.includes('tie')) {
      return {
        teamAPct: 50,
        teamBPct: 50,
        drawPct: 0,
        basis: 'match ended in a tie',
        source: 'result',
        isEstimated: false,
      };
    }
    if (note.includes('won by') || note.includes('won the')) {
      const aName = match.teamA.name.toLowerCase();
      const bName = match.teamB.name.toLowerCase();
      const wonPrefix = note.split(/\s+won\b/)[0]?.trim() ?? '';
      if (wonPrefix && (wonPrefix === aName || aName.includes(wonPrefix) || wonPrefix.includes(aName)) && !wonPrefix.includes(bName)) {
        return {
          teamAPct: 100,
          teamBPct: 0,
          drawPct: 0,
          basis: 'confirmed final match result',
          source: 'result',
          isEstimated: false,
        };
      }
      if (wonPrefix && (wonPrefix === bName || bName.includes(wonPrefix) || wonPrefix.includes(bName)) && !wonPrefix.includes(aName)) {
        return {
          teamAPct: 0,
          teamBPct: 100,
          drawPct: 0,
          basis: 'confirmed final match result',
          source: 'result',
          isEstimated: false,
        };
      }
    }
    return null;
  }

  // 3. Deterministic live estimate strictly from real recorded innings (Test / ODI / T20 / IPL)
  const playedInnings = match.innings.filter(hasAnyPlay);
  if (match.status === 'LIVE' && playedInnings.length > 0) {
    if (match.format === 'TEST') {
      const activeIdx = match.activeInningsIndex ?? match.innings.length - 1;
      let projA = 0;
      let projB = 0;
      let totalBalls = 0;

      match.innings.forEach((inn, idx) => {
        const balls = parseOversToBalls(inn.overs);
        totalBalls += balls;
        const isCurrent = idx === activeIdx && inn.wickets < 10;
        const wktsRemaining = Math.max(0, 10 - inn.wickets);
        // Conservative remaining-wicket run allowance only for the active unfinished innings
        const projection = inn.runs + (isCurrent ? wktsRemaining * 26 : 0);
        if (inn.battingTeamId === match.teamA.id) {
          projA += projection;
        } else if (inn.battingTeamId === match.teamB.id) {
          projB += projection;
        }
      });

      if (totalBalls > 0) {
        const rawEdge = projA - projB;
        const drawPct = clamp(Math.round(30 - playedInnings.length * 4), 10, 28);
        const shareA = 1 / (1 + Math.exp(-rawEdge / 110));
        const rem = 100 - drawPct;
        const teamAPct = clamp(Math.round(shareA * rem), 2, rem - 2);
        const teamBPct = rem - teamAPct;
        return {
          teamAPct,
          teamBPct,
          drawPct,
          basis: 'live Test innings score & wickets remaining',
          source: 'live-estimate',
          isEstimated: true,
        };
      }
    } else {
      // Limited-overs: ODI (50 ov), T20 / T20I / IPL (20 ov)
      const isOdi = match.format === 'ODI';
      const maxOvers = isOdi ? 50 : 20;
      const parRate = isOdi ? 5.6 : 8.2;

      if (playedInnings.length >= 2) {
        const inn1 = playedInnings[0];
        const inn2 = playedInnings[1];
        const balls2 = parseOversToBalls(inn2.overs);
        const target = inn1.runs + 1;
        const runsNeeded = Math.max(0, target - inn2.runs);
        const ballsLeft = Math.max(1, maxOvers * 6 - balls2);
        const wktsLeft = Math.max(0, 10 - inn2.wickets);

        let chasePct: number;
        if (runsNeeded === 0) {
          chasePct = 99;
        } else if (wktsLeft === 0) {
          chasePct = 1;
        } else {
          const rrr = (runsNeeded / ballsLeft) * 6;
          const crr = balls2 > 0 ? (inn2.runs / balls2) * 6 : parRate;
          chasePct = clamp(
            Math.round(
              50 +
                (crr - rrr) * 8 +
                (wktsLeft - 5) * 5.2 -
                (runsNeeded > ballsLeft * 2.2 ? 12 : 0)
            ),
            4,
            96
          );
        }

        const teamAIsChasing = inn2.battingTeamId === match.teamA.id;
        return {
          teamAPct: teamAIsChasing ? chasePct : 100 - chasePct,
          teamBPct: teamAIsChasing ? 100 - chasePct : chasePct,
          drawPct: 0,
          basis: 'live chase equation (runs, wickets & RRR)',
          source: 'live-estimate',
          isEstimated: true,
        };
      }

      const inn1 = playedInnings[0];
      const balls1 = parseOversToBalls(inn1.overs);
      if (balls1 >= 6) {
        const oversPlayed = balls1 / 6;
        const crr = inn1.runs / oversPlayed;
        const rateDelta = crr - parRate;
        const expectedWktsLost = (oversPlayed / maxOvers) * 7.5;
        const wicketEdge = (expectedWktsLost - inn1.wickets) * 3.8;
        const batPct = clamp(Math.round(50 + rateDelta * 6.5 + wicketEdge), 15, 85);

        const teamAIsBatting = inn1.battingTeamId === match.teamA.id;
        return {
          teamAPct: teamAIsBatting ? batPct : 100 - batPct,
          teamBPct: teamAIsBatting ? 100 - batPct : batPct,
          drawPct: 0,
          basis: 'live 1st innings run rate & wickets lost',
          source: 'live-estimate',
          isEstimated: true,
        };
      }
    }
  }

  // 4. Stored team seed ranking fallback (exact existing UpcomingMatchPreview / PredictionsPage formula)
  if (
    typeof match.teamA.ranking === 'number' &&
    typeof match.teamB.ranking === 'number'
  ) {
    const rawA = 50 + (match.teamB.ranking - match.teamA.ranking) * 4;
    const teamAPct = clamp(Math.round(rawA), 25, 75);
    return {
      teamAPct,
      teamBPct: 100 - teamAPct,
      drawPct: 0,
      basis: `stored team rankings (#${match.teamA.ranking} vs #${match.teamB.ranking})`,
      source: 'ranking',
      isEstimated: true,
    };
  }

  return null;
}
