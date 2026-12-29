import { AppError } from '../middleware/errorHandler.js';
import type {
  BatterRow,
  BowlerRow,
  InningsScorecard,
  InningsSummary,
  MatchFormat,
  MatchRecord,
  MatchStatus,
} from '../types/cricket.js';

const BASE_URL = 'https://sportscore.com';
const USER_AGENT = 'KrikbuzzLive/1.0 (https://sportscore.com attribution compliant)';
const REQUEST_TIMEOUT_MS = 10_000;

// Aligned strictly with SportScore's published Cache-Control headers (max-age=30 detail, max-age=60 list)
const DAILY_GUARD_LIMIT = 9_000;
const MATCHES_TTL_MS = 60_000;        // 60s cache (matches Cache-Control: max-age=60)
const LIVE_DETAIL_TTL_MS = 30_000;    // 30s cache (matches Cache-Control: max-age=30)
const STATIC_DETAIL_TTL_MS = 300_000; // 5m cache for finished/upcoming detail & fixtures

export const SPORTSCORE_ATTRIBUTION = 'Powered by SportScore';
export const SPORTSCORE_URL = 'https://sportscore.com/';

/**
 * Recognised ICC international national teams -> canonical short codes.
 * Matches both men's and women's sides cleanly (e.g., "South Africa Women" -> "RSA").
 */
const NATIONAL_TEAM_CODES: Record<string, string> = {
  india: 'IND',
  australia: 'AUS',
  england: 'ENG',
  'south africa': 'RSA',
  'new zealand': 'NZ',
  pakistan: 'PAK',
  'sri lanka': 'SL',
  bangladesh: 'BAN',
  'west indies': 'WI',
  afghanistan: 'AFG',
  zimbabwe: 'ZIM',
  ireland: 'IRE',
  scotland: 'SCO',
  netherlands: 'NED',
  namibia: 'NAM',
  nepal: 'NEP',
  oman: 'OMA',
  'united arab emirates': 'UAE',
  uae: 'UAE',
  'united states': 'USA',
  usa: 'USA',
  canada: 'CAN',
  'papua new guinea': 'PNG',
  'hong kong': 'HK',
  uganda: 'UGA',
  kenya: 'KEN',
};

/**
 * All 10 recognised IPL franchises (including legacy Bangalore spelling).
 */
const IPL_TEAM_CODES: Record<string, string> = {
  'mumbai indians': 'MI',
  'chennai super kings': 'CSK',
  'royal challengers bengaluru': 'RCB',
  'royal challengers bangalore': 'RCB',
  'kolkata knight riders': 'KKR',
  'delhi capitals': 'DC',
  'sunrisers hyderabad': 'SRH',
  'rajasthan royals': 'RR',
  'punjab kings': 'PBKS',
  'gujarat titans': 'GT',
  'lucknow super giants': 'LSG',
};

// Strictly excluded competitions: domestic 4-day/multi-day, franchise leagues (except IPL), club & amateur tournaments
const EXCLUDED_COMPETITION_RE =
  /\b(4[\s-]day|four[\s-]day|first[\s-]class|ranji|sheffield|county\s+championship|plunket|big\s+bash|bbl|super\s+smash|d3\s+trophy|vijay\s+hazare|melbourne\s+super\s+league|afghanistan\s+premier\s+league|csa\s+4|syed\s+mushtaq|vitality\s+blast|t20\s+blast|pakistan\s+super\s+league|psl|caribbean\s+premier|cpl|sa20|ilt20|major\s+league\s+cricket|mlc|the\s+hundred|bangladesh\s+premier|bpl|lanka\s+premier|lpl|nepal\s+premier|t10|abu\s+dhabi\s+t10|legends|masters|road\s+safety|club|amateur|emerging|under[\s-]19|u[\s-]?19|a\s+team|xi)\b/i;

const IPL_COMPETITION_RE = /\b(indian\s+premier\s+league|ipl)\b/i;
const INTL_TEST_RE =
  /\b(test\s+series|test\s+match|world\s+test\s+championship|wtc|\btest\b)\b/i;
const INTL_T20I_RE =
  /\b(t20i|t20\s+series|t20\s+international|twenty20\s+international|t20\s+world\s+cup|world\s+t20|asia\s+cup\s+t20)\b/i;
