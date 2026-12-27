import type { MatchRecord } from '../types/cricket';

export interface AiQueryResult {
  answer: string;
  keyMetrics: { label: string; value: string }[];
  sourceNote: string;
}

/**
 * Deterministic client-side Match Intelligence analyzer.
 * Derives answers strictly from the current structured `MatchRecord` state
 * (demo dataset today; ready to be replaced by a streaming LLM endpoint later).
 */
export function answerMatchQuestion(match: MatchRecord, rawQuestion: string): AiQueryResult {
  const q = rawQuestion.toLowerCase();
  const activeInnings =
    match.innings[match.activeInningsIndex ?? match.innings.length - 1] ?? match.innings[0];
  const batters = match.currentCrease?.batters ?? [];
  const bowlers = match.currentCrease?.bowlers ?? [];
  const stats = match.stats;

  // 1. Win probability / who is ahead
  if (q.includes('win') || q.includes('ahead') || q.includes('favor') || q.includes('favour') || q.includes('chance') || q.includes('prob')) {
    if (stats?.winProbability) {
      const a = stats.winProbability.teamA;
      const b = stats.winProbability.teamB;
      const leader = a >= b ? match.teamA : match.teamB;
      const leadPct = Math.max(a, b);
      return {
        answer: `${leader.name} currently hold the edge at ${leadPct}% win probability. ${match.statusNote}.${
          match.currentRunRate && match.requiredRunRate
            ? ` The gap between required rate (${match.requiredRunRate.toFixed(2)}) and current rate (${match.currentRunRate.toFixed(2)}) is ${(match.requiredRunRate - match.currentRunRate).toFixed(2)} runs per over, with wickets in hand keeping the chase firmly controllable.`
            : ''
        }`,
        keyMetrics: [
          { label: `${match.teamA.shortName} Win %`, value: `${a}%` },
          { label: `${match.teamB.shortName} Win %`, value: `${b}%` },
          ...(match.requiredRunRate ? [{ label: 'Req. Rate', value: match.requiredRunRate.toFixed(2) }] : []),
        ],
        sourceNote: 'Computed from current match state (Demo Engine)',
      };
    }
  }

  // 2. Chase equation / required rate / target
  if (q.includes('rate') || q.includes('need') || q.includes('chase') || q.includes('target') || q.includes('equation')) {
    if (match.target && match.runsNeeded !== undefined && match.ballsRemaining !== undefined) {
      const oversLeft = `${Math.floor(match.ballsRemaining / 6)}.${match.ballsRemaining % 6}`;
      return {
        answer: `${match.teamA.name} need ${match.runsNeeded} runs from ${match.ballsRemaining} balls (${oversLeft} overs) to chase down ${match.target}. Keeping the scoring rate near ${match.requiredRunRate?.toFixed(2) ?? '6.00'} avoids late-over panic. In the last 5 overs, scoring has been ${stats?.lastFiveOvers ?? 'steady'}.`,
        keyMetrics: [
          { label: 'Target', value: String(match.target) },
          { label: 'Need', value: `${match.runsNeeded} off ${match.ballsRemaining}b` },
          { label: 'CRR / RRR', value: `${match.currentRunRate?.toFixed(2) ?? '—'} / ${match.requiredRunRate?.toFixed(2) ?? '—'}` },
        ],
        sourceNote: 'Derived from live scorecard state (Demo Engine)',
      };
    }
  }

  // 3. Partnership / batters / Kohli / Pandya
  if (
    q.includes('partner') ||
    q.includes('batter') ||
    q.includes('kohli') ||
    q.includes('pandya') ||
    q.includes('hardik') ||
    q.includes('crease') ||
    q.includes('score')
  ) {
    if (stats?.partnership && batters.length >= 2) {
      const [b1, b2] = batters;
      return {
        answer: `The unbeaten stand between ${stats.partnership.batterA} (${stats.partnership.batterARuns} off ${stats.partnership.batterABalls}b) and ${stats.partnership.batterB} (${stats.partnership.batterBRuns} off ${stats.partnership.batterBBalls}b) is worth ${stats.partnership.runs} runs in ${stats.partnership.balls} balls. ${b1.name} is batting on ${b1.runs}* (${b1.balls}, SR ${b1.strikeRate.toFixed(1)}) alongside ${b2.name} on ${b2.runs}* (${b2.balls}, SR ${b2.strikeRate.toFixed(1)}).`,
        keyMetrics: [
          { label: 'Partnership', value: `${stats.partnership.runs} (${stats.partnership.balls}b)` },
          { label: b1.name.split(' ').pop() ?? b1.name, value: `${b1.runs}* (${b1.balls})` },
          { label: b2.name.split(' ').pop() ?? b2.name, value: `${b2.runs}* (${b2.balls})` },
        ],
        sourceNote: 'Derived from active crease data (Demo Engine)',
      };
    }
  }

  // 4. Bowling / attack / wicket / tactical plan
  if (q.includes('bowl') || q.includes('wicket') || q.includes('cummins') || q.includes('starc') || q.includes('zampa') || q.includes('tactic') || q.includes('plan') || q.includes('over')) {
    const attackCard = bowlers[0];
    const scorecardBowlers = match.scorecards?.[0]?.bowlers ?? [];
    const mostEconomical = scorecardBowlers.length
      ? [...scorecardBowlers].sort((a, b) => a.economy - b.economy)[0]
      : undefined;
    return {
      answer: `${
        attackCard
          ? `Current bowler ${attackCard.name} has figures of ${attackCard.wickets}/${attackCard.runs} in ${attackCard.overs} overs (Econ ${attackCard.economy.toFixed(2)}). `
          : ''
      }${
        mostEconomical
          ? `${mostEconomical.name} has been the most economical option so far at ${mostEconomical.economy.toFixed(2)} per over (${mostEconomical.dots} dots). `
          : ''
      }${
        match.stats?.pitchReport
          ? `Pitch context: ${match.stats.pitchReport.paceVsSpin}. ${match.stats.pitchReport.dewFactor}.`
          : 'Bowling back-of-a-length into the pitch remains the highest-leverage tactic.'
      }`,
      keyMetrics: [
        ...(attackCard ? [{ label: 'Current Bowler', value: `${attackCard.wickets}/${attackCard.runs} (${attackCard.overs})` }] : []),
        ...(mostEconomical ? [{ label: 'Best Economy', value: `${mostEconomical.name.split(' ').pop()} ${mostEconomical.economy.toFixed(2)}` }] : []),
        ...(stats?.lastFiveOvers ? [{ label: 'Last 5 Ov', value: stats.lastFiveOvers }] : []),
      ],
      sourceNote: 'Derived from bowling figures & pitch report (Demo Engine)',
    };
  }

  // 5. Pitch / venue / phase comparison
  if (q.includes('pitch') || q.includes('venue') || q.includes('phase') || q.includes('powerplay') || q.includes('death') || q.includes('dew')) {
    const p = stats?.pitchReport;
    const death = stats?.phases[stats.phases.length - 1];
    return {
      answer: `${match.venue}, ${match.city}: ${p ? `${p.surface} Par score sits around ${p.parScore}. Dew: ${p.dewFactor}.` : 'Balanced contest between bat and ball.'}${
        death && death.teamBRR > 0
          ? ` In the ${death.phase} (${death.oversRange}), ${match.teamB.shortName} scored ${death.teamBRuns}/${death.teamBWickets} at ${death.teamBRR.toFixed(2)} RPO.`
          : ''
      }`,
      keyMetrics: [
        { label: 'Par Score', value: p?.parScore ?? '—' },
        { label: 'Pace / Spin', value: p?.paceVsSpin ?? '—' },
        { label: 'Venue', value: match.city },
      ],
      sourceNote: 'Derived from venue report & phase logs (Demo Engine)',
    };
  }

  // Default comprehensive tactical snapshot
  return {
    answer: `Snapshot for ${match.teamA.name} vs ${match.teamB.name} (${match.matchNumber}): ${match.statusNote}.${
      activeInnings ? ` Current innings sits at ${activeInnings.runs}/${activeInnings.wickets} after ${activeInnings.overs} overs (RR ${activeInnings.runRate.toFixed(2)}).` : ''
    }${
      stats?.winProbability ? ` Model projects ${match.teamA.shortName} ${stats.winProbability.teamA}% vs ${match.teamB.shortName} ${stats.winProbability.teamB}%.` : ''
    } Ask about the chase equation, win probability, partnership, bowling tactics, or pitch conditions for deeper breakdowns.`,
    keyMetrics: [
      ...(activeInnings ? [{ label: 'Score', value: `${activeInnings.runs}/${activeInnings.wickets} (${activeInnings.overs})` }] : []),
      ...(stats?.lastFiveOvers ? [{ label: 'Last 5 Ov', value: stats.lastFiveOvers }] : []),
      ...(stats?.winProbability ? [{ label: 'Win Edge', value: `${match.teamA.shortName} ${stats.winProbability.teamA}%` }] : []),
    ],
    sourceNote: 'Grounded in structured match data (Demo Engine)',
  };
}

export const SUGGESTED_AI_PROMPTS = [
  'Who is favored to win right now?',
  'Break down the chase equation',
  'How are Kohli and Pandya pacing this stand?',
  'What is the key bowling tactic for Australia?',
  'How is the MCG pitch playing under lights?',
];
