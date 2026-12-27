import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import type { MatchFormat, MatchRecord, MatchStatus } from '../types/cricket.js';
import { matchService } from './matchService.js';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function cleanPlayerName(raw: string): string {
  return raw.replace(/\s*\([^)]*\)\s*/g, '').trim();
}

function oversToBalls(overs: string): number {
  const [ov, b] = overs.split('.');
  return (parseInt(ov ?? '0', 10) || 0) * 6 + (parseInt(b ?? '0', 10) || 0);
}

function ballsToOvers(balls: number): string {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

function isIplOrFranchiseSeries(seriesName: string): boolean {
  const s = seriesName.toLowerCase();
  return s.includes('premier') || s.includes('ipl') || s.includes('league');
}

export interface PlayerMatchEntry {
  matchId: string;
  matchLabel: string;
  series: string;
  format: MatchFormat;
  dateLabel: string;
  status: MatchStatus;
  batting?: {
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number;
    dismissal: string;
    isOut: boolean;
  };
  bowling?: {
    overs: string;
    runs: number;
    wickets: number;
    economy: number;
    maidens: number;
    dots: number;
  };
}

export interface PlayerAggregate {
  id: string;
  name: string;
  team: string;
  teamCode: string;
  role: string;
  matches: number;
  battingInnings: number;
  runs: number;
  ballsFaced: number;
  outs: number;
  highestScore: number;
  highestNotOut: boolean;
  battingAverage: number | null;
  strikeRate: number | null;
  fifties: number;
  centuries: number;
  fours: number;
  sixes: number;
  bowlingInnings: number;
  wickets: number;
  runsConceded: number;
  legalBallsBowled: number;
  oversBowled: string;
  economy: number | null;
  bowlingAverage: number | null;
  bowlingStrikeRate: number | null;
  fourWicketHauls: number;
  fiveWicketHauls: number;
  bestWickets: number;
  bestRuns: number;
  bestBowling: string | null;
  formats: MatchFormat[];
  seriesList: string[];
  matchHistory: PlayerMatchEntry[];
}

async function aggregatePlayers(filters: {
  format?: string;
  team?: string;
  series?: string;
}): Promise<PlayerAggregate[]> {
  const allMatches = await matchService.listMatches();

  const matches = allMatches.filter((m) => {
    if (filters.format && filters.format !== 'ALL') {
      if (filters.format === 'IPL') {
        if (!isIplOrFranchiseSeries(m.series)) return false;
      } else if (m.format !== filters.format) {
        return false;
      }
    }
    if (filters.team && filters.team !== 'ALL') {
      const target = filters.team.toLowerCase();
      if (
        m.teamA.code.toLowerCase() !== target &&
        m.teamA.name.toLowerCase() !== target &&
        m.teamB.code.toLowerCase() !== target &&
        m.teamB.name.toLowerCase() !== target
      ) {
        return false;
      }
    }
    if (filters.series && filters.series !== 'ALL') {
      if (m.series !== filters.series && slugify(m.series) !== filters.series) {
        return false;
      }
    }
    return true;
  });

  const byId = new Map<string, PlayerAggregate>();
  const matchSetById = new Map<string, Set<string>>();

  const ensurePlayer = (
    rawName: string,
    teamName: string,
    teamCode: string,
    role: string | undefined,
    match: MatchRecord
  ): PlayerAggregate => {
    const cleanName = cleanPlayerName(rawName);
    const id = slugify(cleanName);
    let rec = byId.get(id);
    if (!rec) {
      rec = {
        id,
        name: cleanName,
        team: teamName,
        teamCode,
        role: role ?? 'Cricketer',
        matches: 0,
        battingInnings: 0,
        runs: 0,
        ballsFaced: 0,
        outs: 0,
        highestScore: 0,
        highestNotOut: false,
        battingAverage: null,
        strikeRate: null,
        fifties: 0,
        centuries: 0,
        fours: 0,
        sixes: 0,
        bowlingInnings: 0,
        wickets: 0,
        runsConceded: 0,
        legalBallsBowled: 0,
        oversBowled: '0.0',
        economy: null,
        bowlingAverage: null,
        bowlingStrikeRate: null,
        fourWicketHauls: 0,
        fiveWicketHauls: 0,
        bestWickets: 0,
        bestRuns: 9999,
        bestBowling: null,
        formats: [],
        seriesList: [],
        matchHistory: [],
      };
      byId.set(id, rec);
      matchSetById.set(id, new Set());
    } else if (rec.role === 'Cricketer' && role) {
      rec.role = role;
    }

    const mSet = matchSetById.get(id)!;
    if (!mSet.has(match.id)) {
      mSet.add(match.id);
      rec.matches += 1;
      rec.matchHistory.push({
        matchId: match.id,
        matchLabel: `${match.teamA.shortName} vs ${match.teamB.shortName}`,
        series: match.series,
        format: match.format,
        dateLabel: match.dateLabel,
        status: match.status,
      });
    }
    if (!rec.formats.includes(match.format)) rec.formats.push(match.format);
    if (!rec.seriesList.includes(match.series)) rec.seriesList.push(match.series);
    return rec;
  };

  for (const m of matches) {
    for (const sc of m.scorecards ?? []) {
      const battingTeam =
        sc.battingTeamId === m.teamA.id ? m.teamA : m.teamB;
      const bowlingTeam =
        sc.battingTeamId === m.teamA.id ? m.teamB : m.teamA;

      for (const b of sc.batters) {
        const rec = ensurePlayer(b.name, battingTeam.name, battingTeam.code, b.role, m);
        rec.battingInnings += 1;
        rec.runs += b.runs;
        rec.ballsFaced += b.balls;
        rec.fours += b.fours;
        rec.sixes += b.sixes;
        if (b.isOut) rec.outs += 1;
        if (
          b.runs > rec.highestScore ||
          (b.runs === rec.highestScore && !b.isOut)
        ) {
          rec.highestScore = b.runs;
          rec.highestNotOut = !b.isOut;
        }
        if (b.runs >= 100) rec.centuries += 1;
        else if (b.runs >= 50) rec.fifties += 1;

        const hist = rec.matchHistory.find((h) => h.matchId === m.id);
        if (hist) {
          hist.batting = {
            runs: b.runs,
            balls: b.balls,
            fours: b.fours,
            sixes: b.sixes,
            strikeRate: b.strikeRate,
            dismissal: b.dismissal,
            isOut: b.isOut,
          };
        }
      }

      for (const dnbName of sc.didNotBat ?? []) {
        ensurePlayer(dnbName, battingTeam.name, battingTeam.code, 'Squad Member', m);
      }

      for (const bw of sc.bowlers) {
        const rec = ensurePlayer(bw.name, bowlingTeam.name, bowlingTeam.code, 'Bowler', m);
        const balls = oversToBalls(bw.overs);
        rec.bowlingInnings += 1;
        rec.wickets += bw.wickets;
        rec.runsConceded += bw.runs;
        rec.legalBallsBowled += balls;
        if (bw.wickets === 4) rec.fourWicketHauls += 1;
        if (bw.wickets >= 5) rec.fiveWicketHauls += 1;
        if (
          bw.wickets > rec.bestWickets ||
          (bw.wickets === rec.bestWickets && bw.runs < rec.bestRuns)
        ) {
          rec.bestWickets = bw.wickets;
          rec.bestRuns = bw.runs;
          rec.bestBowling = `${bw.wickets}/${bw.runs}`;
        }

        const hist = rec.matchHistory.find((h) => h.matchId === m.id);
        if (hist) {
          hist.bowling = {
            overs: bw.overs,
            runs: bw.runs,
            wickets: bw.wickets,
            economy: bw.economy,
            maidens: bw.maidens,
            dots: bw.dots,
          };
        }
      }
    }
  }

  // Finalize calculated ratios (never invent averages when denominator is 0)
  const list = Array.from(byId.values()).map((rec) => {
    rec.oversBowled = ballsToOvers(rec.legalBallsBowled);
    rec.battingAverage =
      rec.outs > 0 ? Number((rec.runs / rec.outs).toFixed(2)) : null;
    rec.strikeRate =
      rec.ballsFaced > 0
        ? Number(((rec.runs / rec.ballsFaced) * 100).toFixed(2))
        : null;
    rec.economy =
      rec.legalBallsBowled > 0
        ? Number(((rec.runsConceded / rec.legalBallsBowled) * 6).toFixed(2))
        : null;
    rec.bowlingAverage =
      rec.wickets > 0 ? Number((rec.runsConceded / rec.wickets).toFixed(2)) : null;
    rec.bowlingStrikeRate =
      rec.wickets > 0 ? Number((rec.legalBallsBowled / rec.wickets).toFixed(1)) : null;
    if (rec.bestRuns === 9999) rec.bestBowling = null;
    return rec;
  });

  // Apply optional team filter post-aggregation so players from that team only show up cleanly
  if (filters.team && filters.team !== 'ALL') {
    const target = filters.team.toLowerCase();
    return list.filter(
      (p) => p.teamCode.toLowerCase() === target || p.team.toLowerCase() === target
    );
  }

  return list;
}

export interface SeriesSummary {
  id: string;
  name: string;
  participatingTeams: { id: string; name: string; shortName: string; code: string }[];
  formats: MatchFormat[];
  isTournament: boolean;
  status: 'ONGOING' | 'UPCOMING' | 'COMPLETED';
  startDate: string;
  endDate: string;
  totalMatches: number;
  completedMatches: number;
  remainingMatches: number;
  winner: string | null;
  matches: MatchRecord[];
}

async function buildSeriesList(): Promise<SeriesSummary[]> {
  const allMatches = await matchService.listMatches();
  const grouped = new Map<string, MatchRecord[]>();

  for (const m of allMatches) {
    const existing = grouped.get(m.series) ?? [];
    existing.push(m);
    grouped.set(m.series, existing);
  }

  const summaries: SeriesSummary[] = [];
  for (const [name, matches] of grouped.entries()) {
    const teamMap = new Map<string, { id: string; name: string; shortName: string; code: string }>();
    const formatSet = new Set<MatchFormat>();
    let liveCount = 0;
    let completedCount = 0;
    let upcomingCount = 0;

    for (const m of matches) {
      teamMap.set(m.teamA.id, {
        id: m.teamA.id,
        name: m.teamA.name,
        shortName: m.teamA.shortName,
        code: m.teamA.code,
      });
      teamMap.set(m.teamB.id, {
        id: m.teamB.id,
        name: m.teamB.name,
        shortName: m.teamB.shortName,
        code: m.teamB.code,
      });
      formatSet.add(m.format);
      if (m.status === 'LIVE') liveCount += 1;
      else if (m.status === 'COMPLETED') completedCount += 1;
      else upcomingCount += 1;
    }

    const status: SeriesSummary['status'] =
      liveCount > 0 || (completedCount > 0 && upcomingCount > 0)
        ? 'ONGOING'
        : completedCount === matches.length
          ? 'COMPLETED'
          : 'UPCOMING';

    const dates = matches.map((m) => m.dateLabel);
    const startDate = dates[0] ?? 'TBD';
    const endDate = dates[dates.length - 1] ?? 'TBD';

    // Determine winner only when series is completed and unambiguous
    let winner: string | null = null;
    if (status === 'COMPLETED' && matches.length === 1) {
      const note = matches[0].statusNote;
      const winMatch = note.match(/^(.+?)\s+won\b/i);
      winner = winMatch ? winMatch[1].trim() : null;
    }

    summaries.push({
      id: slugify(name),
      name,
      participatingTeams: Array.from(teamMap.values()),
      formats: Array.from(formatSet),
      isTournament: isIplOrFranchiseSeries(name),
      status,
      startDate,
      endDate,
      totalMatches: matches.length,
      completedMatches: completedCount,
      remainingMatches: matches.length - completedCount,
      winner,
      matches,
    });
  }

  return summaries.sort((a, b) => {
    const order = { ONGOING: 0, UPCOMING: 1, COMPLETED: 2 };
    return order[a.status] - order[b.status] || a.name.localeCompare(b.name);
  });
}

export const cricketHubService = {
  async getPlayers(filters: {
    format?: string;
    team?: string;
    series?: string;
    sort?: string;
  }) {
    const all = await aggregatePlayers(filters);
    const sortBy = filters.sort ?? 'runs';

    const topBatters = [...all]
      .filter((p) => p.battingInnings > 0)
      .sort((a, b) => {
        if (sortBy === 'strikeRate') return (b.strikeRate ?? 0) - (a.strikeRate ?? 0);
        if (sortBy === 'average') return (b.battingAverage ?? 0) - (a.battingAverage ?? 0);
        if (sortBy === 'highestScore') return b.highestScore - a.highestScore;
        if (sortBy === 'fifties') return b.fifties - a.fifties || b.runs - a.runs;
        if (sortBy === 'centuries') return b.centuries - a.centuries || b.runs - a.runs;
        return b.runs - a.runs || (b.strikeRate ?? 0) - (a.strikeRate ?? 0);
      })
      .slice(0, 10);

    const topBowlers = [...all]
      .filter((p) => p.bowlingInnings > 0)
      .sort((a, b) => {
        if (sortBy === 'economy') return (a.economy ?? 99) - (b.economy ?? 99);
        if (sortBy === 'bowlingAverage') return (a.bowlingAverage ?? 999) - (b.bowlingAverage ?? 999);
        return b.wickets - a.wickets || (a.economy ?? 99) - (b.economy ?? 99);
      })
      .slice(0, 10);

    const categories = {
      mostRuns: [...all].sort((a, b) => b.runs - a.runs)[0] ?? null,
      highestScore: [...all].sort((a, b) => b.highestScore - a.highestScore)[0] ?? null,
      mostFifties: [...all].sort((a, b) => b.fifties - a.fifties || b.runs - a.runs)[0] ?? null,
      mostCenturies: [...all].sort((a, b) => b.centuries - a.centuries || b.runs - a.runs)[0] ?? null,
      mostWickets: [...all].sort((a, b) => b.wickets - a.wickets || (a.economy ?? 99) - (b.economy ?? 99))[0] ?? null,
      bestBowling:
        [...all]
          .filter((p) => p.bestBowling)
          .sort((a, b) => b.bestWickets - a.bestWickets || a.bestRuns - b.bestRuns)[0] ?? null,
    };

    const availableSeries = Array.from(
      new Set((await matchService.listMatches()).map((m) => m.series))
    );

    return {
      dataMode: 'DEMO_DERIVED_FROM_SQLITE',
      disclaimer:
        'Calculated dynamically from stored DEMO match scorecards — not official career statistics.',
      totalPlayers: all.length,
      allPlayers: [...all].sort((a, b) => a.name.localeCompare(b.name)),
      topBatters,
      topBowlers,
      categories,
      availableSeries,
    };
  },

  async getPlayerById(playerId: string) {
    const all = await aggregatePlayers({});
    const found = all.find((p) => p.id === playerId.toLowerCase());
    if (!found) {
      throw new AppError(`Player "${playerId}" was not found in stored match scorecards.`, 404, 'PLAYER_NOT_FOUND');
    }
    // Compute format-wise breakdown strictly from actual recorded matchHistory
    const formatMap = new Map<
      MatchFormat,
      { format: MatchFormat; matches: number; runs: number; balls: number; highest: number; wickets: number; runsConceded: number; ballsBowled: number }
    >();
    for (const h of found.matchHistory) {
      const entry = formatMap.get(h.format) ?? {
        format: h.format,
        matches: 0,
        runs: 0,
        balls: 0,
        highest: 0,
        wickets: 0,
        runsConceded: 0,
        ballsBowled: 0,
      };
      entry.matches += 1;
      if (h.batting) {
        entry.runs += h.batting.runs;
        entry.balls += h.batting.balls;
        if (h.batting.runs > entry.highest) entry.highest = h.batting.runs;
      }
      if (h.bowling) {
        entry.wickets += h.bowling.wickets;
        entry.runsConceded += h.bowling.runs;
        entry.ballsBowled += oversToBalls(h.bowling.overs);
      }
      formatMap.set(h.format, entry);
    }

    const formatBreakdown = Array.from(formatMap.values()).map((f) => ({
      format: f.format,
      matches: f.matches,
      runs: f.runs,
      highestScore: f.highest,
      strikeRate: f.balls > 0 ? Number(((f.runs / f.balls) * 100).toFixed(1)) : null,
      wickets: f.wickets,
      economy: f.ballsBowled > 0 ? Number(((f.runsConceded / f.ballsBowled) * 6).toFixed(2)) : null,
    }));

    return {
      dataMode: 'DEMO_DERIVED_FROM_SQLITE',
      disclaimer:
        'Calculated from stored DEMO match scorecards — not official career statistics.',
      player: found,
      formatBreakdown,
    };
  },

  async getSeries(filters: { format?: string; team?: string; status?: string }) {
    const allSeries = await buildSeriesList();
    const filtered = allSeries.filter((s) => {
      if (filters.status && filters.status !== 'ALL' && s.status !== filters.status) {
        return false;
      }
      if (filters.format && filters.format !== 'ALL') {
        if (filters.format === 'IPL') {
          if (!s.isTournament) return false;
        } else if (!s.formats.includes(filters.format as MatchFormat)) {
          return false;
        }
      }
      if (filters.team && filters.team !== 'ALL') {
        const t = filters.team.toLowerCase();
        if (
          !s.participatingTeams.some(
            (team) =>
              team.code.toLowerCase() === t || team.name.toLowerCase() === t
          )
        ) {
          return false;
        }
      }
      return true;
    });

    return {
      dataMode: 'DEMO_SEEDED',
      counts: {
        total: allSeries.length,
        ongoing: allSeries.filter((s) => s.status === 'ONGOING').length,
        upcoming: allSeries.filter((s) => s.status === 'UPCOMING').length,
        completed: allSeries.filter((s) => s.status === 'COMPLETED').length,
      },
      series: filtered,
    };
  },

  async getSeriesById(seriesId: string) {
    const allSeries = await buildSeriesList();
    const found = allSeries.find((s) => s.id === seriesId.toLowerCase());
    if (!found) {
      throw new AppError(`Series "${seriesId}" was not found.`, 404, 'SERIES_NOT_FOUND');
    }
    return {
      dataMode: 'DEMO_SEEDED',
      series: found,
    };
  },

  async getRankings() {
    const allMatches = await matchService.listMatches();
    const players = await aggregatePlayers({});

    // Extract unique team ranking seeds stored in SQLite (clearly labelled DEMO)
    const buildTeamTable = (format: MatchFormat) => {
      const seen = new Map<string, { team: string; code: string; rank: number }>();
      for (const m of allMatches) {
        if (m.format !== format && format !== 'T20I') continue;
        if (format === 'T20I' && m.format !== 'T20I') continue;
        for (const t of [m.teamA, m.teamB]) {
          if (typeof t.ranking === 'number' && !seen.has(t.code)) {
            seen.set(t.code, { team: t.name, code: t.code, rank: t.ranking });
          }
        }
      }
      return Array.from(seen.values()).sort((a, b) => a.rank - b.rank);
    };

    const topBatters = [...players]
      .filter((p) => p.battingInnings > 0)
      .sort((a, b) => b.runs - a.runs)
      .slice(0, 10)
      .map((p, i) => ({
        rank: i + 1,
        playerId: p.id,
        name: p.name,
        team: p.team,
        teamCode: p.teamCode,
        metricLabel: 'Runs (DEMO)',
        metricValue: `${p.runs}`,
      }));

    const topBowlers = [...players]
      .filter((p) => p.bowlingInnings > 0)
      .sort((a, b) => b.wickets - a.wickets || (a.economy ?? 99) - (b.economy ?? 99))
      .slice(0, 10)
      .map((p, i) => ({
        rank: i + 1,
        playerId: p.id,
        name: p.name,
        team: p.team,
        teamCode: p.teamCode,
        metricLabel: 'Wickets (DEMO)',
        metricValue: `${p.wickets}`,
      }));

    const topAllRounders = [...players]
      .filter((p) => p.battingInnings > 0 && p.bowlingInnings > 0)
      .sort((a, b) => b.runs + b.wickets * 25 - (a.runs + a.wickets * 25))
      .slice(0, 10)
      .map((p, i) => ({
        rank: i + 1,
        playerId: p.id,
        name: p.name,
        team: p.team,
        teamCode: p.teamCode,
        metricLabel: 'Runs / Wkts (DEMO)',
        metricValue: `${p.runs}r · ${p.wickets}w`,
      }));

    return {
      dataMode: 'DEMO_NOT_OFFICIAL_ICC',
      disclaimer:
        'Official ICC rating points require a licensed live rankings API. Tables below show stored DEMO team seed positions and top performers derived strictly from SQLite match scorecards.',
      teamRankings: {
        odi: buildTeamTable('ODI'),
        t20i: buildTeamTable('T20I'),
        test: buildTeamTable('TEST'),
      },
      playerLeaders: {
        batting: topBatters,
        bowling: topBowlers,
        allRounder: topAllRounders,
      },
    };
  },

  async getNews() {
    if (!env.newsApiKey) {
      return {
        configured: false,
        provider: 'newsapi',
        articles: [],
        message:
          'No live cricket news API is configured yet. Add NEWS_API_KEY to backend/.env and restart the backend to load verified headlines with real publication dates and sources.',
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const url = `https://newsapi.org/v2/everything?q=cricket%20OR%20IPL%20OR%20ICC&language=en&sortBy=publishedAt&pageSize=12&apiKey=${encodeURIComponent(
        env.newsApiKey
      )}`;
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) {
        throw new AppError(
          `News provider returned HTTP ${res.status}. Verify NEWS_API_KEY in backend/.env.`,
          502,
          'NEWS_UPSTREAM_ERROR'
        );
      }
      const data = (await res.json()) as {
        articles?: Array<{
          title?: string;
          description?: string;
          url?: string;
          urlToImage?: string | null;
          publishedAt?: string;
          source?: { name?: string };
        }>;
      };
      const articles = (data.articles ?? [])
        .filter((a) => a.title && a.url)
        .map((a) => ({
          title: a.title!,
          description: a.description ?? '',
          url: a.url!,
          imageUrl: a.urlToImage ?? null,
          publishedAt: a.publishedAt ?? '',
          sourceName: a.source?.name ?? 'News Source',
        }));

      return {
        configured: true,
        provider: 'newsapi',
        articles,
      };
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(
        'Unable to reach the configured news provider right now.',
        502,
        'NEWS_NETWORK_ERROR'
      );
    } finally {
      clearTimeout(timer);
    }
  },
};