const INTL_ODI_RE =
  /\b(odi|one[\s-]day\s+(?:international|series)|cricket\s+world\s+cup|odi\s+world\s+cup|champions\s+trophy|asia\s+cup(?!\s+t20))\b/i;

function normalizeTeamBase(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\b(women|women's|men|men's)\b/g, '')
    .replace(/[^a-z\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveNationalCode(raw: string): string | null {
  const base = normalizeTeamBase(raw);
  return NATIONAL_TEAM_CODES[base] ?? null;
}

function resolveIplCode(raw: string): string | null {
  const base = raw
    .toLowerCase()
    .replace(/[^a-z\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return IPL_TEAM_CODES[base] ?? null;
}

export interface MatchClassification {
  category: 'INTERNATIONAL' | 'IPL';
  format: 'TEST' | 'T20I' | 'ODI' | 'T20';
  homeCode: string;
  awayCode: string;
}

/**
 * Strictly classifies a SportScore match into ONLY:
 * - International Test (between recognised national teams)
 * - International ODI (between recognised national teams)
 * - International T20I (between recognised national teams)
 * - IPL (between recognised IPL franchises in IPL competition)
 * Returns `null` for BBL, Super Smash, D3, domestic, club, or unidentifiable matches.
 */
export function classifySportScoreMatch(raw: {
  competition?: string;
  home?: string;
  away?: string;
  home_innings?: { overs?: string | number }[];
  away_innings?: { overs?: string | number }[];
}): MatchClassification | null {
  const competition = (raw.competition ?? '').trim();
  const home = (raw.home ?? '').trim();
  const away = (raw.away ?? '').trim();
  if (!competition || !home || !away) return null;

  // Immediate rejection of domestic, franchise, club, youth, and unwanted tournaments
  if (EXCLUDED_COMPETITION_RE.test(competition)) {
    return null;
  }

  // 1. Check IPL (recognised tournament + recognised franchises)
  if (IPL_COMPETITION_RE.test(competition)) {
    const homeIpl = resolveIplCode(home);
    const awayIpl = resolveIplCode(away);
    if (homeIpl && awayIpl) {
      return {
        category: 'IPL',
        format: 'T20',
        homeCode: homeIpl,
        awayCode: awayIpl,
      };
    }
    return null;
  }

  // 2. Check International Test / T20I / ODI strictly between recognised national teams
  const homeNat = resolveNationalCode(home);
  const awayNat = resolveNationalCode(away);
  if (!homeNat || !awayNat) {
    return null;
  }

  if (INTL_TEST_RE.test(competition)) {
    return {
      category: 'INTERNATIONAL',
      format: 'TEST',
      homeCode: homeNat,
      awayCode: awayNat,
    };
  }

  if (INTL_T20I_RE.test(competition)) {
    return {
      category: 'INTERNATIONAL',
      format: 'T20I',
      homeCode: homeNat,
      awayCode: awayNat,
    };
  }

  if (INTL_ODI_RE.test(competition)) {
    return {
      category: 'INTERNATIONAL',
      format: 'ODI',
      homeCode: homeNat,
      awayCode: awayNat,
    };
  }

  // Cannot reliably identify as Test, T20I, ODI, or IPL -> exclude
  return null;
}

interface CacheEntry<T> {
  value: T;
  fetchedAt: string;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<{ data: unknown; cached: boolean; fetchedAt: string }>>();
let hitDayUtc = new Date().toISOString().slice(0, 10);
let hitsUsedToday = 0;

function ensureDayCounter() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== hitDayUtc) {
    hitDayUtc = today;
    hitsUsedToday = 0;
  }
}

interface RawSportScoreInning {
  runs?: number;
  wickets?: number;
  overs?: string | number;
  super_over?: boolean;
}

interface RawSportScoreBattingRow {
  name?: string;
  runs?: number;
  balls?: number;
  fours?: number;
  sixes?: number;
  sr?: string | number;
  out?: boolean;
  dismissal?: string;
}

interface RawSportScoreBowlingRow {
  name?: string;
  overs?: string | number;
  maidens?: number;
  runs?: number;
  wickets?: number;
  econ?: string | number;
}

interface RawSportScoreScorecardInning {
  inning?: number;
  batting_runs?: number;
  batting_balls?: number;
  extras?: number;
  batting?: RawSportScoreBattingRow[];
  bowling?: RawSportScoreBowlingRow[];
}

interface RawSportScoreMatch {
  id?: string;
  url?: string;
  home?: string;
  away?: string;
  home_slug?: string;
  away_slug?: string;
  home_logo?: string;
  away_logo?: string;
  home_score?: string | null;
  away_score?: string | null;
  home_score_text?: string | null;
  away_score_text?: string | null;
  home_innings?: RawSportScoreInning[];
  away_innings?: RawSportScoreInning[];
  status?: string;
  status_text?: string;
  time?: string;
  competition?: string;
  competition_slug?: string;
  country?: string;
  venue?: string;
  venue_city?: string;
  result_text?: string;
  winner?: string;
  scorecard?: {
    innings?: RawSportScoreScorecardInning[];
  } | null;
}

export interface SportScoreCompletedMeta {
  matchId: string;
  winnerTeamId: string | null;
  winnerTeamName: string | null;
  loserTeamName: string | null;
  resultText: string;
}

function extractSlugFromUrl(url: string | undefined, fallback: string): string {
  if (url) {
    const cleaned = url.replace(/\/+$/, '');
    const parts = cleaned.split('/').filter(Boolean);
    const last = parts[parts.length - 1];
    if (last) return last.toLowerCase();
  }
  return fallback
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function isSportScoreMatchId(id: string | undefined): boolean {
  return Boolean(id && id.startsWith('ss-'));
}

export function stripSportScorePrefix(id: string): string {
  return id.startsWith('ss-') ? id.slice(3) : id;
}

function mapStatus(rawStatus?: string): MatchStatus {
  const s = (rawStatus ?? '').toLowerCase();
  if (s === 'live' || s === 'inprogress' || s === 'in_progress') return 'LIVE';
  if (s === 'finished' || s === 'ended' || s === 'completed' || s === 'abandoned' || s === 'cancelled') {
    return 'COMPLETED';
  }
  return 'UPCOMING';
}

function oversToDecimal(oversStr: string | number | undefined): number {
  const str = String(oversStr ?? '0');
  const [wholeStr, ballsStr = '0'] = str.split('.');
  const whole = Number.parseInt(wholeStr, 10) || 0;
  const balls = Number.parseInt(ballsStr, 10) || 0;
  return whole + balls / 6;
}

function formatDateLabels(isoTime?: string): { dateLabel: string; startTimeLocal: string } {
  if (!isoTime) return { dateLabel: 'Not available', startTimeLocal: 'Not available' };
  const d = new Date(isoTime);
  if (Number.isNaN(d.getTime())) return { dateLabel: 'Not available', startTimeLocal: 'Not available' };
  try {
    const dateLabel = d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    });
    const startTimeLocal = `${d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    })} IST`;
    return { dateLabel, startTimeLocal };
  } catch {
    return { dateLabel: isoTime.slice(0, 10), startTimeLocal: isoTime.slice(11, 16) + ' UTC' };
  }
}

function parseTeamInnings(
  inningsArr: RawSportScoreInning[] | undefined,
  teamId: string,
  teamShort: string
): InningsSummary[] {
  if (!Array.isArray(inningsArr)) return [];
  return inningsArr
    .filter((inn) => !inn.super_over)
    .map((inn, idx) => {
      const runs = Number(inn.runs ?? 0);
      const wickets = Number(inn.wickets ?? 0);
      const oversStr = String(inn.overs ?? '0');
      const decOvers = oversToDecimal(oversStr);
      const runRate = decOvers > 0 ? Number((runs / decOvers).toFixed(2)) : 0;
      const suffix = inningsArr.length > 1 ? ` Inn ${idx + 1}` : '';
      return {
        battingTeamId: teamId,
        label: `${teamShort}${suffix}`,
        runs,
        wickets,
        overs: oversStr,
        runRate,
      };
    });
}

function toDisplayShort(name: string, code: string): string {
  return /\bwomen\b/i.test(name) ? `${code}-W` : code;
}

function normalizeMatch(
  raw: RawSportScoreMatch,
  classification: MatchClassification | null,
  updatedAt?: string
): MatchRecord {
  const homeName = raw.home?.trim() || 'Home Team';
  const awayName = raw.away?.trim() || 'Away Team';
  const slug = extractSlugFromUrl(raw.url, `${homeName}-vs-${awayName}`);
  const id = `ss-${slug}`;
  const homeId = raw.home_slug || extractSlugFromUrl(undefined, homeName);
  const awayId = raw.away_slug || extractSlugFromUrl(undefined, awayName);
  const homeCode = classification?.homeCode ?? homeName.slice(0, 3).toUpperCase();
  const awayCode = classification?.awayCode ?? awayName.slice(0, 3).toUpperCase();
  const homeShort = toDisplayShort(homeName, homeCode);
  const awayShort = toDisplayShort(awayName, awayCode);

  const competition = raw.competition?.trim() || 'Cricket Match';
  const format: MatchFormat = classification?.format ?? 'T20';
  const status = mapStatus(raw.status);
  const { dateLabel, startTimeLocal } = formatDateLabels(raw.time);

  // Never display fabricated or empty scores for matches that have not started
  const homeInnSummaries =
    status === 'UPCOMING' ? [] : parseTeamInnings(raw.home_innings, homeId, homeShort);
  const awayInnSummaries =
    status === 'UPCOMING' ? [] : parseTeamInnings(raw.away_innings, awayId, awayShort);

  const statusTextLower = (raw.status_text ?? '').toLowerCase();
  const homeHasBatted = homeInnSummaries.some(
    (i) => i.runs > 0 || (i.overs !== '0' && i.overs !== '0.0')
  );
  const awayHasBatted = awayInnSummaries.some(
    (i) => i.runs > 0 || (i.overs !== '0' && i.overs !== '0.0')
  );

  // SportScore status_text "(away)" indicates which side is CURRENTLY batting, not who batted first.
  const awayFirst = awayHasBatted && !homeHasBatted;

  // Interleave innings chronologically so multi-innings Tests read [Team1 Inn1, Team2 Inn1, Team1 Inn2, Team2 Inn2]
  const firstOrder = awayFirst ? awayInnSummaries : homeInnSummaries;
  const secondOrder = awayFirst ? homeInnSummaries : awayInnSummaries;
  const orderedInnings: InningsSummary[] = [];
  const maxInnCount = Math.max(firstOrder.length, secondOrder.length);
  for (let i = 0; i < maxInnCount; i++) {
    if (firstOrder[i]) orderedInnings.push(firstOrder[i]);
    if (secondOrder[i]) orderedInnings.push(secondOrder[i]);
  }

  let activeInningsIndex: number | undefined;
  if (status === 'LIVE' && orderedInnings.length > 0) {
    if (statusTextLower.includes('(away)')) {
      for (let i = orderedInnings.length - 1; i >= 0; i--) {
        if (orderedInnings[i].battingTeamId === awayId) {
          activeInningsIndex = i;
          break;
        }
      }
    } else if (statusTextLower.includes('(home)')) {
      for (let i = orderedInnings.length - 1; i >= 0; i--) {
        if (orderedInnings[i].battingTeamId === homeId) {
          activeInningsIndex = i;
          break;
        }
      }
    }
    if (activeInningsIndex === undefined) {
      activeInningsIndex = orderedInnings.length - 1;
    }
  }

  const statusNote =
    raw.result_text?.trim() ||
    raw.status_text?.trim() ||
    (status === 'UPCOMING' ? `Starts ${dateLabel} · ${startTimeLocal}` : status);

  // Build normalized scorecards ONLY when SportScore provides them
  let scorecards: InningsScorecard[] | undefined;
  if (Array.isArray(raw.scorecard?.innings) && raw.scorecard!.innings.length > 0) {
    scorecards = raw.scorecard!.innings.map((inn, idx) => {
      let battingTeamId = homeId;
      let battingTeamName = homeName;
      if (idx === 0) {
        if (awayFirst) {
          battingTeamId = awayId;
          battingTeamName = awayName;
        }
      } else if (idx % 2 === 1) {
        battingTeamId = awayFirst ? homeId : awayId;
        battingTeamName = awayFirst ? homeName : awayName;
      } else {
        battingTeamId = awayFirst ? awayId : homeId;
        battingTeamName = awayFirst ? awayName : homeName;
      }

      const matchingSummary =
        (battingTeamId === homeId ? homeInnSummaries : awayInnSummaries)[
          Math.floor(idx / 2)
        ];

      const totalRuns = matchingSummary?.runs ?? Number(inn.batting_runs ?? 0);
      const wickets =
        matchingSummary?.wickets ??
        (inn.batting ?? []).filter((b) => b.out).length;
      const overs =
        matchingSummary?.overs ??
        (typeof inn.batting_balls === 'number'
          ? `${Math.floor(inn.batting_balls / 6)}.${inn.batting_balls % 6}`
          : '0');
      const decOv = oversToDecimal(overs);
      const runRate = decOv > 0 ? Number((totalRuns / decOv).toFixed(2)) : 0;

      const batters: BatterRow[] = (inn.batting ?? []).map((b, bIdx) => {
        const name = b.name?.trim() || 'Unknown';
        const isOut = Boolean(b.out);
        return {
          id: `${id}-bat-${idx}-${bIdx}`,
          name,
          dismissal: isOut ? b.dismissal?.trim() || 'out' : 'not out',
          runs: Number(b.runs ?? 0),
          balls: Number(b.balls ?? 0),
          fours: Number(b.fours ?? 0),
          sixes: Number(b.sixes ?? 0),
          strikeRate: Number.parseFloat(String(b.sr ?? '0')) || 0,
          isOut,
        };
      });

      const bowlers: BowlerRow[] = (inn.bowling ?? []).map((bw, bwIdx) => ({
        id: `${id}-bw-${idx}-${bwIdx}`,
        name: bw.name?.trim() || 'Unknown',
        overs: String(bw.overs ?? '0'),
        maidens: Number(bw.maidens ?? 0),
        runs: Number(bw.runs ?? 0),
        wickets: Number(bw.wickets ?? 0),
        economy: Number.parseFloat(String(bw.econ ?? '0')) || 0,
        dots: 0,
        wides: 0,
        noBalls: 0,
      }));

      return {
        inningsNumber: Number(inn.inning ?? idx + 1),
        battingTeamId,
        battingTeamName,
        totalRuns,
        wickets,
        overs,
        runRate,
        extras: {
          total: Number(inn.extras ?? 0),
          byes: 0,
          legByes: 0,
          wides: 0,
          noBalls: 0,
        },
        batters,
        didNotBat: [],
        fallOfWickets: [],
        bowlers,
      };
    });
  }

  let currentCrease: MatchRecord['currentCrease'] | undefined;
  if (status === 'LIVE' && scorecards && scorecards.length > 0) {
    const latestCard = scorecards[scorecards.length - 1];
    const notOut = latestCard.batters.filter((b) => !b.isOut).slice(-2);
    const activeBowlers = latestCard.bowlers.slice(-2);
    if (notOut.length > 0 || activeBowlers.length > 0) {
      currentCrease = {
        batters: notOut.map((b, i) => ({ ...b, isStriker: i === 0 })),
        bowlers: activeBowlers.map((bw, i) => ({ ...bw, isCurrent: i === activeBowlers.length - 1 })),
        recentOvers: [],
      };
    }
  }

  const activeInn =
    typeof activeInningsIndex === 'number' ? orderedInnings[activeInningsIndex] : undefined;

  return {
    id,
    slug,
    series: competition,
    matchNumber: classification?.category === 'IPL' ? 'IPL' : format,
    format,
    status,
    venue: raw.venue?.trim() || 'Not available',
    city: raw.venue_city?.trim() || raw.country?.trim() || 'Not available',
    dateLabel,
    startTimeLocal,
    statusNote,
    currentRunRate: activeInn?.runRate,
    teamA: {
      id: homeId,
      name: homeName,
      shortName: homeShort,
      code: homeCode,
      accentHex: '#0f8a4f',
      logoUrl: raw.home_logo?.trim() || undefined,
    },
    teamB: {
      id: awayId,
      name: awayName,
      shortName: awayShort,
      code: awayCode,
      accentHex: '#334155',
      logoUrl: raw.away_logo?.trim() || undefined,
    },
    innings: orderedInnings,
    activeInningsIndex,
    resultMargin: raw.result_text?.trim() || undefined,
    currentCrease,
    scorecards,
    commentary: [],
    dataSource: 'SPORTSCORE_LIVE',
    competitionCategory: classification?.category,
    attribution: SPORTSCORE_ATTRIBUTION,
    lastUpdated: updatedAt ?? new Date().toISOString(),
  };
}

export function extractSportScoreWinner(
  match: MatchRecord,
  rawWinner?: string
): SportScoreCompletedMeta | null {
  if (match.status !== 'COMPLETED') return null;
  if (rawWinner === 'home') {
    return {
      matchId: match.id,
      winnerTeamId: match.teamA.id,
      winnerTeamName: match.teamA.name,
      loserTeamName: match.teamB.name,
      resultText: match.statusNote,
    };
  }
  if (rawWinner === 'away') {
    return {
      matchId: match.id,
      winnerTeamId: match.teamB.id,
      winnerTeamName: match.teamB.name,
      loserTeamName: match.teamA.name,
      resultText: match.statusNote,
    };
  }
  return null;
}

async function fetchJson<T>(
  pathWithQuery: string,
  ttlMs: number,
  forceRefresh = false
): Promise<{ data: T; cached: boolean; fetchedAt: string }> {
  ensureDayCounter();
  const existing = cache.get(pathWithQuery) as CacheEntry<T> | undefined;
  if (!forceRefresh && existing && existing.expiresAt > Date.now()) {
    return { data: existing.value, cached: true, fetchedAt: existing.fetchedAt };
  }

  // Deduplicate concurrent upstream fetches for the exact same SportScore URL
  const pending = inFlightRequests.get(pathWithQuery);
  if (pending) {
    return (await pending) as { data: T; cached: boolean; fetchedAt: string };
  }

  if (hitsUsedToday >= DAILY_GUARD_LIMIT) {
    if (existing) {
      return { data: existing.value, cached: true, fetchedAt: existing.fetchedAt };
    }
    throw new AppError(
      `Daily SportScore request guard (${DAILY_GUARD_LIMIT}) reached. Please retry later.`,
      429,
      'SPORTSCORE_RATE_GUARD'
    );
  }

  const reqPromise = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(`${BASE_URL}${pathWithQuery}`, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': USER_AGENT,
        },
      });
      hitsUsedToday += 1;

      if (res.status === 404) {
        throw new AppError('Match not found on SportScore.', 404, 'SPORTSCORE_NOT_FOUND');
      }
      if (res.status === 429) {
        throw new AppError(
          'SportScore rate limit reached. Please wait a moment and retry.',
          429,
          'SPORTSCORE_RATE_LIMIT'
        );
      }
      if (!res.ok) {
        throw new AppError(
          `SportScore API returned HTTP ${res.status}.`,
          502,
          'SPORTSCORE_UPSTREAM_ERROR'
        );
      }

      const json = (await res.json()) as T;
      const fetchedAt = new Date().toISOString();
      cache.set(pathWithQuery, {
        value: json,
        fetchedAt,
        expiresAt: Date.now() + ttlMs,
      });
      return { data: json, cached: false, fetchedAt };
    } catch (err) {
      if (err instanceof AppError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw new AppError(
          'SportScore API request timed out. Please try again.',
          504,
          'SPORTSCORE_TIMEOUT'
        );
      }
      throw new AppError(
        'Unable to reach SportScore API right now.',
        502,
        'SPORTSCORE_NETWORK_ERROR'
      );
    } finally {
      clearTimeout(timer);
      inFlightRequests.delete(pathWithQuery);
    }
  })();

  inFlightRequests.set(pathWithQuery, reqPromise);
  return reqPromise;
}

