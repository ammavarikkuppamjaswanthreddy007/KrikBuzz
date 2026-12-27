import type { MatchRecord } from '../types/cricket';

export interface MatchCompletedEventPayload {
  matchId: string;
  status: 'COMPLETED';
  winnerTeamId: string | null;
  winnerTeamName: string | null;
  loserTeamName: string | null;
  resultText: string;
  playerOfTheMatch?: string | null;
  completedAt?: string;
}

export interface MatchCelebrationData {
  matchId: string;
  winnerTeamId: string;
  winnerTeamName: string;
  loserTeamName: string | null;
  resultText: string;
  playerOfTheMatch: string | null;
  accentHex: string;
}

const NON_WIN_STATUS_RE =
  /\b(abandon(?:ed)?|no\s*result|cancel(?:led|ed)?|washed\s*out|drawn|draw|match\s*tied|tied)\b/i;

export function isNonWinningResult(resultText: string): boolean {
  return !resultText.trim() || NON_WIN_STATUS_RE.test(resultText);
}

/**
 * Resolves a confirmed winner ONLY if:
 * 1. The event (if supplied) belongs strictly to `match.id`.
 * 2. The match status is `COMPLETED`.
 * 3. The result is NOT abandoned, no result, cancelled, drawn, or tied.
 * 4. The winning team ID/name strictly belongs to `match.teamA` or `match.teamB`.
 */
export function resolveConfirmedWinner(
  match: MatchRecord,
  event?: MatchCompletedEventPayload
): MatchCelebrationData | null {
  if (event && event.matchId !== match.id) return null;

  const effectiveStatus = event?.status ?? match.status;
  if (effectiveStatus !== 'COMPLETED') return null;

  const resultText = (event?.resultText ?? match.statusNote ?? '').trim();
  if (isNonWinningResult(resultText)) return null;

  const teams = [match.teamA, match.teamB];

  // Prefer backend-confirmed winnerTeamId when present
  if (event && event.winnerTeamId !== undefined) {
    if (!event.winnerTeamId) return null;
    const winnerTeam = teams.find(
      (t) => t.id.toLowerCase() === event.winnerTeamId!.toLowerCase()
    );
    if (!winnerTeam) return null;
    const loserTeam = teams.find((t) => t.id !== winnerTeam.id) ?? null;

    return {
      matchId: match.id,
      winnerTeamId: winnerTeam.id,
      winnerTeamName: winnerTeam.name,
      loserTeamName: loserTeam?.name ?? null,
      resultText,
      playerOfTheMatch: event.playerOfTheMatch ?? match.playerOfTheMatch ?? null,
      accentHex: winnerTeam.accentHex || '#0f8a4f',
    };
  }

  // Fallback for live-observed status transition: winner MUST strictly match teamA or teamB
  const wonMatch = resultText.match(/^(.+?)\s+(?:won|defeated)\b/i);
  if (!wonMatch) return null;
  const candidate = wonMatch[1].trim().toLowerCase();

  const winnerTeam = teams.find(
    (t) =>
      t.name.toLowerCase() === candidate ||
      t.shortName.toLowerCase() === candidate ||
      t.code.toLowerCase() === candidate
  );
  if (!winnerTeam) return null;

  const loserTeam = teams.find((t) => t.id !== winnerTeam.id) ?? null;

  return {
    matchId: match.id,
    winnerTeamId: winnerTeam.id,
    winnerTeamName: winnerTeam.name,
    loserTeamName: loserTeam?.name ?? null,
    resultText,
    playerOfTheMatch: match.playerOfTheMatch ?? null,
    accentHex: winnerTeam.accentHex || '#0f8a4f',
  };
}

export function getCelebrationStorageKey(matchId: string): string {
  return `kbz_celebrated_${matchId}`;
}

export function hasCelebratedMatch(
  matchId: string,
  sessionSet: Set<string>,
  storage?: Pick<Storage, 'getItem'> | null
): boolean {
  if (sessionSet.has(matchId)) return true;
  if (!storage) return false;
  try {
    return storage.getItem(getCelebrationStorageKey(matchId)) === '1';
  } catch {
    return false;
  }
}

export function markCelebratedMatch(
  matchId: string,
  sessionSet: Set<string>,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  sessionSet.add(matchId);
  if (!storage) return;
  try {
    storage.setItem(getCelebrationStorageKey(matchId), '1');
  } catch {
    // ignore storage quota errors
  }
}

export interface EvaluateCelebrationInput {
  viewedMatchId: string | undefined;
  match: MatchRecord | undefined;
  event?: MatchCompletedEventPayload;
  wasLiveTransition: boolean;
  sessionSet: Set<string>;
  storage?: Pick<Storage, 'getItem'> | null;
}

/**
 * Enforces all 5 strict trigger conditions before returning celebration data:
 * 1. User is viewing the relevant Match Centre (`viewedMatchId === match.id`).
 * 2. Exact match has status COMPLETED.
 * 3. Backend confirmed final result (explicit `match:completed` event OR live `LIVE -> COMPLETED` transition).
 * 4. Winning team strictly belongs to that match.
 * 5. Celebration has not already been shown for that match during this session / stored history.
 */
export function evaluateMatchCelebration({
  viewedMatchId,
  match,
  event,
  wasLiveTransition,
  sessionSet,
  storage,
}: EvaluateCelebrationInput): MatchCelebrationData | null {
  if (!viewedMatchId || !match) return null;

  // Must match the currently viewed route/state match ID (supports id or slug)
  const viewingThisMatch =
    viewedMatchId === match.id || viewedMatchId === match.slug;
  if (!viewingThisMatch) return null;

  if (event && event.matchId !== match.id) return null;
  if (!event && !wasLiveTransition) return null;
  if (hasCelebratedMatch(match.id, sessionSet, storage)) return null;

  return resolveConfirmedWinner(match, event);
}
