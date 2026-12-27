-- CreateTable
CREATE TABLE "OverPrediction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "matchId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "overNumber" INTEGER NOT NULL,
    "bucket" TEXT NOT NULL,
    "actualRuns" INTEGER,
    "actualBucket" TEXT,
    "pointsAwarded" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settledAt" DATETIME,
    CONSTRAINT "OverPrediction_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "OverPrediction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_BallEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "matchId" TEXT NOT NULL,
    "seq" INTEGER NOT NULL DEFAULT 0,
    "inningsNumber" INTEGER NOT NULL DEFAULT 2,
    "overLabel" TEXT NOT NULL,
    "overNumber" INTEGER NOT NULL,
    "ballNumber" INTEGER NOT NULL,
    "bowler" TEXT NOT NULL,
    "batter" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "runs" INTEGER NOT NULL,
    "batRuns" INTEGER NOT NULL DEFAULT 0,
    "extrasRuns" INTEGER NOT NULL DEFAULT 0,
    "isLegal" BOOLEAN NOT NULL DEFAULT true,
    "overCompleted" BOOLEAN NOT NULL DEFAULT false,
    "isWicket" BOOLEAN NOT NULL DEFAULT false,
    "isBoundary" BOOLEAN NOT NULL DEFAULT false,
    "isMilestone" BOOLEAN NOT NULL DEFAULT false,
    "headline" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "timestamp" TEXT NOT NULL,
    "winProbShift" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BallEvent_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_BallEvent" ("ballNumber", "batter", "bowler", "description", "headline", "id", "isBoundary", "isMilestone", "isWicket", "matchId", "outcome", "overLabel", "overNumber", "runs", "timestamp", "winProbShift") SELECT "ballNumber", "batter", "bowler", "description", "headline", "id", "isBoundary", "isMilestone", "isWicket", "matchId", "outcome", "overLabel", "overNumber", "runs", "timestamp", "winProbShift" FROM "BallEvent";
DROP TABLE "BallEvent";
ALTER TABLE "new_BallEvent" RENAME TO "BallEvent";
CREATE INDEX "BallEvent_matchId_seq_idx" ON "BallEvent"("matchId", "seq");
CREATE INDEX "BallEvent_matchId_overNumber_ballNumber_idx" ON "BallEvent"("matchId", "overNumber", "ballNumber");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "OverPrediction_matchId_overNumber_status_idx" ON "OverPrediction"("matchId", "overNumber", "status");

-- CreateIndex
CREATE INDEX "OverPrediction_userId_createdAt_idx" ON "OverPrediction"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "OverPrediction_userId_matchId_overNumber_key" ON "OverPrediction"("userId", "matchId", "overNumber");