export const sportScoreService = {
  getStatus() {
    ensureDayCounter();
    return {
      configured: true,
      provider: 'SportScore Public API',
      plan: 'Free Tier (₹0/month, no API key required, ~10,000 req/24h/IP)',
      attribution: SPORTSCORE_ATTRIBUTION,
      attributionUrl: SPORTSCORE_URL,
      allowedCategories: ['International Test', 'International ODI', 'International T20I', 'IPL'],
      hitsUsedToday,
      dailyGuardLimit: DAILY_GUARD_LIMIT,
      cacheTtlSeconds: {
        matchesList: MATCHES_TTL_MS / 1000,
        liveMatchDetail: LIVE_DETAIL_TTL_MS / 1000,
        staticDetail: STATIC_DETAIL_TTL_MS / 1000,
      },
      dataMode: 'REAL_API_READY',
      limitations: [
        'Strictly filtered to International Test, ODI, T20I, and IPL only (BBL, Super Smash, D3, domestic, and club matches excluded).',
        'Scans a multi-day fixtures window (-5 days to +4 days UTC) so all 5 days of live Test matches and upcoming international fixtures are captured.',
        'Ball-by-ball narrative commentary and fall-of-wickets are unavailable on basic free SportScore endpoints.',
        'Visible "Powered by SportScore" attribution link is required on pages showing SportScore data.',
      ],
    };
  },

  /**
   * Returns strictly classified International (Test, ODI, T20I) and IPL matches
   * combining live/recent widget feed + a multi-day fixtures window (-5d to +4d UTC)
   * so all 5 days of multi-day live Tests (e.g., Boxing Day Tests starting 23:30 UTC
   * 4-5 days ago) and upcoming international fixtures are all captured.
   */
  async listRealMatches(limit = 50): Promise<{
    matches: MatchRecord[];
    rawTotal: number;
    excludedCount: number;
    cached: boolean;
    fetchedAt: string;
    attribution: string;
    attributionUrl: string;
  }> {
    const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));
    const nowMs = Date.now();
    const dayOffsets = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4];
    const dates = dayOffsets.map((d) =>
      new Date(nowMs + d * 86_400_000).toISOString().slice(0, 10)
    );

    const [liveRes, ...fixtureResults] = await Promise.all([
      fetchJson<{ matches?: RawSportScoreMatch[]; updated?: string }>(
        `/api/widget/matches/?sport=cricket&limit=${safeLimit}`,
        MATCHES_TTL_MS
      ),
      ...dates.map((date, idx) => {
        const offset = dayOffsets[idx];
        // -2..0: 60s (matches SportScore max-age=60), -5..-3: 180s (live Tests, quota-safe), +1..+4: 300s (upcoming)
        const ttl =
          offset >= -2 && offset <= 0
            ? MATCHES_TTL_MS
            : offset < -2
              ? 180_000
              : STATIC_DETAIL_TTL_MS;
        return fetchJson<{ matches?: RawSportScoreMatch[]; date?: string }>(
          `/api/v1/fixtures/?sport=cricket&date=${date}`,
          ttl
        ).catch(() => null);
      }),
    ]);

    const rawEntries: { raw: RawSportScoreMatch; fromDate?: string; priority: number }[] = [];
    for (const raw of liveRes.data.matches ?? []) {
      rawEntries.push({ raw, priority: 0 });
    }
    fixtureResults.forEach((res, idx) => {
      for (const raw of res?.data.matches ?? []) {
        rawEntries.push({ raw, fromDate: dates[idx], priority: 1 });
      }
    });

    const seenBySlugAndDate = new Map<string, MatchRecord>();
    const slugFirstSeen = new Map<string, string>();
    let excludedCount = 0;

    for (const entry of rawEntries) {
      const classification = classifySportScoreMatch(entry.raw);
      if (!classification) {
        excludedCount += 1;
        continue;
      }
      const normalized = normalizeMatch(
        entry.raw,
        classification,
        liveRes.data.updated ?? liveRes.fetchedAt
      );

      const dateKey = entry.raw.time?.slice(0, 10) ?? entry.fromDate ?? 'nodate';
      const dedupeKey = `${normalized.id}|${dateKey}`;

      if (!seenBySlugAndDate.has(dedupeKey)) {
        // Keep primary canonical ID for the first occurrence (live/today URL compat),
        // append date suffix only for additional matches sharing the same series URL slug.
        const firstKey = slugFirstSeen.get(normalized.id);
        if (!firstKey) {
          slugFirstSeen.set(normalized.id, dedupeKey);
        } else {
          // If the same match is LIVE in one slot, keep its live entry cleanly
          const existingFirst = seenBySlugAndDate.get(firstKey);
          if (
            normalized.status === 'LIVE' &&
            existingFirst &&
            existingFirst.status === 'LIVE'
          ) {
            continue;
          }
          normalized.id = `${normalized.id}-${dateKey}`;
        }
        seenBySlugAndDate.set(dedupeKey, normalized);
      } else if (entry.priority === 0) {
        // Prefer freshest live widget payload over fixtures payload
        const existing = seenBySlugAndDate.get(dedupeKey)!;
        normalized.id = existing.id;
        seenBySlugAndDate.set(dedupeKey, normalized);
      }
    }

    const order: Record<MatchStatus, number> = { LIVE: 0, UPCOMING: 1, COMPLETED: 2 };
    const matches = Array.from(seenBySlugAndDate.values()).sort((a, b) => {
      if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
      return a.dateLabel.localeCompare(b.dateLabel);
    });

    return {
      matches,
      rawTotal: rawEntries.length,
      excludedCount,
      cached:
        liveRes.cached && fixtureResults.every((f) => (f ? f.cached : true)),
      fetchedAt: liveRes.fetchedAt,
      attribution: SPORTSCORE_ATTRIBUTION,
      attributionUrl: SPORTSCORE_URL,
    };
  },

  async getFixturesByDate(dateIso?: string): Promise<{
    date: string;
    matches: MatchRecord[];
    rawTotal: number;
    excludedCount: number;
    cached: boolean;
    fetchedAt: string;
    attribution: string;
    attributionUrl: string;
  }> {
    const date =
      dateIso && /^\d{4}-\d{2}-\d{2}$/.test(dateIso)
        ? dateIso
        : new Date().toISOString().slice(0, 10);

    const { data, cached, fetchedAt } = await fetchJson<{
      date?: string;
      matches?: RawSportScoreMatch[];
    }>(`/api/v1/fixtures/?sport=cricket&date=${date}`, STATIC_DETAIL_TTL_MS);

    const matches: MatchRecord[] = [];
    let excludedCount = 0;
    for (const raw of data.matches ?? []) {
      const classification = classifySportScoreMatch(raw);
      if (!classification) {
        excludedCount += 1;
        continue;
      }
      matches.push(normalizeMatch(raw, classification, fetchedAt));
    }

    return {
      date: data.date ?? date,
      matches,
      rawTotal: (data.matches ?? []).length,
      excludedCount,
      cached,
      fetchedAt,
      attribution: SPORTSCORE_ATTRIBUTION,
      attributionUrl: SPORTSCORE_URL,
    };
  },

  async getMatchById(
    ssIdOrSlug: string,
    forceRefresh = false
  ): Promise<{
    match: MatchRecord;
    rawWinner: string;
    cached: boolean;
    fetchedAt: string;
    attribution: string;
    attributionUrl: string;
  }> {
    const rawSlug = stripSportScorePrefix(ssIdOrSlug.trim());
    // Strip optional trailing YYYY-MM-DD suffix added for multi-match series fixtures
    const slug = rawSlug.replace(/-\d{4}-\d{2}-\d{2}$/, '');
    const path = `/api/widget/match/?sport=cricket&slug=${encodeURIComponent(slug)}`;
    const existing = cache.get(path) as
      | CacheEntry<{ match?: RawSportScoreMatch; updated?: string }>
      | undefined;
    const isExistingFinished =
      existing?.value?.match?.status?.toLowerCase() === 'finished';

    // Freeze finished matches (longer TTL, never force re-poll)
    const ttl = isExistingFinished ? STATIC_DETAIL_TTL_MS : LIVE_DETAIL_TTL_MS;
    const { data, cached, fetchedAt } = await fetchJson<{
      match?: RawSportScoreMatch;
      updated?: string;
    }>(path, ttl, forceRefresh && !isExistingFinished);

    if (!data?.match) {
      throw new AppError(
        `Real match "${slug}" was not found on SportScore.`,
        404,
        'SPORTSCORE_NOT_FOUND'
      );
    }

    const classification = classifySportScoreMatch(data.match);
    const match = normalizeMatch(
      data.match,
      classification,
      data.updated ?? fetchedAt
    );

    return {
      match,
      rawWinner: (data.match.winner ?? '').toLowerCase(),
      cached,
      fetchedAt,
      attribution: SPORTSCORE_ATTRIBUTION,
      attributionUrl: SPORTSCORE_URL,
    };
  },
};
