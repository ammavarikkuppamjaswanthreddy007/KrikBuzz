# KRIKBUZZ LIVE

**Every Ball. Every Moment. Every Fan.**

A full-stack cricket intelligence & live score platform combining real international & IPL cricket coverage (**SportScore** free public API), simulated real-time match engine (**Socket.IO**), grounded AI assistance (**JARVIS AI** powered by **Google Gemini**), **Match Winning Probability**, **Gmail SMTP 6-digit OTP Forgot Password**, and an interactive fan arena backed by **SQLite + Prisma**.

---

## 1. Key Features

- **Live Real Cricket Coverage (Default Mode):** Real international Test, ODI, T20I, and IPL fixtures via SportScore with server-side caching, automatic background updates, and Socket.IO broadcasts.
- **Dedicated Demo Mode (`?mode=demo`):** Clearly labeled simulated live cricket engine (`ind-vs-aus-2026`) progressing every 3 seconds with ball-by-ball commentary, legal/wide/no-ball tracking, missed-delivery replay, and match-completion celebration.
- **Match Centre (All Formats):** Full scoreboard, aligned batting & bowling tables, innings-based scorecards, commentary, momentum & worm charts, predictions, match-specific leaderboard, and moderated Fan Chat.
- **Match Winning Probability:** Unified probability engine shared across the Homepage, Match Centre (Overview & Scorecard), and Predictions page supporting Test (including Draw %), ODI, T20/T20I, and IPL.
- **JARVIS AI Assistant:** Floating glowing assistant orb with a custom 3D cricket-bat emblem connected to Google Gemini (`gemini-3.5-flash-lite`) via backend endpoints (`/api/ai/chat`, `/api/ai/predict`, `/api/ai/situation-commentary`).
- **Cricket Directory & Hubs:** Player Stats (`120+` players & Top 10 leaders), individual Player Profiles, Series & Tournaments, Rankings (labeled DEMO), and Top Stories (honest fallback when `NEWS_API_KEY` is unset).
- **Authentication & Recovery:** Signup, Login (`bcryptjs` + JWT), Profile, and **Gmail SMTP 6-digit OTP Forgot Password** (HMAC-SHA256 hashed OTP, 5-minute expiry, attempt limits, single-use, `HttpOnly` recovery cookie, **Continue to Login** or **Change Password** options).
- **Premium Visual Identity:** Royal Black (Dark Mode) & Royal Platinum (Light Mode) themes, **Barlow Condensed** motorsport-inspired headings, **Cinzel Decorative + PT Serif** homepage tagline, photorealistic trophy & night-stadium hero visuals, and a custom rotating **3D cricket-ball cursor** with electric-blue trail and click burst (desktop fine-pointer devices).

---

## 2. Technologies Used

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript 5.8, Vite 6, Tailwind CSS 4, React Router 7, Socket.IO Client 4, Lucide React |
| **Backend** | Node.js, Express 4, TypeScript 5.8, Socket.IO 4, `@google/genai` (Gemini), `nodemailer` (Gmail SMTP), `bcryptjs`, `jsonwebtoken`, `dotenv`, `cors` |
| **Database** | SQLite with Prisma ORM 6 |
| **External APIs** | SportScore Public Cricket API (free), Google Gemini API (server-side only), Gmail SMTP (`smtp.gmail.com:587`), optional NewsAPI |

---

## 3. Complete Project Folder Structure

