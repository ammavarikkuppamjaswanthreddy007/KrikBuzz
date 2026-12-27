import { Link } from 'react-router-dom';
import { Flame, Lock, Trophy } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

/**
 * Fan Prediction Streak — displays the authenticated user's persisted SQLite
 * consecutive correct prediction streak, win/total record, and points.
 */
export function FanStreakBanner() {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated || !user) {
    return (
      <div className="bg-[#0f1a2b] text-white rounded-[4px] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 border border-[#1f314a]">
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-[4px] bg-[#2a200b] border border-[#5d4514] inline-flex items-center justify-center shrink-0">
            <Flame className="w-4 h-4 text-[#f4b942]" />
          </span>
          <div>
            <h3 className="text-[14px] font-bold">Track Your Fan Prediction Streak</h3>
            <p className="mt-0.5 text-[12px] text-[#9cb0c9]">
              Log in to persist predictions and track consecutive correct calls in SQLite.
            </p>
          </div>
        </div>
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[3px] bg-[#16a35e] hover:bg-[#1bb86b] text-white text-[12px] font-semibold ui-transition shrink-0"
        >
          <Lock className="w-3.5 h-3.5" />
          Login to Track
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-[#0f1a2b] text-white rounded-[4px] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-5 border border-[#1f314a]">
      <div className="flex items-center gap-3.5 min-w-0">
        <span className="w-11 h-11 rounded-[4px] bg-[#2a200b] border border-[#b87508]/70 inline-flex items-center justify-center shrink-0">
          <Flame className="w-5 h-5 text-[#f4b942]" />
        </span>
        <div className="min-w-0">
          <div className="text-[10px] font-mono uppercase tracking-[0.1em] text-[#9cb0c9]">
            Fan Prediction Streak · SQLite
          </div>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span className="font-display font-extrabold text-[28px] leading-none text-[#f4b942] num-tabular">
              {user.streak}W
            </span>
            <span className="text-[13px] text-[#c3d0e0] truncate">
              {user.streak > 0
                ? 'consecutive correct calls'
                : 'Make picks to start your streak'}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-6 font-mono num-tabular text-[13px]">
        <div>
          <span className="block text-[10px] uppercase text-[#8399b4]">Points</span>
          <span className="font-bold text-white">{user.points.toLocaleString()}</span>
        </div>
        <div>
          <span className="block text-[10px] uppercase text-[#8399b4]">Accuracy</span>
          <span className="font-bold text-[#2dd483]">{user.accuracy.toFixed(1)}%</span>
        </div>
        <div>
          <span className="block text-[10px] uppercase text-[#8399b4]">Record</span>
          <span className="font-bold text-white">
            {user.predictionsWon}/{user.predictionsTotal}
          </span>
        </div>
        <Link
          to="/leaderboard"
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] bg-[#1a2a42] hover:bg-[#233754] border border-[#2c4261] text-[12px] font-sans font-semibold text-white ui-transition"
        >
          <Trophy className="w-3.5 h-3.5 text-[#f4b942]" />
          Standings
        </Link>
      </div>
    </div>
  );
}
