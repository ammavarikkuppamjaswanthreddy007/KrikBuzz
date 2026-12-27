import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Sparkles, Wifi, WifiOff } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getRealtimeSocket } from '../../realtime/socketClient';

const REACTIONS = [
  { key: 'heart', emoji: '❤️', label: 'Heart' },
  { key: 'clap', emoji: '👏', label: 'Clap' },
  { key: 'fire', emoji: '🔥', label: 'Fire' },
  { key: 'bat', emoji: '🏏', label: 'Shot' },
  { key: 'celebration', emoji: '🎉', label: 'Celebrate' },
  { key: 'hundred', emoji: '💯', label: '100' },
  { key: 'hands', emoji: '🙌', label: 'Cheers' },
  { key: 'hearteyes', emoji: '😍', label: 'Love' },
] as const;

type ReactionKey = (typeof REACTIONS)[number]['key'];

const EMPTY_COUNTS: Record<ReactionKey, number> = {
  heart: 0,
  clap: 0,
  fire: 0,
  bat: 0,
  celebration: 0,
  hundred: 0,
  hands: 0,
  hearteyes: 0,
};

interface FanCheeringPanelProps {
  matchId: string;
  teamA?: { code: string; shortName: string; name: string };
  teamB?: { code: string; shortName: string; name: string };
}

/**
 * Dedicated real-time Fan Cheering reactions bar synced over Socket.IO.
 * Visitors can view live activity; only logged-in fans can cheer.
 */