```text
krikbuzz-live/
├── .env.example                       # Frontend env template (VITE_API_BASE_URL)
├── .gitignore                         # Excludes node_modules, dist, .env, *.db*
├── index.html                         # Fonts (Barlow Condensed, Cinzel Decorative, PT Serif, Inter, JetBrains Mono)
├── package.json                       # Frontend dependencies & scripts
├── package-lock.json                  # Frontend lockfile
├── tsconfig.json / tsconfig.*.json    # TypeScript configurations
├── vite.config.ts                     # Vite dev/build config
├── public/assets/
│   ├── trophy-aura-hero.jpg           # Dark Mode hero artwork
│   └── stadium-light-hero.jpg         # Light Mode hero artwork
├── src/
│   ├── main.tsx                       # App entry point
│   ├── App.tsx                        # React Router routes
│   ├── index.css                      # Themes, glass surfaces, typography, cursor hiding
│   ├── config/api.ts                  # API_BASE_URL & timeout
│   ├── contexts/AuthContext.tsx       # JWT session state
│   ├── hooks/                         # useMatches, etc.
│   ├── realtime/socketClient.ts       # Socket.IO client singleton
│   ├── services/                      # apiClient, authService, aiService, matchService, cricketHubService, predictionService, matchAiEngine
│   ├── types/cricket.ts               # Shared frontend cricket TypeScript interfaces
│   ├── utils/                         # winProbability, timeDisplay, matchCelebration
│   ├── data/                          # Static demo seed helpers
│   ├── components/
│   │   ├── brand/                     # BrandLogo, CricketBatIcon (JARVIS AI)
│   │   ├── common/                    # CricketBallCursor, FloatingAiAssistant, PageLoader, PlayerLink, StateFeedback, StatusBadge, TeamBadge
│   │   ├── layout/                    # AppLayout, SiteHeader, SiteFooter
│   │   ├── match/                     # MatchCard, WinProbabilityBar, FanChatPanel, FanZoneCard, FanStreakBanner, LeaderboardTable, PredictionCard, RunWormChart, AskMatchAiPanel
│   │   └── match-centre/              # ScorecardView, CommentaryView, MatchStatsView, MomentumTracker, MatchHighlights, MatchPulse, MatchWinCelebration, AiMatchAnalysisCard, CentralDeliveryEvent, UpcomingMatchPreview, NextOverPredictor, FanCheeringPanel
│   └── pages/                         # Home, Matches, MatchCentre, Players, PlayerProfile, Series, SeriesDetail, Rankings, News, Predictions, Leaderboard, Profile, Auth, ForgotPassword, ResetPassword
└── backend/
    ├── .env.example                   # Complete backend env template
    ├── package.json                   # Backend dependencies & scripts
    ├── package-lock.json              # Backend lockfile
    ├── tsconfig.json                  # Backend TypeScript config
    ├── prisma/
    │   ├── schema.prisma              # 9 SQLite models (User, PasswordResetToken, PasswordResetOtp, Match, Innings, BallEvent, OverPrediction, Prediction, ChatMessage)
    │   ├── migrations/                # Initial Prisma SQL migrations
    │   └── seed.ts                    # Idempotent seed script for demo fixtures, users, predictions & chat
    └── src/
        ├── app.ts                     # Express setup, CORS, JSON parser, error handlers
        ├── server.ts                  # HTTP + Socket.IO server & live match engine bootstrap
        ├── config/env.ts              # Safe .env loader relative to backend/
        ├── database/prisma.ts         # PrismaClient singleton & health probe
        ├── middleware/                # authMiddleware (JWT/RBAC), validateAuth, errorHandler
        ├── realtime/socketServer.ts   # Socket.IO room join, replay, broadcast & reactions
        ├── routes/                    # /api/health, /api/matches, /api/live-cricket, /api/auth, /api/predictions, /api/ai, cricket hub routes
        ├── controllers/               # Route controllers
        ├── services/                  # authService, emailService (Gmail SMTP), geminiService, sportScoreService, liveMatchEngine, matchService, fanArenaService, chatModeration, cricketHubService, predictionService
        ├── data/demoMatches.ts        # Demo match fixtures
        ├── types/                     # Backend TypeScript types
        └── tests/realtime.test.ts     # Automated unit + Socket.IO integration tests
```

---

## 4. Prerequisites

- **Node.js** `v18+` (recommended `v20+` or `v22+`)
- **npm** `v9+`
- **Git**
- Optional free API credentials:
  - **Google Gemini API Key** (free tier via Google AI Studio) for JARVIS AI
  - **Gmail + Google App Password** (16-char App Password, 2-Step Verification enabled) for OTP password recovery
  - **NewsAPI Key** (optional) for `/news`

