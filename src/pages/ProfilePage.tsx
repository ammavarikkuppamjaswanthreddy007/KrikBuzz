import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Flame,
  LogOut,
  MessageSquare,
  Save,
  Target,
  Trophy,
} from 'lucide-react';
import { CricketBallLoader } from '../components/common/PageLoader';
import { PlayerAvatar } from '../components/common/PlayerAvatar';
import { TeamBadge } from '../components/common/TeamBadge';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest, type ApiEnvelope } from '../services/apiClient';

interface ProfileResponse {
  user: {
    id: string;
    name: string;
    handle: string;
    email: string;
    role: string;
    favoriteTeamCode: string;
    points: number;
    accuracy: number;
    streak: number;
    predictionsWon: number;
    predictionsTotal: number;
    badge?: string | null;
    createdAt: string;
  };
  leaderboardRank: number;
  predictions: {
    id: string;
    matchId: string;
    question: string;
    category: string;
    selectedLabel: string;
    pointsReward: number;
    status: string;
    createdAt: string;
  }[];
  overPredictions: {
    id: string;
    matchId: string;
    overNumber: number;
    bucket: string;
    actualRuns: number | null;
    actualBucket: string | null;
    pointsAwarded: number | null;
    status: string;
    createdAt: string;
  }[];
  chatMessages: {
    id: string;
    matchId: string;
    text: string;
    timestamp: string;
    createdAt: string;
  }[];
}

const TEAM_CODES = ['IND', 'AUS', 'ENG', 'RSA', 'NZ', 'PAK', 'SL', 'BAN', 'WI', 'AFG'];

function formatStatusLabel(status: string): { label: string; cls: string } {
  const s = status.toUpperCase();
  if (s === 'WON' || s === 'EXACT') {
    return { label: 'Correct', cls: 'bg-[#e8f6ef] text-[#0c7542]' };
  }
  if (s === 'ADJACENT') {
    return { label: 'Close (+3)', cls: 'bg-[#fef6e7] text-[#9b6206]' };
  }
  if (s === 'LOST' || s === 'MISS') {
    return { label: 'Incorrect', cls: 'bg-[#fef2f2] text-[#991b1b]' };
  }
  if (s === 'LOCKED' || s === 'CLOSED') {
    return { label: 'Closed', cls: 'bg-[#eef2f6] text-[#475569]' };
  }
  return { label: 'Pending', cls: 'bg-[#eef2f6] text-[#334155]' };
}

