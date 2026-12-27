import type { MatchFormat } from '../types/cricket.js';

export type StructuredPredictionCategory =
  | 'MATCH_WINNER'
  | 'TOP_BATTER'
  | 'TOP_BOWLER'
  | 'FIRST_INNINGS_SCORE';

/**
 * Transparent, configurable backend scoring rules.
 * Adjust point values here — both evaluation and UI read from this config.
 */
export const PREDICTION_POINTS: Record<StructuredPredictionCategory, number> = {
  MATCH_WINNER: 10,
  TOP_BATTER: 15,
  TOP_BOWLER: 15,
  FIRST_INNINGS_SCORE: 10,
};

export interface ScoreRangeOption {
  id: string;
  label: string;
  description: string;
  min: number;
  max: number | null; // null means no upper bound (inclusive)
}

export function getScoreRangesForFormat(format: MatchFormat): ScoreRangeOption[] {
  if (format === 'T20' || format === 'T20I') {
    return [
      { id: 'below-120', label: 'Below 120 runs', description: 'Low-scoring innings — bowlers dominate', min: 0, max: 119 },
      { id: '120-149', label: '120–149 runs', description: 'Below-par total requiring tight bowling', min: 120, max: 149 },
      { id: '150-179', label: '150–179 runs', description: 'Competitive par T20 total', min: 150, max: 179 },
      { id: '180-209', label: '180–209 runs', description: 'Strong batting display', min: 180, max: 209 },
      { id: '210-plus', label: '210 or more runs', description: 'Explosive high-scoring innings', min: 210, max: null },
    ];
  }

  if (format === 'TEST') {
    return [
      { id: 'below-220', label: 'Below 220 runs', description: 'Bowler-friendly surface or collapse', min: 0, max: 219 },
      { id: '220-299', label: '220–299 runs', description: 'Modest Test first-innings total', min: 220, max: 299 },
      { id: '300-379', label: '300–379 runs', description: 'Solid first-innings platform', min: 300, max: 379 },
      { id: '380-449', label: '380–449 runs', description: 'Commanding Test total', min: 380, max: 449 },
      { id: '450-plus', label: '450 or more runs', description: 'Dominant batting innings', min: 450, max: null },
    ];
  }

  // ODI
  return [
    { id: 'below-220', label: 'Below 220 runs', description: 'Low ODI total — difficult conditions', min: 0, max: 219 },
    { id: '220-259', label: '220–259 runs', description: 'Modest defendable total', min: 220, max: 259 },
    { id: '260-299', label: '260–299 runs', description: 'Par 50-over ODI total', min: 260, max: 299 },
    { id: '300-339', label: '300–339 runs', description: 'Strong batting total', min: 300, max: 339 },
    { id: '340-plus', label: '340 or more runs', description: 'Massive high-scoring total', min: 340, max: null },
  ];
}

export function matchRunsToRangeId(runs: number, format: MatchFormat): string | null {
  const ranges = getScoreRangesForFormat(format);
  const found = ranges.find((r) => runs >= r.min && (r.max === null || runs <= r.max));
  return found?.id ?? null;
}

export function buildStructuredPollId(
  matchId: string,
  category: StructuredPredictionCategory
): string {
  return `${matchId}:${category}`;
}
