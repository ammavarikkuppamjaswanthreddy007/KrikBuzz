import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ScrollToTop } from './components/common/ScrollToTop';
import { AppLayout } from './components/layout/AppLayout';
import { AuthProvider } from './contexts/AuthContext';
import { AuthPage } from './pages/AuthPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { HomePage } from './pages/HomePage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { MatchCentrePage } from './pages/MatchCentrePage';
import { MatchesPage } from './pages/MatchesPage';
import { NewsPage } from './pages/NewsPage';
import { PlayerProfilePage } from './pages/PlayerProfilePage';
import { PlayersPage } from './pages/PlayersPage';
import { PredictionsPage } from './pages/PredictionsPage';
import { ProfilePage } from './pages/ProfilePage';
import { RankingsPage } from './pages/RankingsPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { SeriesDetailPage } from './pages/SeriesDetailPage';
import { SeriesPage } from './pages/SeriesPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route
              path="/live"
              element={
                <MatchesPage
                  key="live"
                  initialStatus="LIVE"
                  title="Live Scores"
                  subtitle="Live scoreboards across international Tests, ODIs, and T20Is (SQLite DEMO dataset)."
                />
              }
            />
            <Route
              path="/matches"
              element={
                <MatchesPage
                  key="matches"
                  initialStatus="ALL"
                  title="Matches & Results"
                  subtitle="Browse active fixtures, upcoming schedules, and completed results by format."
                />
              }
            />
            {/* Friendly demo route + canonical /matches/:matchId & nested section routes */}
            <Route path="/matches/demo" element={<MatchCentrePage matchIdOverride="ind-vs-aus-2026" />} />
            <Route path="/matches/:matchId" element={<MatchCentrePage />} />
            <Route path="/matches/:matchId/scorecard" element={<MatchCentrePage initialTab="scorecard" />} />
            <Route path="/matches/:matchId/commentary" element={<MatchCentrePage initialTab="commentary" />} />
            <Route path="/matches/:matchId/statistics" element={<MatchCentrePage initialTab="stats" />} />
            <Route path="/matches/:matchId/stats" element={<MatchCentrePage initialTab="stats" />} />
            <Route path="/matches/:matchId/predictions" element={<MatchCentrePage initialTab="predictions" />} />

            {/* Preserved legacy /match/* routes so old bookmarks keep working */}
            <Route path="/match" element={<Navigate to="/matches/demo" replace />} />
            <Route path="/match/:matchId" element={<MatchCentrePage />} />

            <Route path="/players" element={<PlayersPage />} />
            <Route path="/players/:playerId" element={<PlayerProfilePage />} />
            <Route path="/series" element={<SeriesPage />} />
            <Route path="/series/:seriesId" element={<SeriesDetailPage />} />
            <Route path="/rankings" element={<RankingsPage />} />
            <Route path="/news" element={<NewsPage />} />
            <Route path="/predictions" element={<PredictionsPage />} />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/login" element={<AuthPage key="login" initialMode="signin" />} />
            <Route path="/signup" element={<AuthPage key="signup" initialMode="signup" />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/auth" element={<Navigate to="/login" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
