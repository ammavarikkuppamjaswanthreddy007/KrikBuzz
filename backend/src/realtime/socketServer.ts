import type { Server as HttpServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { Server as SocketIOServer } from 'socket.io';
import { env, isAllowedCorsOrigin } from '../config/env.js';
import { prisma } from '../database/prisma.js';
import { fanArenaService } from '../services/fanArenaService.js';
import { LIVE_MATCH_ID, liveMatchEngine } from '../services/liveMatchEngine.js';
import { matchService } from '../services/matchService.js';
import { overPredictionService } from '../services/overPredictionService.js';
import {
  extractSportScoreWinner,
  isSportScoreMatchId,
  sportScoreService,
} from '../services/sportScoreService.js';
import type { MatchRecord } from '../types/cricket.js';

// Real SportScore polling:
// - Detail room polling: 30s (matches SportScore Cache-Control: max-age=30), only while watched
// - Shared list polling: 60s (matches SportScore Cache-Control: max-age=60), only while >= 1 client connected
const SPORTSCORE_POLL_MS = 30_000;
const SPORTSCORE_LIST_POLL_MS = 60_000;
const realRoomState = new Map<
  string,
  { fingerprint: string; status: MatchRecord['status']; seq: number }
>();
const frozenRealMatches = new Set<string>();
let realPollTimer: NodeJS.Timeout | null = null;
let realPollInFlight = false;
let realListPollTimer: NodeJS.Timeout | null = null;
let realListPollInFlight = false;
let lastRealListFingerprint = '';

function buildFingerprint(m: MatchRecord): string {
  const inn = m.innings.map((i) => `${i.battingTeamId}:${i.runs}/${i.wickets}(${i.overs})`).join('|');
  const scSig = (m.scorecards ?? [])
    .map((sc) => {
      const bat = sc.batters.reduce((sum, b) => sum + b.runs + b.balls, 0);
      const bw = sc.bowlers.reduce(
        (sum, b) => `${sum}|${b.overs}:${b.wickets}:${b.runs}`,
        ''
      );
      return `${sc.inningsNumber}:${sc.totalRuns}/${sc.wickets}(${sc.overs}):${bat}:${bw}`;
    })
    .join(',');
  return `${m.status}|${m.statusNote}|${inn}|${scSig}`;
}

function buildListFingerprint(matches: MatchRecord[]): string {
  return matches
    .map((m) => {
      const inn = m.innings.map((i) => `${i.battingTeamId}:${i.runs}/${i.wickets}(${i.overs})`).join('|');
      return `${m.id}:${m.status}:${m.statusNote}:${inn}`;
    })
    .join('||');
}

function ensureRealListPoller(io: SocketIOServer) {
  if (realListPollTimer) return;
  realListPollTimer = setInterval(async () => {
    if (realListPollInFlight) return;
    if (io.engine.clientsCount === 0) {
      if (realListPollTimer) {
        clearInterval(realListPollTimer);
        realListPollTimer = null;
      }
      return;
    }

    realListPollInFlight = true;
    try {
      const data = await sportScoreService.listRealMatches(50);
      const nextFp = buildListFingerprint(data.matches);
      if (nextFp !== lastRealListFingerprint) {
        lastRealListFingerprint = nextFp;
        io.emit('real-matches:updated', {
          matches: data.matches,
          rawTotal: data.rawTotal,
          excludedCount: data.excludedCount,
          fetchedAt: data.fetchedAt,
          cached: data.cached,
        });
      }
    } catch (err) {
      console.warn(
        '[socket] SportScore list poll failed:',
        err instanceof Error ? err.message : err
      );
      io.emit('real-matches:error', {
        message: 'Unable to refresh live SportScore feed right now.',
        at: new Date().toISOString(),
      });
    } finally {
      realListPollInFlight = false;
    }
  }, SPORTSCORE_LIST_POLL_MS);
  realListPollTimer.unref?.();
}

function ensureRealPoller(io: SocketIOServer) {
  if (realPollTimer) return;
  realPollTimer = setInterval(async () => {
    if (realPollInFlight) return;
    realPollInFlight = true;
    try {
      const activeRooms: string[] = [];
      for (const [roomName, members] of io.sockets.adapter.rooms.entries()) {
        if (!roomName.startsWith('match:ss-') || members.size === 0) continue;
        const matchId = roomName.slice('match:'.length);
        if (!frozenRealMatches.has(matchId)) {
          activeRooms.push(matchId);
        }
      }

      if (activeRooms.length === 0) {
        if (realPollTimer) {
          clearInterval(realPollTimer);
          realPollTimer = null;
        }
        return;
      }

      for (const matchId of activeRooms) {
        try {
          // Respect SportScore max-age=30 cache naturally (never bypass provider limits)
          const { match, rawWinner } = await sportScoreService.getMatchById(matchId, false);
          const nextFp = buildFingerprint(match);
          const prev = realRoomState.get(matchId);

          if (!prev || prev.fingerprint !== nextFp) {
            const nextSeq = (prev?.seq ?? 0) + 1;
            const wasLive = prev?.status === 'LIVE';
            realRoomState.set(matchId, {
              fingerprint: nextFp,
              status: match.status,
              seq: nextSeq,
            });

            io.to(`match:${matchId}`).emit('match:snapshot', {
              matchId,
              latestSeq: nextSeq,
              match,
              openOverNumber: null,
            });

            // Also notify MatchesPage listeners without making any extra SportScore HTTP call
            io.emit('real-match:updated', { matchId, match });

            if (match.status === 'COMPLETED') {
              frozenRealMatches.add(matchId);
              if (wasLive) {
                const winMeta = extractSportScoreWinner(match, rawWinner);
                if (winMeta) {
                  io.to(`match:${matchId}`).emit('match:completed', {
                    matchId: winMeta.matchId,
                    status: 'COMPLETED',
                    winnerTeamId: winMeta.winnerTeamId,
                    winnerTeamName: winMeta.winnerTeamName,
                    loserTeamName: winMeta.loserTeamName,
                    resultText: winMeta.resultText,
                    playerOfTheMatch: null,
                    completedAt: new Date().toISOString(),
                  });
                }
              }
            }
          }
        } catch (err) {
          console.warn(`[socket] SportScore poll skipped for ${matchId}:`, err instanceof Error ? err.message : err);
          io.to(`match:${matchId}`).emit('match:error', {
            message: 'Temporary issue refreshing live score from SportScore. Showing last received data.',
            at: new Date().toISOString(),
          });
        }
      }
    } finally {
      realPollInFlight = false;
    }
  }, SPORTSCORE_POLL_MS);
  realPollTimer.unref?.();
}

let ioInstance: SocketIOServer | null = null;

// Real-time fan cheering reaction counters per match
const VALID_REACTIONS = [
  'heart',
  'clap',
  'fire',
  'bat',
  'celebration',
  'hundred',
  'hands',
  'hearteyes',
] as const;

type ReactionKey = (typeof VALID_REACTIONS)[number];
interface MatchReactionState {
  counts: Record<ReactionKey, number>;
  teamCheers: Record<string, number>;
  userReactions: Map<string, Set<string>>;
}
const reactionStateByMatch = new Map<string, MatchReactionState>();

function getOrCreateReactionState(matchId: string): MatchReactionState {
  let state = reactionStateByMatch.get(matchId);
  if (!state) {
    state = {
      counts: {
        heart: 0,
        clap: 0,
        fire: 0,
        bat: 0,
        celebration: 0,
        hundred: 0,
        hands: 0,
        hearteyes: 0,
      },
      teamCheers: {},
      userReactions: new Map(),
    };
    reactionStateByMatch.set(matchId, state);
  }
  return state;
}

export function getSocketServer(): SocketIOServer | null {
  return ioInstance;
}

export function broadcastChatMessage(matchId: string, message: unknown): void {
  ioInstance?.to(`match:${matchId}`).emit('chat:message', message);
}

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin(origin, callback) {
        if (isAllowedCorsOrigin(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Socket.IO origin "${origin}" is not allowed by CORS policy.`));
      },
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  ioInstance = io;

  io.on('connection', (socket) => {
    // Start shared 60s SportScore list poller only while >= 1 viewer is connected
    ensureRealListPoller(io);

    socket.on('disconnect', () => {
      if (io.engine.clientsCount === 0 && realListPollTimer) {
        clearInterval(realListPollTimer);
        realListPollTimer = null;
      }
    });

    socket.on(
      'match:join',
      async (payload: { matchId?: string; lastSeq?: number } | string) => {
        const matchId =
          typeof payload === 'string'
            ? payload.trim()
            : typeof payload?.matchId === 'string'
              ? payload.matchId.trim()
              : '';
        const lastSeq =
          typeof payload === 'object' &&
          payload !== null &&
          typeof payload.lastSeq === 'number' &&
          Number.isFinite(payload.lastSeq)
            ? payload.lastSeq
            : 0;

        if (!matchId) return;
        const room = `match:${matchId}`;
        // Leave any previous match rooms on this socket so events from another match never leak
        for (const existingRoom of socket.rooms) {
          if (existingRoom.startsWith('match:') && existingRoom !== room) {
            await socket.leave(existingRoom);
          }
        }
        await socket.join(room);

        // Real SportScore match room: never touch SQLite simulator, poll only while watched
        if (isSportScoreMatchId(matchId)) {
          try {
            const { match } = await sportScoreService.getMatchById(matchId);
            const fp = buildFingerprint(match);
            const prev = realRoomState.get(matchId);
            const seq = prev?.seq ?? 1;
            realRoomState.set(matchId, { fingerprint: fp, status: match.status, seq });

            if (match.status === 'COMPLETED') {
              frozenRealMatches.add(matchId);
            } else {
              ensureRealPoller(io);
            }

            socket.emit('match:snapshot', {
              matchId,
              latestSeq: seq,
              match,
              openOverNumber: null,
            });

            const rState = getOrCreateReactionState(matchId);
            socket.emit('reaction:snapshot', {
              matchId,
              counts: rState.counts,
              teamCheers: rState.teamCheers,
            });
          } catch (err) {
            console.warn('[socket] SportScore join error:', err instanceof Error ? err.message : err);
            socket.emit('match:error', {
              message: 'Unable to load real match data from SportScore.',
            });
          }
          return;
        }

        try {
          const [match, missedRows, overState] = await Promise.all([
            matchService.findMatchById(matchId),
            prisma.ballEvent.findMany({
              where: { matchId, seq: { gt: Math.max(0, lastSeq) } },
              orderBy: { seq: 'asc' },
            }),
            overPredictionService.getState(matchId).catch(() => null),
          ]);

          if (lastSeq > 0 && missedRows.length > 0) {
            socket.emit('match:replay', {
              matchId,
              fromSeq: lastSeq,
              deliveries: missedRows.map((ev) => ({
                id: ev.id,
                seq: ev.seq,
                over: ev.overLabel,
                overNumber: ev.overNumber,
                ballNumber: ev.ballNumber,
                bowler: ev.bowler,
                batter: ev.batter,
                outcome: ev.outcome,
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
              })),
            });
          }

          if (match) {
            const latestSeq =
              (match.commentary ?? []).reduce(
                (max, c) => Math.max(max, c.seq ?? 0),
                0
              );
            socket.emit('match:snapshot', {
              matchId,
              latestSeq,
              match,
              openOverNumber: overState?.openOverNumber ?? null,
            });
          }

          const rState = getOrCreateReactionState(matchId);
          socket.emit('reaction:snapshot', {
            matchId,
            counts: rState.counts,
            teamCheers: rState.teamCheers,
          });
        } catch (err) {
          console.error('[socket] match:join error:', err);
          socket.emit('match:error', {
            message: 'Unable to sync match snapshot.',
          });
        }
      }
    );

    let lastReactionAt = 0;
    socket.on(
      'reaction:send',
      (payload: {
        matchId?: string;
        reaction?: string;
        teamCode?: string;
        token?: string;
      }) => {
        const matchId = typeof payload?.matchId === 'string' ? payload.matchId.trim() : '';
        const reaction = typeof payload?.reaction === 'string' ? payload.reaction.trim() : '';
        const teamCode =
          typeof payload?.teamCode === 'string' ? payload.teamCode.trim().toUpperCase().slice(0, 6) : '';
        const token = typeof payload?.token === 'string' ? payload.token.trim() : '';

        if (!matchId || !VALID_REACTIONS.includes(reaction as ReactionKey)) return;

        // Enforce authenticated cheering (visitors can still view live activity)
        if (!token) {
          socket.emit('reaction:error', {
            message: 'Please log in to send a cheer.',
          });
          return;
        }
        let userId = '';
        try {
          const decoded = jwt.verify(token, env.jwtSecret) as { sub?: string; userId?: string };
          userId = decoded.sub ?? decoded.userId ?? '';
        } catch {
          socket.emit('reaction:error', {
            message: 'Your session expired. Please log in again to cheer.',
          });
          return;
        }

        const now = Date.now();
        if (now - lastReactionAt < 200) return; // gentle anti-spam throttle
        lastReactionAt = now;

        const state = getOrCreateReactionState(matchId);
        const actorKey = userId || socket.id;
        let activeSet = state.userReactions.get(actorKey);
        if (!activeSet) {
          activeSet = new Set();
          state.userReactions.set(actorKey, activeSet);
        }

        const toggleKey = teamCode ? `team:${teamCode}` : `rx:${reaction}`;
        let active = false;
        if (activeSet.has(toggleKey)) {
          // Toggle off: decrement count authentically
          activeSet.delete(toggleKey);
          if (teamCode) {
            state.teamCheers[teamCode] = Math.max(0, (state.teamCheers[teamCode] ?? 0) - 1);
          } else {
            state.counts[reaction as ReactionKey] = Math.max(0, state.counts[reaction as ReactionKey] - 1);
          }
          active = false;
        } else {
          // Toggle on: increment count
          activeSet.add(toggleKey);
          if (teamCode) {
            state.teamCheers[teamCode] = (state.teamCheers[teamCode] ?? 0) + 1;
          } else {
            state.counts[reaction as ReactionKey] += 1;
          }
          active = true;
        }

        io.to(`match:${matchId}`).emit('reaction:update', {
          matchId,
          reaction,
          teamCode: teamCode || undefined,
          counts: state.counts,
          teamCheers: state.teamCheers,
        });
        socket.emit('reaction:self', {
          matchId,
          toggleKey,
          active,
        });
      }
    );

    socket.on('match:leave', async (payload: { matchId?: string } | string) => {
      const matchId =
        typeof payload === 'string' ? payload : payload?.matchId ?? '';
      if (matchId) {
        await socket.leave(`match:${matchId}`);
      }
    });
  });

  // Wire Live Cricket Engine broadcasts into Socket.IO rooms
  liveMatchEngine.setHooks({
    hasViewers: () => {
      const room = io.sockets.adapter.rooms.get(`match:${LIVE_MATCH_ID}`);
      return (room?.size ?? 0) > 0;
    },
    onDelivery: ({ matchId, seq, ball, match }) => {
      io.to(`match:${matchId}`).emit('delivery:new', {
        matchId,
        seq,
        ball,
        match,
      });
    },
    onMatchCompleted: (payload) => {
      io.to(`match:${payload.matchId}`).emit('match:completed', payload);
    },
    onOverSettled: async (payload) => {
      io.to(`match:${payload.matchId}`).emit('over:settled', payload);
      try {
        const leaderboard = await fanArenaService.getMatchLeaderboard(
          payload.matchId,
          'SEASON'
        );
        io.to(`match:${payload.matchId}`).emit('leaderboard:updated', {
          matchId: payload.matchId,
          entries: leaderboard,
        });
      } catch (err) {
        console.error('[socket] leaderboard broadcast error:', err);
      }
    },
    onEngineReset: ({ matchId, match }) => {
      io.to(`match:${matchId}`).emit('engine:reset', {
        matchId,
        match,
      });
    },
  });

  return io;
}