export function ProfilePage() {
  const { isAuthenticated, token, logout, refreshProfile } = useAuth();
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editName, setEditName] = useState('');
  const [editTeam, setEditTeam] = useState('IND');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiRequest<ApiEnvelope<ProfileResponse>>('/api/auth/profile', { token })
      .then((res) => {
        if (cancelled) return;
        setProfile(res.data);
        setEditName(res.data.user.name);
        setEditTeam(res.data.user.favoriteTeamCode);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load your profile.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, token]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      const res = await apiRequest<ApiEnvelope<{ user: ProfileResponse['user'] }>>(
        '/api/auth/profile',
        {
          method: 'PATCH',
          token,
          body: { name: editName.trim(), favoriteTeamCode: editTeam },
        }
      );
      setProfile((prev) => (prev ? { ...prev, user: res.data.user } : prev));
      setSaveMsg({ type: 'success', text: 'Profile updated successfully.' });
      void refreshProfile();
    } catch (err) {
      setSaveMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save profile changes.',
      });
    } finally {
      setSaving(false);
    }
  }

  if (!isAuthenticated) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-[24px] font-bold text-[#0f1722]">Sign in to view your Profile</h1>
        <p className="text-[14px] text-[#64748b]">
          Track your prediction history, accuracy, leaderboard position, and matchday chat activity.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link to="/login" className="px-5 py-2.5 rounded-[4px] bg-[#0f1a2b] text-white text-[13px] font-semibold">
            Log In
          </Link>
          <Link to="/signup" className="px-5 py-2.5 rounded-[4px] bg-[#0f8a4f] text-white text-[13px] font-semibold">
            Create Account
          </Link>
        </div>
      </div>
    );
  }

  if (loading) return <CricketBallLoader label="Loading your profile..." />;

  if (error || !profile) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12 text-center space-y-3">
        <p className="text-[14px] text-[#991b1b]">{error ?? 'Profile unavailable.'}</p>
        <Link to="/" className="text-[13px] font-semibold text-[#0f8a4f] hover:underline">
          Back to Home
        </Link>
      </div>
    );
  }

  const { user, leaderboardRank, predictions, overPredictions, chatMessages } = profile;

  return (
    <div>
      <section className="glass-dark text-white border-b">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <PlayerAvatar name={user.name} teamCode={user.favoriteTeamCode} size="lg" />
            <div>
              <h1 className="text-[26px] sm:text-[30px] font-bold leading-tight text-white">
                {user.name}
              </h1>
              <p className="text-[13.5px] text-[#a8b8cd]">
                @{user.handle} · {user.role === 'ADMIN' ? 'Administrator' : 'Cricket Fan'} · Joined{' '}
                {new Date(user.createdAt).toLocaleDateString()}
              </p>
              <div className="mt-2 inline-flex items-center gap-2 text-[12px] text-[#cbd5e1]">
                <TeamBadge
                  team={{
                    id: user.favoriteTeamCode,
                    name: user.favoriteTeamCode,
                    shortName: user.favoriteTeamCode,
                    code: user.favoriteTeamCode,
                    accentHex: '#0f8a4f',
                  }}
                  size="sm"
                  onDark
                />
                <span>Supports {user.favoriteTeamCode}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[4px] bg-white/10 hover:bg-white/15 border border-white/15 text-[13px] font-medium text-white ui-transition"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </section>

      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Account stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="glass-light rounded-[6px] p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-[12px] text-[#64748b]">
              <Trophy className="w-4 h-4 text-[#b87508]" />
              Leaderboard Rank
            </div>
            <div className="text-[24px] font-bold text-[#0f1722] num-tabular">#{leaderboardRank}</div>
          </div>
          <div className="glass-light rounded-[6px] p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-[12px] text-[#64748b]">
              <Target className="w-4 h-4 text-[#0f8a4f]" />
              Points
            </div>
            <div className="text-[24px] font-bold text-[#0f8a4f] num-tabular">
              {user.points.toLocaleString()}
            </div>
          </div>
          <div className="glass-light rounded-[6px] p-4 space-y-1">
            <div className="text-[12px] text-[#64748b]">Prediction Accuracy</div>
            <div className="text-[24px] font-bold text-[#0f1722] num-tabular">
              {user.accuracy.toFixed(1)}%
            </div>
          </div>
          <div className="glass-light rounded-[6px] p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-[12px] text-[#64748b]">
              <Flame className="w-4 h-4 text-[#b87508]" />
              Active Streak
            </div>
            <div className="text-[24px] font-bold text-[#0f1722] num-tabular">{user.streak}W</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Edit basic profile info */}
          <form onSubmit={handleSave} className="lg:col-span-4 glass-light rounded-[6px] p-5 space-y-4">
            <h2 className="text-[15px] font-bold text-[#0f1722]">Account Settings</h2>
            <div className="space-y-1">
              <label className="block text-[12px] font-medium text-[#475569]">Display Name</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                minLength={2}
                maxLength={60}
                className="w-full px-3 py-2 rounded-[4px] bg-white border border-[#cbd5e1] focus:border-[#0f8a4f] text-[13.5px] text-[#0f1722] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[12px] font-medium text-[#475569]">Email (private)</label>
              <input
                type="email"
                value={user.email}
                disabled
                className="w-full px-3 py-2 rounded-[4px] bg-[#f1f5f9] border border-[#e2e8f0] text-[13.5px] text-[#64748b]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[12px] font-medium text-[#475569]">Favorite Team</label>
              <select
                value={editTeam}
                onChange={(e) => setEditTeam(e.target.value)}
                className="w-full px-3 py-2 rounded-[4px] bg-white border border-[#cbd5e1] focus:border-[#0f8a4f] text-[13.5px] text-[#0f1722] focus:outline-none"
              >
                {TEAM_CODES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>

            {saveMsg && (
              <div
                className={`p-2.5 rounded-[4px] text-[12px] flex items-center gap-2 ${
                  saveMsg.type === 'success'
                    ? 'bg-[#e8f6ef] text-[#0c7542] border border-[#b6e3cb]'
                    : 'bg-[#fef2f2] text-[#991b1b] border border-[#fecaca]'
                }`}
              >
                {saveMsg.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{saveMsg.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[4px] bg-[#0f8a4f] hover:bg-[#0c7542] disabled:opacity-60 text-white text-[13px] font-semibold ui-transition"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </form>

          {/* Prediction & Chat Activity */}
          <div className="lg:col-span-8 space-y-6">
            <div className="glass-light rounded-[6px] overflow-hidden">
              <div className="px-5 py-3 bg-[#0f1a2b] text-white text-[14px] font-bold">
                Prediction History
              </div>
              {predictions.length === 0 && overPredictions.length === 0 ? (
                <div className="p-6 text-[13px] text-[#64748b]">
                  No predictions yet. Visit{' '}
                  <Link to="/predictions" className="text-[#0f8a4f] font-semibold hover:underline">
                    Predictions
                  </Link>{' '}
                  to make your first pick.
                </div>
              ) : (
                <div className="divide-y divide-[#eef2f6] text-[13px]">
                  {overPredictions.map((op) => {
                    const badge = formatStatusLabel(op.status);
                    return (
                      <div key={op.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-[#0f1722]">
                            Over {op.overNumber} Run Bucket:{' '}
                            <span className="font-mono text-[#0f8a4f]">{op.bucket}</span>
                          </div>
                          <Link
                            to={`/matches/${op.matchId}`}
                            className="text-[12px] text-[#64748b] hover:text-[#0f8a4f] hover:underline"
                          >
                            {op.matchId}
                            {op.actualRuns !== null ? ` · Actual: ${op.actualRuns} runs` : ''}
                          </Link>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-[3px] text-[11px] font-semibold ${badge.cls}`}>
                          {badge.label}
                          {op.pointsAwarded !== null ? ` · +${op.pointsAwarded} pts` : ''}
                        </span>
                      </div>
                    );
                  })}
                  {predictions.map((p) => {
                    const badge = formatStatusLabel(p.status);
                    return (
                      <div key={p.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-[#0f1722]">{p.question}</div>
                          <div className="text-[12px] text-[#64748b]">
                            Your pick: <strong className="text-[#0f1722]">{p.selectedLabel}</strong>
                          </div>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-[3px] text-[11px] font-semibold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="glass-light rounded-[6px] overflow-hidden">
              <div className="px-5 py-3 bg-[#f8fafc] border-b border-[#e2e8f0] flex items-center gap-2 text-[14px] font-bold text-[#0f1722]">
                <MessageSquare className="w-4 h-4 text-[#0f8a4f]" />
                Recent Fan Chat Activity
              </div>
              {chatMessages.length === 0 ? (
                <div className="p-6 text-[13px] text-[#64748b]">
                  You have not posted any matchday chat messages yet.
                </div>
              ) : (
                <ul className="divide-y divide-[#eef2f6] text-[13px]">
                  {chatMessages.map((msg) => (
                    <li key={msg.id} className="px-5 py-3 space-y-1">
                      <p className="text-[#0f1722]">{msg.text}</p>
                      <div className="flex items-center gap-2 text-[11.5px] text-[#64748b]">
                        <Link
                          to={`/matches/${msg.matchId}?tab=chat`}
                          className="text-[#0f8a4f] hover:underline"
                        >
                          {msg.matchId}
                        </Link>
                        <span>· {msg.timestamp}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