export function FanCheeringPanel({ matchId, teamA, teamB }: FanCheeringPanelProps) {
  const { isAuthenticated, token } = useAuth();
  const [counts, setCounts] = useState<Record<ReactionKey, number>>(EMPTY_COUNTS);
  const [teamCheers, setTeamCheers] = useState<Record<string, number>>({});
  const [selectedTeam, setSelectedTeam] = useState<string>(teamA?.code ?? '');
  const [connState, setConnState] = useState<'CONNECTED' | 'RECONNECTING' | 'DISCONNECTED'>('RECONNECTING');
  const [activeKey, setActiveKey] = useState<ReactionKey | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setSelectedTeam(teamA?.code ?? '');
  }, [teamA?.code, matchId]);

  useEffect(() => {
    setCounts(EMPTY_COUNTS);
    setTeamCheers({});
    setFeedback(null);
    const socket = getRealtimeSocket();

    const onConnect = () => {
      setConnState('CONNECTED');
      socket.emit('match:join', { matchId });
    };
    const onDisconnect = () => setConnState('DISCONNECTED');
    const onReconnectAttempt = () => setConnState('RECONNECTING');

    const onSnapshot = (payload: {
      matchId: string;
      counts: Record<ReactionKey, number>;
      teamCheers?: Record<string, number>;
    }) => {
      if (payload.matchId !== matchId) return;
      setCounts({ ...EMPTY_COUNTS, ...payload.counts });
      if (payload.teamCheers) setTeamCheers(payload.teamCheers);
    };

    const onUpdate = (payload: {
      matchId: string;
      reaction: ReactionKey;
      teamCheers?: Record<string, number>;
      counts: Record<ReactionKey, number>;
    }) => {
      if (payload.matchId !== matchId) return;
      setCounts({ ...EMPTY_COUNTS, ...payload.counts });
      if (payload.teamCheers) setTeamCheers(payload.teamCheers);
      const meta = REACTIONS.find((r) => r.key === payload.reaction);
      if (meta) {
        setActiveKey(payload.reaction);
        setFeedback(`${meta.emoji} ${meta.label} cheered!`);
        window.setTimeout(() => {
          setActiveKey((curr) => (curr === payload.reaction ? null : curr));
        }, 420);
      }
    };

    const onError = (payload: { message?: string }) => {
      setFeedback(payload.message ?? 'Unable to send cheer right now.');
    };

    if (socket.connected) onConnect();
    else setConnState('DISCONNECTED');

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.io.on('reconnect_attempt', onReconnectAttempt);
    socket.on('reaction:snapshot', onSnapshot);
    socket.on('reaction:update', onUpdate);
    socket.on('reaction:error', onError);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.io.off('reconnect_attempt', onReconnectAttempt);
      socket.off('reaction:snapshot', onSnapshot);
      socket.off('reaction:update', onUpdate);
      socket.off('reaction:error', onError);
    };
  }, [matchId]);

  function sendCheer(key: ReactionKey) {
    if (!isAuthenticated || !token) {
      setFeedback('Please log in to cheer for your team.');
      return;
    }
    const socket = getRealtimeSocket();
    if (!socket.connected) {
      setFeedback('Live connection interrupted. Reconnecting...');
      return;
    }
    socket.emit('reaction:send', {
      matchId,
      reaction: key,
      teamCode: selectedTeam || undefined,
      token,
    });
  }

  const totalCheers = Object.values(counts).reduce((sum, v) => sum + v, 0);
  const cheersA = teamA ? (teamCheers[teamA.code.toUpperCase()] ?? 0) : 0;
  const cheersB = teamB ? (teamCheers[teamB.code.toUpperCase()] ?? 0) : 0;
  const teamTotal = cheersA + cheersB;
  const pctA = teamTotal > 0 ? Math.round((cheersA / teamTotal) * 100) : 50;

  return (
    <div className="glass-light rounded-[6px] overflow-hidden">
      <div className="px-4 sm:px-5 py-3 bg-[#f8fafc] border-b border-[#e2e8f0] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#0f8a4f]" />
          <h3 className="text-[14px] font-bold text-[#0f1722]">Fan Cheering</h3>
          <span className="text-[12px] font-mono text-[#64748b] num-tabular">
            {totalCheers} cheers
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono">
          {feedback && (
            <span className="text-[#0c7542] font-medium hidden sm:inline">{feedback}</span>
          )}
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] border ${
              connState === 'CONNECTED'
                ? 'bg-[#e8f6ef] border-[#b6e3cb] text-[#0c7542]'
                : connState === 'RECONNECTING'
                  ? 'bg-[#fef6e7] border-[#f2d49b] text-[#9b6206]'
                  : 'bg-[#fef2f2] border-[#fecaca] text-[#991b1b]'
            }`}
          >
            {connState === 'CONNECTED' ? (
              <Wifi className="w-3 h-3" />
            ) : (
              <WifiOff className="w-3 h-3" />
            )}
            {connState === 'CONNECTED'
              ? 'Connected'
              : connState === 'RECONNECTING'
                ? 'Reconnecting'
                : 'Disconnected'}
          </span>
        </div>
      </div>

      <div className="p-4 space-y-3.5">
        {/* Team-wise cheer bar */}
        {teamA && teamB && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <button
                type="button"
                onClick={() => setSelectedTeam(teamA.code)}
                className={`px-2.5 py-1 rounded-[3px] border font-semibold ui-transition ${
                  selectedTeam === teamA.code
                    ? 'bg-[#e8f6ef] border-[#0f8a4f] text-[#0c7542]'
                    : 'bg-white border-[#dce3ec] text-[#475569]'
                }`}
              >
                {teamA.shortName} · {cheersA}
              </button>
              <span className="text-[11px] text-[#64748b]">Team cheers</span>
              <button
                type="button"
                onClick={() => setSelectedTeam(teamB.code)}
                className={`px-2.5 py-1 rounded-[3px] border font-semibold ui-transition ${
                  selectedTeam === teamB.code
                    ? 'bg-[#fef6e7] border-[#b87508] text-[#9b6206]'
                    : 'bg-white border-[#dce3ec] text-[#475569]'
                }`}
              >
                {teamB.shortName} · {cheersB}
              </button>
            </div>
            <div className="h-2 w-full bg-[#e2e8f0] rounded-[2px] overflow-hidden flex">
              <div className="h-full bg-[#0f8a4f] transition-all duration-300" style={{ width: `${pctA}%` }} />
              <div className="h-full bg-[#b87508] transition-all duration-300" style={{ width: `${100 - pctA}%` }} />
            </div>
          </div>
        )}

        {/* Reactions grid */}
        <div className="flex flex-wrap items-center gap-2">
          {REACTIONS.map((item) => {
            const isActive = activeKey === item.key;
            return (
              <button
                key={item.key}
                type="button"
                disabled={!isAuthenticated}
                onClick={() => sendCheer(item.key)}
                aria-label={`Cheer with ${item.label}`}
                title={isAuthenticated ? `Cheer with ${item.label}` : 'Log in to cheer'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[20px] border text-[13px] font-medium ui-transition ${
                  isActive
                    ? 'bg-[#e8f6ef] border-[#0f8a4f] text-[#0c7542] scale-[1.04]'
                    : isAuthenticated
                      ? 'bg-white hover:bg-[#f8fafc] border-[#dce3ec] hover:border-[#0f8a4f]/60 text-[#0f1722]'
                      : 'bg-[#f8fafc] border-[#e2e8f0] text-[#64748b] opacity-80 cursor-not-allowed'
                }`}
              >
                <span className="text-[15px] leading-none" aria-hidden="true">
                  {item.emoji}
                </span>
                <span className="hidden sm:inline text-[12px] text-[#475569]">
                  {item.label}
                </span>
                <span className="font-mono text-[12px] font-semibold num-tabular text-[#0f1722]">
                  {counts[item.key]}
                </span>
              </button>
            );
          })}
        </div>

        {!isAuthenticated && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#eef2f6] text-[12px] text-[#475569]">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#64748b]" />
              Visitors can view live cheers — log in to cheer for your team.
            </span>
            <Link
              to="/login"
              className="px-3 py-1 rounded-[3px] bg-[#0f1a2b] hover:bg-[#192b46] text-white text-[11px] font-semibold ui-transition"
            >
              Log In
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
