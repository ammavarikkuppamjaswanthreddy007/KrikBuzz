export type MatchFormat = 'TEST' | 'ODI' | 'T20I' | 'T20';

export type MatchStatus = 'LIVE' | 'UPCOMING' | 'COMPLETED';

export type BallOutcome = '0' | '1' | '2' | '3' | '4' | '6' | 'W' | 'Wd' | 'Nb' | 'Lb';

export interface SquadMember {
  name: string;
  role?: string;
}

export interface TeamInfo {
  id: string;
  name: string;
  shortName: string;
  code: string;
  accentHex: string;
  logoUrl?: string;
  ranking?: number;
  captain?: string;
  squad?: SquadMember[];
  playingXi?: SquadMember[];
}

export interface InningsSummary {
  battingTeamId: string;
  label: string;
  runs: number;
  wickets: number;
  overs: string;
  runRate: number;
  declared?: boolean;
  allOut?: boolean;
}

export interface BatterRow {
  id: string;
  name: string;
  role?: string;
  dismissal: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isStriker?: boolean;
  isNonStriker?: boolean;
  isOut: boolean;
}

export interface BowlerRow {
  id: string;
  name: string;
  overs: string;
  maidens: number;
  runs: number;
  wickets: number;
  economy: number;
  dots: number;
  wides: number;
  noBalls: number;
  isCurrent?: boolean;
}

export interface FallOfWicket {
  wicketNumber: number;
  score: string;
  batter: string;
  over: string;
}

export interface InningsScorecard {
  inningsNumber: number;
  battingTeamId: string;
  battingTeamName: string;
  totalRuns: number;
  wickets: number;
  overs: string;
  runRate: number;
  extras: {
    total: number;
    byes: number;
    legByes: number;
    wides: number;
    noBalls: number;
  };
  batters: BatterRow[];
  didNotBat: string[];
  fallOfWickets: FallOfWicket[];
  bowlers: BowlerRow[];
}

export interface OverSummary {
  overNumber: number;
  bowler: string;
  runsConceded: number;
  wicketsTaken: number;
  balls: BallOutcome[];
}

export interface CommentaryItem {
  id: string;
  seq?: number;
  over: string;
  overNumber: number;
  ballNumber: number;
  bowler: string;
  batter: string;
  outcome: BallOutcome;
  runs: number;
  isLegal?: boolean;
  overCompleted?: boolean;
  isWicket: boolean;
  isBoundary: boolean;
  isMilestone?: boolean;
  headline: string;
  description: string;
  timestamp: string;
  winProbShift?: string;
}

export type RunBucket = '0-5' | '6-10' | '11+';

export interface OverPredictionState {
  matchId: string;
  currentOverNumber: number;
  currentOverLegalBalls: number;
  openOverNumber: number;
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

export interface RunComparisonPoint {
  over: number;
  teamARuns?: number;
  teamBRuns?: number;
  teamAWicket?: boolean;
  teamBWicket?: boolean;
}

export interface PhaseStats {
  phase: string;
  oversRange: string;
  teamARuns: number;
  teamAWickets: number;
  teamARR: number;
  teamBRuns: number;
  teamBWickets: number;
  teamBRR: number;
}

export interface MatchStatsData {
  winProbability: {
    teamA: number;
    teamB: number;
    draw?: number;
  };
  partnership: {
    runs: number;
    balls: number;
    batterA: string;
    batterARuns: number;
    batterABalls: number;
    batterB: string;
    batterBRuns: number;
    batterBBalls: number;
  };
  projectedScore?: number;
  lastFiveOvers: string;
  scoringBreakdown: {
    teamA: { dots: number; singlesDoubles: number; fours: number; sixes: number };
    teamB: { dots: number; singlesDoubles: number; fours: number; sixes: number };
  };
  phases: PhaseStats[];
  runCurve: RunComparisonPoint[];
  headToHead: {
    total: number;
    teamAWins: number;
    teamBWins: number;
    tiesNoResult: number;
    lastFive: string[];
  };
  pitchReport: {
    surface: string;
    parScore: string;
    dewFactor: string;
    paceVsSpin: string;
  };
}

export interface MatchRecord {
  id: string;
  slug: string;
  series: string;
  matchNumber: string;
  format: MatchFormat;
  status: MatchStatus;
  featured?: boolean;
  venue: string;
  city: string;
  dateLabel: string;
  startTimeLocal: string;
  toss?: string;
  umpires?: string[];
  referee?: string;
  statusNote: string;
  detailedSituation?: string;
  target?: number;
  currentRunRate?: number;
  requiredRunRate?: number;
  runsNeeded?: number;
  ballsRemaining?: number;
  teamA: TeamInfo;
  teamB: TeamInfo;
  innings: InningsSummary[];
  activeInningsIndex?: number;
  playerOfTheMatch?: string;
  resultMargin?: string;
  currentCrease?: {
    batters: BatterRow[];
    bowlers: BowlerRow[];
    recentOvers: OverSummary[];
  };
  scorecards?: InningsScorecard[];
  commentary?: CommentaryItem[];
  stats?: MatchStatsData;
  dataSource?: 'DEMO' | 'SPORTSCORE_LIVE';
  competitionCategory?: 'INTERNATIONAL' | 'IPL';
  attribution?: string;
  lastUpdated?: string;
}

export interface PredictionOption {
  id: string;
  label: string;
  sublabel?: string;
  votes: number;
  oddsMultiplier: string;
}

export interface PredictionPoll {
  id: string;
  matchId: string;
  matchShortLabel: string;
  question: string;
  category: 'MATCH_RESULT' | 'NEXT_OVER' | 'PLAYER_MILESTONE' | 'TOTAL_SCORE';
  status: 'OPEN' | 'LOCKED' | 'SETTLED';
  closesIn: string;
  totalParticipants: number;
  pointsReward: number;
  userSelectedOptionId?: string | null;
  options: PredictionOption[];
}

export interface LeaderboardEntry {
  rank: number;
  prevRank: number;
  handle: string;
  displayName: string;
  favoriteTeamCode: string;
  points: number;
  accuracy: number;
  streak: number;
  predictionsWon: number;
  predictionsTotal: number;
  badge?: string;
  timeframe: 'MATCH' | 'WEEKLY' | 'SEASON';
}

export interface ChatMessage {
  id: string;
  matchId: string;
  author: string;
  teamCode: string;
  timestamp: string;
  text: string;
  isAnalyst?: boolean;
  isPinned?: boolean;
  reactions: number;
}