---

## 5. Clone the Repository

```bash
git clone https://github.com/ammavarikkuppamjaswanthreddy007/KrikBuzz.git
cd KrikBuzz
```

---

## 6. Install Dependencies

Open **two terminals** (one for backend, one for frontend), or install sequentially:

```bash
# 1. Install frontend dependencies (from project root)
npm install

# 2. Install backend dependencies
cd backend
npm install
```

---

## 7. Configure Environment Variables

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and fill in your values:

```bash
cd backend
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item backend\.env.example backend\.env
```

| Variable | Required | Default / Example | Purpose |
| --- | --- | --- | --- |
| `NODE_ENV` | Yes | `development` | Runtime mode |
| `PORT` | Yes | `4000` | Express + Socket.IO port |
| `DATABASE_URL` | Yes | `"file:./dev.db"` | SQLite DB path (relative to `backend/prisma/`) |
| `CORS_ORIGINS` | Yes | `http://localhost:5173,http://127.0.0.1:5173` | Allowed frontend origins |
| `JWT_SECRET` | Yes (prod) | Strong random 32+ char string | Signs JWTs & OTP HMAC hashes |
| `JWT_EXPIRES_IN` | Optional | `7d` | JWT expiration |
| `GEMINI_API_KEY` | For JARVIS AI | Obtain from [Google AI Studio](https://aistudio.google.com/apikey) | Server-side Gemini key (never put in frontend!) |
| `GEMINI_MODEL` | Optional | `gemini-3.5-flash-lite` | Free-tier Gemini model |
| `GMAIL_USER` | For OTP email | `your_gmail_address@gmail.com` | Gmail sender account (`smtp.gmail.com:587`) |
| `GMAIL_APP_PASSWORD` | For OTP email | 16-char [Google App Password](https://myaccount.google.com/apppasswords) | NOT your normal Gmail password |
| `APP_BASE_URL` | Optional | `http://localhost:5173` | Base frontend URL for reset links |
| `SMTP_HOST` / `PORT` / `SECURE` / `USER` / `PASS` / `FROM` | Optional | Empty | Generic SMTP fallback if Gmail keys are blank |
| `NEWS_API_KEY` | Optional | Empty | Enables `/api/news` (shows honest fallback if blank) |
| `CRICKETDATA_API_KEY` / `CRICKETDATA_DAILY_LIMIT` | Optional | Empty / `90` | Optional fallback cricket provider |

> **SportScore API** requires **no API key** for its free public widget endpoint used by the backend.

### Frontend (`.env` — Optional)

```bash
# From project root (optional — defaults to http://localhost:4000)
cp .env.example .env
```

```env
VITE_API_BASE_URL=http://localhost:4000
```

---

## 8. Initialize the SQLite Database

From inside `backend/`:

```bash
cd backend
npx prisma generate
npx prisma db push
npm run prisma:seed
```

> Use `npx prisma db push` (not only `migrate deploy`) so **all 9 models**—including `PasswordResetToken` and `PasswordResetOtp`—are created cleanly on a fresh clone.

---

## 9. Run the Complete Application

Use **two separate terminals**:

### Terminal 1 — Start Backend (`http://localhost:4000`)

```bash
cd backend
npm run dev
```

*(Production mode: `npm run build && npm start`)*

### Terminal 2 — Start Frontend (`http://localhost:5173`)

```bash
# From project root
npm run dev
```

*(Production build check: `npm run build`)*

Open **http://localhost:5173** (or **http://127.0.0.1:5173**) in your browser.

---

## 10. Automated Checks & Builds

```bash
# Frontend TypeScript + Vite production build
npm run build

# Backend TypeScript build
cd backend
npm run build

# Real-time unit + Socket.IO integration tests (5 suites)
cd backend
npm run test:realtime
```

---

## 11. Main Routes

- `/` — Homepage (Hero, Live SportScore Matches, Live Match Winning Probability, Upcoming, Completed, Player Highlights)
- `/matches` & `/live` — Filterable & searchable match listing (`REAL API` default; `?mode=demo` for simulated mode)
- `/matches/:matchId` — Dedicated Match Centre (`Overview`, `Scorecard`, `Commentary`, `Statistics`, `Predictions`, `Fan Leaderboard`, `Fan Zone & Chat`)
- `/players` & `/players/:playerId` — Player Stats directory, Top 10 Batters/Bowlers, and profiles
- `/series` & `/series/:seriesId` — Series & Tournaments
- `/rankings` — Team & Player Rankings (`DEMO · Not Official ICC`)
- `/news` — Top Stories (requires optional `NEWS_API_KEY`)
- `/predictions` & `/leaderboard` — Structured fan predictions & standings
- `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/profile` — Authentication & Gmail OTP account recovery

---

## 12. Key API Endpoints

- **Health:** `GET /api/health`
- **Real Cricket (SportScore):** `GET /api/live-cricket/matches`, `GET /api/live-cricket/matches/:id`
- **Demo Matches (SQLite):** `GET /api/matches`, `GET /api/matches/:id`, `PATCH /api/matches/:id` (`ADMIN` JWT)
- **Cricket Hub:** `GET /api/players`, `GET /api/series`, `GET /api/rankings`, `GET /api/news`, `GET /api/leaderboard`
- **Auth & OTP Recovery:** `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me`, `GET/PATCH /api/auth/profile`, `GET /api/auth/email-status`, `POST /api/auth/forgot-password/request-otp`, `POST /api/auth/forgot-password/resend-otp`, `POST /api/auth/forgot-password/verify-otp`, `GET /api/auth/forgot-password/recovery-status`, `POST /api/auth/forgot-password/change-password`, `POST /api/auth/forgot-password/cancel-recovery`
- **Predictions & Fan Chat:** `GET/POST /api/matches/:id/predictions`, `GET/POST /api/matches/:id/over-predictions`, `GET/POST /api/matches/:id/chat`, `GET /api/matches/:id/leaderboard`
- **JARVIS AI (Gemini):** `GET /api/ai/status`, `POST /api/ai/chat`, `POST /api/ai/predict`, `POST /api/ai/situation-commentary`, `POST /api/matches/:id/balls/:ballId/ai-commentary`

---

## 13. Troubleshooting

- **`Unable to reach the Krikbuzz Live API at http://localhost:4000`:** Ensure Terminal 1 (`cd backend && npm run dev`) is running and no other app occupies port `4000`.
- **JARVIS AI says `GEMINI_API_KEY` not configured:** Add a valid key to `backend/.env` and restart the backend server.
- **OTP email returns `503 EMAIL_NOT_CONFIGURED`:** Add `GMAIL_USER` and a 16-character **Google App Password** to `backend/.env` (with 2-Step Verification enabled on Gmail) and restart the backend.
- **Prisma `Environment variable not found: DATABASE_URL`:** Run Prisma commands from inside `backend/` after creating `backend/.env`.
- **`EPERM` during `prisma generate` on Windows:** Stop the running backend server first, run `npx prisma generate`, then restart `npm run dev`.
- **CORS error on frontend:** Ensure the frontend URL (`http://localhost:5173` or `http://127.0.0.1:5173`) is listed in `CORS_ORIGINS` inside `backend/.env`.

---

## 14. Honest Data & Scope Notes

- **Real vs. Demo Data:** Live scores on `/` and `/matches` come from the free **SportScore** public API (`Cricket data: SportScore`). Simulated fixtures, commentary, and the 3-second Socket.IO engine (`ind-vs-aus-2026`) are kept separate and labeled **DEMO / SIMULATED**.
- **Security:** Never commit `.env` or `.db` files. Only placeholder templates (`.env.example`) are tracked in Git.
- **Optional Integrations:** `/news` requires a user-supplied `NEWS_API_KEY`. Official live ICC rankings require a licensed feed; Rankings are seeded DEMO data labeled `Not Official ICC`.
