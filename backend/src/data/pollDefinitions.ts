export interface PollOptionDefinition {
  id: string;
  label: string;
  sublabel?: string;
  seedVotes: number;
  oddsMultiplier: string;
}

export interface PollDefinition {
  id: string;
  matchId: string;
  matchShortLabel: string;
  question: string;
  category: 'MATCH_RESULT' | 'NEXT_OVER' | 'PLAYER_MILESTONE' | 'TOTAL_SCORE';
  status: 'OPEN' | 'LOCKED' | 'SETTLED';
  closesIn: string;
  pointsReward: number;
  options: PollOptionDefinition[];
}

export const POLL_DEFINITIONS: PollDefinition[] = [
  {
    id: 'pred-ind-aus-result',
    matchId: 'ind-vs-aus-2026',
    matchShortLabel: 'IND vs AUS · 2nd ODI',
    question: 'Who wins the 2nd ODI at the MCG from this position?',
    category: 'MATCH_RESULT',
    status: 'OPEN',
    closesIn: 'Overs 45.0',
    pointsReward: 150,
    options: [
      { id: 'opt-ind', label: 'India', sublabel: 'Chasing 54 off 52 balls', seedVotes: 12, oddsMultiplier: '1.48x' },
      { id: 'opt-aus', label: 'Australia', sublabel: 'Defending with Cummins & Starc left', seedVotes: 7, oddsMultiplier: '2.65x' },
    ],
  },
  {
    id: 'pred-ind-aus-kohli',
    matchId: 'ind-vs-aus-2026',
    matchShortLabel: 'IND vs AUS · 2nd ODI',
    question: 'Will Virat Kohli reach his century (100*) before the chase ends?',
    category: 'PLAYER_MILESTONE',
    status: 'OPEN',
    closesIn: 'Next 6 balls',
    pointsReward: 200,
    options: [
      { id: 'opt-yes', label: 'Yes — 100 or more', sublabel: 'Needs 11 runs · Currently 89*', seedVotes: 14, oddsMultiplier: '1.35x' },
      { id: 'opt-no', label: 'No — stays under 100', sublabel: 'Dismissed or chase finished first', seedVotes: 5, oddsMultiplier: '3.10x' },
    ],
  },
  {
    id: 'pred-ind-aus-ov42',
    matchId: 'ind-vs-aus-2026',
    matchShortLabel: 'IND vs AUS · 2nd ODI',
    question: 'Total runs scored in Over 42 (Pat Cummins)?',
    category: 'NEXT_OVER',
    status: 'OPEN',
    closesIn: '4 balls left in over',
    pointsReward: 250,
    options: [
      { id: 'opt-under', label: 'Under 8 runs', sublabel: 'Currently 5 off 2 balls', seedVotes: 4, oddsMultiplier: '2.95x' },
      { id: 'opt-mid', label: '8 – 11 runs', sublabel: 'Single rotation pace', seedVotes: 9, oddsMultiplier: '1.90x' },
      { id: 'opt-high', label: '12+ runs', sublabel: 'At least one more boundary', seedVotes: 3, oddsMultiplier: '3.40x' },
    ],
  },
  {
    id: 'pred-eng-sa-result',
    matchId: 'eng-vs-sa-2026',
    matchShortLabel: 'ENG vs RSA · 3rd T20I',
    question: 'Can South Africa chase down 185 at Newlands?',
    category: 'MATCH_RESULT',
    status: 'OPEN',
    closesIn: 'Innings start',
    pointsReward: 150,
    options: [
      { id: 'opt-rsa', label: 'South Africa', sublabel: 'Home chase advantage', seedVotes: 8, oddsMultiplier: '2.05x' },
      { id: 'opt-eng', label: 'England', sublabel: 'Defending 184/6', seedVotes: 10, oddsMultiplier: '1.85x' },
    ],
  },
  {
    id: 'pred-nz-pak-result',
    matchId: 'nz-vs-pak-2026',
    matchShortLabel: 'NZ vs PAK · 1st Test',
    question: 'Result forecast for the 1st Test at Basin Reserve?',
    category: 'MATCH_RESULT',
    status: 'OPEN',
    closesIn: 'Day 4 Lunch',
    pointsReward: 180,
    options: [
      { id: 'opt-nz', label: 'New Zealand', sublabel: 'Leading by 76 with 4 wkts left', seedVotes: 11, oddsMultiplier: '1.65x' },
      { id: 'opt-pak', label: 'Pakistan', sublabel: 'Need quick wickets & strong 2nd inn', seedVotes: 3, oddsMultiplier: '4.10x' },
      { id: 'opt-draw', label: 'Draw', sublabel: 'Good batting strip on Day 4–5', seedVotes: 5, oddsMultiplier: '2.90x' },
    ],
  },
  {
    id: 'pred-mi-csk-result',
    matchId: 'mi-vs-csk-2026',
    matchShortLabel: 'MI vs CSK · T20',
    question: 'Opening pick: Match winner at Wankhede Stadium?',
    category: 'MATCH_RESULT',
    status: 'OPEN',
    closesIn: 'Tomorrow 19:00',
    pointsReward: 120,
    options: [
      { id: 'opt-mi', label: 'Mumbai Indians', sublabel: 'Home record at Wankhede', seedVotes: 9, oddsMultiplier: '1.78x' },
      { id: 'opt-csk', label: 'Chennai Super Kings', sublabel: 'Strong head-to-head edge', seedVotes: 7, oddsMultiplier: '2.10x' },
    ],
  },
];

export function findPollDefinition(pollId: string): PollDefinition | undefined {
  return POLL_DEFINITIONS.find((p) => p.id === pollId);
}

export function getPollsForMatch(matchId: string): PollDefinition[] {
  return POLL_DEFINITIONS.filter((p) => p.matchId === matchId);
}
