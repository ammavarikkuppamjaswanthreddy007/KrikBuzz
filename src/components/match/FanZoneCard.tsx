import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Heart, Lock, ThumbsUp, Trophy } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getRealtimeSocket } from '../../realtime/socketClient';
import type { TeamInfo } from '../../types/cricket';
import { TeamBadge } from '../common/TeamBadge';

interface FanZoneCardProps {
  matchId: string;
  teamA: TeamInfo;
  teamB: TeamInfo;
}

const REACTION_BUTTONS = [
  { key: 'clap', label: 'Applause', icon: ThumbsUp },
  { key: 'fire', label: 'On Fire', icon: Flame },
  { key: 'heart', label: 'Love It', icon: Heart },
  { key: 'celebration', label: 'Celebrate', icon: Trophy },
] as const;

/**
 * Compact live Fan Zone connected to Socket.IO reaction rooms.
 * - Visitors can view live counts; logged-in users can send cheers/reactions.
 * - Zero fake baseline counts — starts cleanly at real server counts.
 */
export function FanZoneCard({ matchId, teamA, teamB }: FanZoneCardProps) {
  const { isAuthenticated, token } = useAuth();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [teamCheers, setTeamCheers] = useState<Record<string, number>>({});
  const [activeToggles, setActiveToggles] = useState<Record<string, boolean>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setCounts({});
    setTeamCheers({});
    setActiveToggles({});
    setErrorMsg(null);

    const socket = getRealtimeSocket();
    const join = () => socket.emit('match:join', { matchId });
    const onSnapshot = (p: { matchId: string; counts: Record<string, number>; teamCheers: Record<string, number> }) => {
      if (p.matchId !== matchId) return;
      setCounts(p.counts ?? {});
      setTeamCheers(p.teamCheers ?? {});
    };
    const onUpdate = (p: { matchId: string; counts: Record<string, number>; teamCheers: Record<string, number> }) => {
      if (p.matchId !== matchId) return;
      setCounts(p.counts ?? {});
      setTeamCheers(p.teamCheers ?? {});
    };
    const onSelf = (p: { matchId: string; toggleKey: string; active: boolean }) => {
      if (p.matchId !== matchId) return;
      setActiveToggles((prev) => ({ ...prev, [p.toggleKey]: p.active }));
    };
    const onErr = (p: { message?: string }) => {
      if (p.message) setErrorMsg(p.message);
    };

    if (socket.connected) join();
    socket.on('connect', join);
    socket.on('reaction:snapshot', onSnapshot);
    socket.on('reaction:update', onUpdate);
    socket.on('reaction:self', onSelf);
    socket.on('reaction:error', onErr);

    return () => {
      socket.off('connect', join);
      socket.off('reaction:snapshot', onSnapshot);
      socket.off('reaction:update', onUpdate);
      socket.off('reaction:self', onSelf);
      socket.off('reaction:error', onErr);
    };
  }, [matchId]);

  function sendCheer(reaction: string, teamCode?: string) {
    setErrorMsg(null);
    if (!isAuthenticated || !token) {
      setErrorMsg('Please log in to cheer or react.');
      return;
    }
    const socket = getRealtimeSocket();
    socket.emit('reaction:send', {
      matchId,
      reaction,
      teamCode,
      token,
    });
  }

  const cheersA = teamCheers[teamA.code.toUpperCase()] ?? 0;
  const cheersB = teamCheers[teamB.code.toUpperCase()] ?? 0;
  const totalTeamCheers = cheersA + cheersB;
  const pctA = totalTeamCheers > 0 ? Math.round((cheersA / totalTeamCheers) * 100) : 50;

  return (
    <div className="glass-light rounded-[6px] p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[13.5px] font-bold text-[#0f1722] leading-none">
            Fan Zone · Live Cheers
          </h3>
          <p className="mt-1 text-[11px] text-[#64748b]">
            Click again to toggle your reaction off · Real-time match-specific counts
          </p>
        </div>
        {!isAuthenticated && (
          <Link
            to="/login"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0f8a4f] hover:underline"
          >
            <Lock className="w-3 h-3" />
            Log in to react
          </Link>
        )}
      </div>

      {/* Team-wise cheering */}
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2.5">
          {[
            { team: teamA, count: cheersA },
            { team: teamB, count: cheersB },
          ].map(({ team, count }) => {
            const isSelected = Boolean(activeToggles[`team:${team.code.toUpperCase()}`]);
            return (
              <button
                key={team.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => sendCheer('celebration', team.code)}
                className={`px-3 py-2 rounded-[5px] border flex items-center justify-between gap-2 text-[12.5px] ui-transition ${
                  isSelected
                    ? 'bg-[#e8f6ef] border-[#0f8a4f] ring-1 ring-[#0f8a4f]/40'
                    : 'bg-white hover:bg-[#e8f6ef] border-[#dce3ec] hover:border-[#b6e3cb]'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <TeamBadge team={team} size="sm" />
                  <span className="font-semibold text-[#0f1722] truncate">{team.shortName}</span>
                </span>
                <span className="font-mono font-bold text-[#0f8a4f] num-tabular">{count}</span>
              </button>
            );
          })}
        </div>

        {totalTeamCheers > 0 && (
          <div className="h-2 w-full bg-[#e2e8f0] rounded-[2px] overflow-hidden flex">
            <div className="h-full bg-[#0f8a4f] transition-all duration-300" style={{ width: `${pctA}%` }} />
            <div className="h-full bg-[#64748b] transition-all duration-300" style={{ width: `${100 - pctA}%` }} />
          </div>
        )}
      </div>

      {/* Labeled reaction buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {REACTION_BUTTONS.map(({ key, label, icon: Icon }) => {
          const isSelected = Boolean(activeToggles[`rx:${key}`]);
          return (
            <button
              key={key}
              type="button"
              aria-label={label}
              aria-pressed={isSelected}
              onClick={() => sendCheer(key)}
              className={`px-2.5 py-2 rounded-[4px] border flex flex-col items-center gap-1 text-[11px] ui-transition ${
                isSelected
                  ? 'bg-[#e8f6ef] border-[#0f8a4f] text-[#0c7542] ring-1 ring-[#0f8a4f]/30'
                  : 'bg-[#f8fafc] hover:bg-[#e8f6ef] border-[#e2e8f0] hover:border-[#b6e3cb] text-[#334155]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 text-[#0f8a4f]" />
              <span className="font-medium leading-none">{label}</span>
              <span className="font-mono font-bold text-[#0f1722] num-tabular">
                {counts[key] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <p className="text-[11.5px] text-[#991b1b]">{errorMsg}</p>
      )}
    </div>
  );
}
