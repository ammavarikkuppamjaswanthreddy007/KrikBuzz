-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "handle" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'FAN',
    "favoriteTeamCode" TEXT NOT NULL DEFAULT 'IND',
    "points" INTEGER NOT NULL DEFAULT 0,
    "accuracy" REAL NOT NULL DEFAULT 0,
    "streak" INTEGER NOT NULL DEFAULT 0,
    "predictionsWon" INTEGER NOT NULL DEFAULT 0,
    "predictionsTotal" INTEGER NOT NULL DEFAULT 0,
    "badge" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Match" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "series" TEXT NOT NULL,
    "matchNumber" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "venue" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "dateLabel" TEXT NOT NULL,
    "startTimeLocal" TEXT NOT NULL,
    "toss" TEXT,
    "umpiresJson" TEXT,
    "referee" TEXT,
    "statusNote" TEXT NOT NULL,
    "detailedSituation" TEXT,
    "target" INTEGER,
    "currentRunRate" REAL,
    "requiredRunRate" REAL,
    "runsNeeded" INTEGER,
    "ballsRemaining" INTEGER,
    "teamAId" TEXT NOT NULL,
    "teamAName" TEXT NOT NULL,
    "teamAShortName" TEXT NOT NULL,
    "teamACode" TEXT NOT NULL,
    "teamAAccentHex" TEXT NOT NULL,
    "teamARanking" INTEGER,
    "teamACaptain" TEXT,
    "teamBId" TEXT NOT NULL,
    "teamBName" TEXT NOT NULL,
    "teamBShortName" TEXT NOT NULL,
    "teamBCode" TEXT NOT NULL,
    "teamBAccentHex" TEXT NOT NULL,
    "teamBRanking" INTEGER,
    "teamBCaptain" TEXT,
    "activeInningsIndex" INTEGER,
    "playerOfTheMatch" TEXT,
    "resultMargin" TEXT,
    "currentCreaseJson" TEXT,
    "scorecardsJson" TEXT,
    "statsJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Innings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "matchId" TEXT NOT NULL,
    "inningsNumber" INTEGER NOT NULL,
    "battingTeamId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "runs" INTEGER NOT NULL,
    "wickets" INTEGER NOT NULL,
    "overs" TEXT NOT NULL,
    "runRate" REAL NOT NULL,
    "declared" BOOLEAN NOT NULL DEFAULT false,
    "allOut" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "Innings_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BallEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "matchId" TEXT NOT NULL,
    "overLabel" TEXT NOT NULL,
    "overNumber" INTEGER NOT NULL,
    "ballNumber" INTEGER NOT NULL,
    "bowler" TEXT NOT NULL,
    "batter" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "runs" INTEGER NOT NULL,
    "isWicket" BOOLEAN NOT NULL DEFAULT false,
    "isBoundary" BOOLEAN NOT NULL DEFAULT false,
    "isMilestone" BOOLEAN NOT NULL DEFAULT false,
    "headline" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "timestamp" TEXT NOT NULL,
    "winProbShift" TEXT,
    CONSTRAINT "BallEvent_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Prediction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "matchId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "pollId" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "selectedOptionId" TEXT NOT NULL,
    "selectedLabel" TEXT NOT NULL,
    "pointsReward" INTEGER NOT NULL DEFAULT 150,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "isCorrect" BOOLEAN,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Prediction_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Prediction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ChatMessage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "matchId" TEXT NOT NULL,
    "userId" TEXT,
    "author" TEXT NOT NULL,
    "teamCode" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "isAnalyst" BOOLEAN NOT NULL DEFAULT false,
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "reactions" INTEGER NOT NULL DEFAULT 0,
    "timestamp" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ChatMessage_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ChatMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_handle_key" ON "User"("handle");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_points_idx" ON "User"("points");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE UNIQUE INDEX "Match_slug_key" ON "Match"("slug");

-- CreateIndex
CREATE INDEX "Match_status_idx" ON "Match"("status");

-- CreateIndex
CREATE INDEX "Match_format_idx" ON "Match"("format");

-- CreateIndex
CREATE INDEX "Innings_matchId_idx" ON "Innings"("matchId");

-- CreateIndex
CREATE UNIQUE INDEX "Innings_matchId_inningsNumber_key" ON "Innings"("matchId", "inningsNumber");

-- CreateIndex
CREATE INDEX "BallEvent_matchId_overNumber_ballNumber_idx" ON "BallEvent"("matchId", "overNumber", "ballNumber");

-- CreateIndex
CREATE INDEX "Prediction_matchId_pollId_idx" ON "Prediction"("matchId", "pollId");

-- CreateIndex
CREATE INDEX "Prediction_userId_idx" ON "Prediction"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Prediction_userId_matchId_pollId_key" ON "Prediction"("userId", "matchId", "pollId");

-- CreateIndex
CREATE INDEX "ChatMessage_matchId_createdAt_idx" ON "ChatMessage"("matchId", "createdAt");
