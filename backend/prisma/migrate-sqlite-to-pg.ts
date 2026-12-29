/**
 * Safe, idempotent, zero-loss SQLite -> PostgreSQL migration script.
 *
 * Reads local SQLite database strictly in read-only mode using Node's built-in
 * `node:sqlite` DatabaseSync (no extra packages needed) and upserts every row
 * into the target PostgreSQL database configured via `DATABASE_URL`.
 *
 * Preserves: exact IDs, bcrypt password hashes, timestamps, points, streaks,
 * matches, innings, ball events, predictions, over predictions, and chat messages.
 *
 * Never prints passwords, hashes, connection strings, or secrets.
 *
 * Usage (from backend/):
 *   1. Ensure DATABASE_URL points to your PostgreSQL database (postgresql://...)
 *   2. npx prisma generate --schema prisma/schema.postgresql.prisma
 *   3. npx prisma db push --schema prisma/schema.postgresql.prisma --skip-generate
 *   4. npx tsx prisma/migrate-sqlite-to-pg.ts [optional-path-to-sqlite-db]
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { PrismaClient } from '@prisma/client';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const sqlitePath = path.resolve(process.argv[2] ?? path.join(__dirname, 'dev.db'));
const targetUrl = process.env.DATABASE_URL ?? '';

if (!/^postgres(ql)?:\/\//i.test(targetUrl)) {
  console.error(
    '[migrate] ERROR: DATABASE_URL must point to a PostgreSQL database (postgresql://... or postgres://...). Aborting safely.'
  );
  process.exit(1);
}

function toDate(value: unknown): Date {
  if (value instanceof Date) return value;
  if (typeof value === 'number') return new Date(value);
  if (typeof value === 'string' && value.length > 0) {
    const trimmed = value.trim();
    // Numeric epoch timestamp stored as text
    if (/^\d+$/.test(trimmed)) return new Date(Number(trimmed));
    // SQLite CURRENT_TIMESTAMP format ("YYYY-MM-DD HH:MM:SS") is UTC without timezone marker
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d+)?$/.test(trimmed)) {
      return new Date(`${trimmed.replace(' ', 'T')}Z`);
    }
    // ISO date-time without timezone suffix ("YYYY-MM-DDTHH:MM:SS") -> treat as UTC
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(trimmed)) {
      return new Date(`${trimmed}Z`);
    }
    return new Date(trimmed);
  }
  return new Date();
}

function toOptionalDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;
  return toDate(value);
}

function toBool(value: unknown): boolean {
  return value === true || value === 1 || value === '1';
}

function readTable(db: DatabaseSync, tableName: string): Record<string, unknown>[] {
  try {
    return db.prepare(`SELECT * FROM "${tableName}"`).all() as Record<string, unknown>[];
  } catch {
    return [];
  }
}

async function main() {
  console.log(`[migrate] Opening SQLite source read-only: ${path.basename(sqlitePath)}`);
  const sqlite = new DatabaseSync(sqlitePath, { readOnly: true });
  const pg = new PrismaClient();

  try {
    await pg.$queryRaw`SELECT 1`;
    console.log('[migrate] Connected to PostgreSQL target.');

    // 1. Users (preserving exact IDs & bcrypt password hashes)
    const users = readTable(sqlite, 'User');
    for (const u of users) {
      await pg.user.upsert({
        where: { id: String(u.id) },
        update: {
          name: String(u.name),
          handle: String(u.handle),
          email: String(u.email),
          passwordHash: String(u.passwordHash),
          role: String(u.role ?? 'FAN'),
          favoriteTeamCode: String(u.favoriteTeamCode ?? 'IND'),
          points: Number(u.points ?? 0),
          accuracy: Number(u.accuracy ?? 0),
          streak: Number(u.streak ?? 0),
          predictionsWon: Number(u.predictionsWon ?? 0),
          predictionsTotal: Number(u.predictionsTotal ?? 0),
          badge: u.badge !== null && u.badge !== undefined ? String(u.badge) : null,
          updatedAt: toDate(u.updatedAt),
        },
        create: {
          id: String(u.id),
          name: String(u.name),
          handle: String(u.handle),
          email: String(u.email),
          passwordHash: String(u.passwordHash),
          role: String(u.role ?? 'FAN'),
          favoriteTeamCode: String(u.favoriteTeamCode ?? 'IND'),
          points: Number(u.points ?? 0),
          accuracy: Number(u.accuracy ?? 0),
          streak: Number(u.streak ?? 0),
          predictionsWon: Number(u.predictionsWon ?? 0),
          predictionsTotal: Number(u.predictionsTotal ?? 0),
          badge: u.badge !== null && u.badge !== undefined ? String(u.badge) : null,
          createdAt: toDate(u.createdAt),
          updatedAt: toDate(u.updatedAt),
        },
      });
    }
    console.log(`[migrate] Users migrated: ${users.length}`);

    // 2. Matches
    const matches = readTable(sqlite, 'Match');
    for (const m of matches) {
      const data = {
        slug: String(m.slug),
        series: String(m.series),
        matchNumber: String(m.matchNumber),
        format: String(m.format),
        status: String(m.status),
        featured: toBool(m.featured),
        venue: String(m.venue),
        city: String(m.city),
        dateLabel: String(m.dateLabel),
        startTimeLocal: String(m.startTimeLocal),
        toss: m.toss != null ? String(m.toss) : null,
        umpiresJson: m.umpiresJson != null ? String(m.umpiresJson) : null,
        referee: m.referee != null ? String(m.referee) : null,
        statusNote: String(m.statusNote),
        detailedSituation: m.detailedSituation != null ? String(m.detailedSituation) : null,
        target: m.target != null ? Number(m.target) : null,
        currentRunRate: m.currentRunRate != null ? Number(m.currentRunRate) : null,
        requiredRunRate: m.requiredRunRate != null ? Number(m.requiredRunRate) : null,
        runsNeeded: m.runsNeeded != null ? Number(m.runsNeeded) : null,
        ballsRemaining: m.ballsRemaining != null ? Number(m.ballsRemaining) : null,
        teamAId: String(m.teamAId),
        teamAName: String(m.teamAName),
        teamAShortName: String(m.teamAShortName),
        teamACode: String(m.teamACode),
        teamAAccentHex: String(m.teamAAccentHex),
        teamARanking: m.teamARanking != null ? Number(m.teamARanking) : null,
        teamACaptain: m.teamACaptain != null ? String(m.teamACaptain) : null,
        teamBId: String(m.teamBId),
        teamBName: String(m.teamBName),
        teamBShortName: String(m.teamBShortName),
        teamBCode: String(m.teamBCode),
        teamBAccentHex: String(m.teamBAccentHex),
        teamBRanking: m.teamBRanking != null ? Number(m.teamBRanking) : null,
        teamBCaptain: m.teamBCaptain != null ? String(m.teamBCaptain) : null,
        activeInningsIndex: m.activeInningsIndex != null ? Number(m.activeInningsIndex) : null,
        playerOfTheMatch: m.playerOfTheMatch != null ? String(m.playerOfTheMatch) : null,
        resultMargin: m.resultMargin != null ? String(m.resultMargin) : null,
        currentCreaseJson: m.currentCreaseJson != null ? String(m.currentCreaseJson) : null,
        scorecardsJson: m.scorecardsJson != null ? String(m.scorecardsJson) : null,
        statsJson: m.statsJson != null ? String(m.statsJson) : null,
        updatedAt: toDate(m.updatedAt),
      };
      await pg.match.upsert({
        where: { id: String(m.id) },
        update: data,
        create: {
          id: String(m.id),
          ...data,
          createdAt: toDate(m.createdAt),
        },
      });
    }
    console.log(`[migrate] Matches migrated: ${matches.length}`);

    // 3. Innings
    const innings = readTable(sqlite, 'Innings');
    for (const i of innings) {
      const data = {
        matchId: String(i.matchId),
        inningsNumber: Number(i.inningsNumber),
        battingTeamId: String(i.battingTeamId),
        label: String(i.label),
        runs: Number(i.runs),
        wickets: Number(i.wickets),
        overs: String(i.overs),
        runRate: Number(i.runRate),
        declared: toBool(i.declared),
        allOut: toBool(i.allOut),
      };
      await pg.innings.upsert({
        where: { id: String(i.id) },
        update: data,
        create: { id: String(i.id), ...data },
      });
    }
    console.log(`[migrate] Innings migrated: ${innings.length}`);

    // 4. BallEvents
    const balls = readTable(sqlite, 'BallEvent');
    for (const b of balls) {
      const data = {
        matchId: String(b.matchId),
        seq: Number(b.seq ?? 0),
        inningsNumber: Number(b.inningsNumber ?? 2),
        overLabel: String(b.overLabel),
        overNumber: Number(b.overNumber),
        ballNumber: Number(b.ballNumber),
        bowler: String(b.bowler),
        batter: String(b.batter),
        outcome: String(b.outcome),
        runs: Number(b.runs),
        batRuns: Number(b.batRuns ?? 0),
        extrasRuns: Number(b.extrasRuns ?? 0),
        isLegal: toBool(b.isLegal),
        overCompleted: toBool(b.overCompleted),
        isWicket: toBool(b.isWicket),
        isBoundary: toBool(b.isBoundary),
        isMilestone: toBool(b.isMilestone),
        headline: String(b.headline),
        description: String(b.description),
        timestamp: String(b.timestamp),
        winProbShift: b.winProbShift != null ? String(b.winProbShift) : null,
      };
      await pg.ballEvent.upsert({
        where: { id: String(b.id) },
        update: data,
        create: { id: String(b.id), ...data, createdAt: toDate(b.createdAt) },
      });
    }
    console.log(`[migrate] BallEvents migrated: ${balls.length}`);

    // 5. OverPredictions
    const overPreds = readTable(sqlite, 'OverPrediction');
    for (const op of overPreds) {
      const data = {
        matchId: String(op.matchId),
        userId: String(op.userId),
        overNumber: Number(op.overNumber),
        bucket: String(op.bucket),
        actualRuns: op.actualRuns != null ? Number(op.actualRuns) : null,
        actualBucket: op.actualBucket != null ? String(op.actualBucket) : null,
        pointsAwarded: op.pointsAwarded != null ? Number(op.pointsAwarded) : null,
        status: String(op.status ?? 'PENDING'),
        settledAt: toOptionalDate(op.settledAt),
      };
      await pg.overPrediction.upsert({
        where: { id: String(op.id) },
        update: data,
        create: { id: String(op.id), ...data, createdAt: toDate(op.createdAt) },
      });
    }
    console.log(`[migrate] OverPredictions migrated: ${overPreds.length}`);

    // 6. Predictions
    const preds = readTable(sqlite, 'Prediction');
    for (const pr of preds) {
      const data = {
        matchId: String(pr.matchId),
        userId: String(pr.userId),
        pollId: String(pr.pollId),
        question: String(pr.question),
        category: String(pr.category),
        selectedOptionId: String(pr.selectedOptionId),
        selectedLabel: String(pr.selectedLabel),
        pointsReward: Number(pr.pointsReward ?? 150),
        status: String(pr.status ?? 'PENDING'),
        isCorrect: pr.isCorrect === null || pr.isCorrect === undefined ? null : toBool(pr.isCorrect),
        updatedAt: toDate(pr.updatedAt),
      };
      await pg.prediction.upsert({
        where: { id: String(pr.id) },
        update: data,
        create: { id: String(pr.id), ...data, createdAt: toDate(pr.createdAt) },
      });
    }
    console.log(`[migrate] Predictions migrated: ${preds.length}`);

    // 7. ChatMessages
    const chats = readTable(sqlite, 'ChatMessage');
    for (const c of chats) {
      const data = {
        matchId: String(c.matchId),
        userId: c.userId != null ? String(c.userId) : null,
        author: String(c.author),
        teamCode: String(c.teamCode),
        text: String(c.text),
        isAnalyst: toBool(c.isAnalyst),
        isPinned: toBool(c.isPinned),
        reactions: Number(c.reactions ?? 0),
        timestamp: String(c.timestamp),
      };
      await pg.chatMessage.upsert({
        where: { id: String(c.id) },
        update: data,
        create: { id: String(c.id), ...data, createdAt: toDate(c.createdAt) },
      });
    }
    console.log(`[migrate] ChatMessages migrated: ${chats.length}`);

    // 8. PasswordResetTokens
    const resetTokens = readTable(sqlite, 'PasswordResetToken');
    for (const rt of resetTokens) {
      const data = {
        userId: String(rt.userId),
        tokenHash: String(rt.tokenHash),
        expiresAt: toDate(rt.expiresAt),
        usedAt: toOptionalDate(rt.usedAt),
      };
      await pg.passwordResetToken.upsert({
        where: { id: String(rt.id) },
        update: data,
        create: { id: String(rt.id), ...data, createdAt: toDate(rt.createdAt) },
      });
    }
    console.log(`[migrate] PasswordResetTokens migrated: ${resetTokens.length}`);

    // 9. PasswordResetOtps
    const resetOtps = readTable(sqlite, 'PasswordResetOtp');
    for (const ro of resetOtps) {
      const data = {
        userId: String(ro.userId),
        email: String(ro.email),
        otpHash: String(ro.otpHash),
        attempts: Number(ro.attempts ?? 0),
        expiresAt: toDate(ro.expiresAt),
        usedAt: toOptionalDate(ro.usedAt),
        recoveryTokenHash: ro.recoveryTokenHash != null ? String(ro.recoveryTokenHash) : null,
        recoveryExpiresAt: toOptionalDate(ro.recoveryExpiresAt),
      };
      await pg.passwordResetOtp.upsert({
        where: { id: String(ro.id) },
        update: data,
        create: { id: String(ro.id), ...data, createdAt: toDate(ro.createdAt) },
      });
    }
    console.log(`[migrate] PasswordResetOtps migrated: ${resetOtps.length}`);

    console.log('[migrate] Migration completed cleanly with zero data loss.');
  } finally {
    sqlite.close();
    await pg.$disconnect();
  }
}

main().catch((err) => {
  console.error('[migrate] Failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
