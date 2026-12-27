import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { DEMO_MATCHES } from '../src/data/demoMatches.js';
import { POLL_DEFINITIONS } from '../src/data/pollDefinitions.js';

const prisma = new PrismaClient();

const SEED_USERS = [
  {
    name: 'Admin Desk',
    handle: 'krikbuzz_admin',
    email: 'admin@krikbuzz.live',
    passwordPlain: 'AdminPass123!',
    role: 'ADMIN',
    favoriteTeamCode: 'KBZ',
    points: 0,
    accuracy: 0,
    streak: 0,
    predictionsWon: 0,
    predictionsTotal: 0,
    badge: 'Admin',
  },
  {
    name: 'Arjun Deshmukh',
    handle: 'seam_position',
    email: 'arjun@krikbuzz.live',
    passwordPlain: 'FanPass123!',
    role: 'FAN',
    favoriteTeamCode: 'IND',
    points: 14820,
    accuracy: 78.4,
    streak: 9,
    predictionsWon: 47,
    predictionsTotal: 60,
    badge: 'Tactician',
  },
  {
    name: 'Liam Cartwright',
    handle: 'mcg_analyst',
    email: 'liam@krikbuzz.live',
    passwordPlain: 'FanPass123!',
    role: 'FAN',
    favoriteTeamCode: 'AUS',
    points: 14410,
    accuracy: 75.0,
    streak: 6,
    predictionsWon: 45,
    predictionsTotal: 60,
    badge: 'Pitch Reader',
  },
  {
    name: 'Meera Nair',
    handle: 'coverdrive_k',
    email: 'meera@krikbuzz.live',
    passwordPlain: 'FanPass123!',
    role: 'FAN',
    favoriteTeamCode: 'IND',
    points: 14190,
    accuracy: 74.2,
    streak: 4,
    predictionsWon: 46,
    predictionsTotal: 62,
    badge: 'Analyst',
  },
  {
    name: 'Rohan Kulkarni',
    handle: 'yorker_lab',
    email: 'rohan@krikbuzz.live',
    passwordPlain: 'FanPass123!',
    role: 'FAN',
    favoriteTeamCode: 'IND',
    points: 13765,
    accuracy: 71.7,
    streak: 5,
    predictionsWon: 43,
    predictionsTotal: 60,
  },
  {
    name: 'Thabo Mokoena',
    handle: 'proteas_pace',
    email: 'thabo@krikbuzz.live',
    passwordPlain: 'FanPass123!',
    role: 'FAN',
    favoriteTeamCode: 'RSA',
    points: 13440,
    accuracy: 70.9,
    streak: 7,
    predictionsWon: 39,
    predictionsTotal: 55,
  },
  {
    name: 'Hannah Davies',
    handle: 'corridor_uncert',
    email: 'hannah@krikbuzz.live',
    passwordPlain: 'FanPass123!',
    role: 'FAN',
    favoriteTeamCode: 'ENG',
    points: 13105,
    accuracy: 68.9,
    streak: 2,
    predictionsWon: 42,
    predictionsTotal: 61,
  },
  {
    name: 'Siddharth Rao',
    handle: 'googly_watch',
    email: 'siddharth@krikbuzz.live',
    passwordPlain: 'FanPass123!',
    role: 'FAN',
    favoriteTeamCode: 'IND',
    points: 12890,
    accuracy: 69.5,
    streak: 3,
    predictionsWon: 41,
    predictionsTotal: 59,
  },
  {
    name: 'Daniel Reid',
    handle: 'basin_breeze',
    email: 'daniel@krikbuzz.live',
    passwordPlain: 'FanPass123!',
    role: 'FAN',
    favoriteTeamCode: 'NZ',
    points: 12540,
    accuracy: 66.7,
    streak: 1,
    predictionsWon: 36,
    predictionsTotal: 54,
  },
];

const SEED_CHAT = [
  {
    id: 'msg-ind-aus-1',
    matchId: 'ind-vs-aus-2026',
    author: 'Krikbuzz Tactical Desk',
    teamCode: 'KBZ',
    timestamp: '19:48',
    text: 'Key phase: Australia have 1 over left from Zampa and 2 from Starc/Hazlewood/Cummins. India only need 6.23 an over with 6 wickets in hand.',
    isAnalyst: true,
    isPinned: true,
    reactions: 84,
  },
  {
    id: 'msg-ind-aus-2',
    matchId: 'ind-vs-aus-2026',
    handle: 'seam_position',
    author: 'Arjun Deshmukh',
    teamCode: 'IND',
    timestamp: '19:51',
    text: 'Kohli pacing this chase like classic Melbourne. That rotation against Zampa took all the scoreboard pressure off Hardik.',
    reactions: 29,
  },
  {
    id: 'msg-ind-aus-3',
    matchId: 'ind-vs-aus-2026',
    handle: 'mcg_analyst',
    author: 'Liam Cartwright',
    teamCode: 'AUS',
    timestamp: '19:53',
    text: 'One wicket here flips the entire game. With Jadeja coming next, Hazlewood hitting hard length at 43-45 will decide it.',
    reactions: 19,
  },
  {
    id: 'msg-ind-aus-4',
    matchId: 'ind-vs-aus-2026',
    handle: 'coverdrive_k',
    author: 'Meera Nair',
    teamCode: 'IND',
    timestamp: '19:55',
    text: 'Pandya getting that six off Starc in the 39th was the turning point. Changed the RRR from 7.0+ straight back down.',
    reactions: 41,
  },
  {
    id: 'msg-eng-sa-1',
    matchId: 'eng-vs-sa-2026',
    handle: 'proteas_pace',
    author: 'Thabo Mokoena',
    teamCode: 'RSA',
    timestamp: '19:47',
    text: '185 at Newlands is gettable if South Africa survive the powerplay against Archer.',
    reactions: 22,
  },
  {
    id: 'msg-nz-pak-1',
    matchId: 'nz-vs-pak-2026',
    handle: 'basin_breeze',
    author: 'Daniel Reid',
    teamCode: 'NZ',
    timestamp: '15:10',
    text: 'Basin Reserve surface has flattened out nicely for Day 3. A 150+ lead sets up a tough fourth innings.',
    reactions: 14,
  },
];

async function main() {
  const existingMatches = await prisma.match.count();
  if (existingMatches > 0 && process.env.SEED_FORCE !== 'true') {
    console.log(
      `[seed] Database already contains ${existingMatches} matches — skipping overwrite to preserve live match data (set SEED_FORCE=true to force).`
    );
    return;
  }

  console.log('[seed] Seeding Krikbuzz Live database...');

  // 1. Seed users (always hashed with bcrypt)
  const userIdsByHandle = new Map<string, string>();
  for (const u of SEED_USERS) {
    const passwordHash = await bcrypt.hash(u.passwordPlain, 10);
    const saved = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        name: u.name,
        role: u.role,
        favoriteTeamCode: u.favoriteTeamCode,
        badge: u.badge ?? null,
      },
      create: {
        name: u.name,
        handle: u.handle,
        email: u.email,
        passwordHash,
        role: u.role,
        favoriteTeamCode: u.favoriteTeamCode,
        points: u.points,
        accuracy: u.accuracy,
        streak: u.streak,
        predictionsWon: u.predictionsWon,
        predictionsTotal: u.predictionsTotal,
        badge: u.badge ?? null,
      },
    });
    userIdsByHandle.set(u.handle, saved.id);
  }

  // 2. Seed matches, innings, and ball-by-ball commentary events
  for (const m of DEMO_MATCHES) {
    await prisma.match.upsert({
      where: { id: m.id },
      update: {
        status: m.status,
        toss: m.toss ?? null,
        playerOfTheMatch: m.playerOfTheMatch ?? null,
        resultMargin: m.resultMargin ?? null,
        statusNote: m.statusNote,
        detailedSituation: m.detailedSituation ?? null,
        currentRunRate: m.currentRunRate ?? null,
        requiredRunRate: m.requiredRunRate ?? null,
        runsNeeded: m.runsNeeded ?? null,
        ballsRemaining: m.ballsRemaining ?? null,
        currentCreaseJson: m.currentCrease ? JSON.stringify(m.currentCrease) : null,
        scorecardsJson: m.scorecards ? JSON.stringify(m.scorecards) : null,
        statsJson: m.stats ? JSON.stringify(m.stats) : null,
      },
      create: {
        id: m.id,
        slug: m.slug,
        series: m.series,
        matchNumber: m.matchNumber,
        format: m.format,
        status: m.status,
        featured: Boolean(m.featured),
        venue: m.venue,
        city: m.city,
        dateLabel: m.dateLabel,
        startTimeLocal: m.startTimeLocal,
        toss: m.toss ?? null,
        umpiresJson: m.umpires ? JSON.stringify(m.umpires) : null,
        referee: m.referee ?? null,
        statusNote: m.statusNote,
        detailedSituation: m.detailedSituation ?? null,
        target: m.target ?? null,
        currentRunRate: m.currentRunRate ?? null,
        requiredRunRate: m.requiredRunRate ?? null,
        runsNeeded: m.runsNeeded ?? null,
        ballsRemaining: m.ballsRemaining ?? null,
        teamAId: m.teamA.id,
        teamAName: m.teamA.name,
        teamAShortName: m.teamA.shortName,
        teamACode: m.teamA.code,
        teamAAccentHex: m.teamA.accentHex,
        teamARanking: m.teamA.ranking ?? null,
        teamACaptain: m.teamA.captain ?? null,
        teamBId: m.teamB.id,
        teamBName: m.teamB.name,
        teamBShortName: m.teamB.shortName,
        teamBCode: m.teamB.code,
        teamBAccentHex: m.teamB.accentHex,
        teamBRanking: m.teamB.ranking ?? null,
        teamBCaptain: m.teamB.captain ?? null,
        activeInningsIndex: m.activeInningsIndex ?? null,
        playerOfTheMatch: m.playerOfTheMatch ?? null,
        resultMargin: m.resultMargin ?? null,
        currentCreaseJson: m.currentCrease ? JSON.stringify(m.currentCrease) : null,
        scorecardsJson: m.scorecards ? JSON.stringify(m.scorecards) : null,
        statsJson: m.stats ? JSON.stringify(m.stats) : null,
      },
    });

    // Innings
    for (let idx = 0; idx < m.innings.length; idx++) {
      const inn = m.innings[idx];
      await prisma.innings.upsert({
        where: {
          matchId_inningsNumber: {
            matchId: m.id,
            inningsNumber: idx + 1,
          },
        },
        update: {
          runs: inn.runs,
          wickets: inn.wickets,
          overs: inn.overs,
          runRate: inn.runRate,
        },
        create: {
          matchId: m.id,
          inningsNumber: idx + 1,
          battingTeamId: inn.battingTeamId,
          label: inn.label,
          runs: inn.runs,
          wickets: inn.wickets,
          overs: inn.overs,
          runRate: inn.runRate,
          declared: Boolean(inn.declared),
          allOut: Boolean(inn.allOut),
        },
      });
    }

    // Ball-by-ball records
    for (const c of m.commentary ?? []) {
      await prisma.ballEvent.upsert({
        where: { id: c.id },
        update: {},
        create: {
          id: c.id,
          matchId: m.id,
          overLabel: c.over,
          overNumber: c.overNumber,
          ballNumber: c.ballNumber,
          bowler: c.bowler,
          batter: c.batter,
          outcome: c.outcome,
          runs: c.runs,
          isWicket: c.isWicket,
          isBoundary: c.isBoundary,
          isMilestone: Boolean(c.isMilestone),
          headline: c.headline,
          description: c.description,
          timestamp: c.timestamp,
          winProbShift: c.winProbShift ?? null,
        },
      });
    }
  }

  // 3. Seed realistic predictions linked to real users & matches
  const arjunId = userIdsByHandle.get('seam_position');
  const liamId = userIdsByHandle.get('mcg_analyst');
  const meeraId = userIdsByHandle.get('coverdrive_k');
  const indAusPoll = POLL_DEFINITIONS[0];
  const kohliPoll = POLL_DEFINITIONS[1];

  const samplePicks = [
    { userId: arjunId, poll: indAusPoll, optionId: 'opt-ind' },
    { userId: meeraId, poll: indAusPoll, optionId: 'opt-ind' },
    { userId: liamId, poll: indAusPoll, optionId: 'opt-aus' },
    { userId: arjunId, poll: kohliPoll, optionId: 'opt-yes' },
    { userId: meeraId, poll: kohliPoll, optionId: 'opt-yes' },
  ];

  for (const pick of samplePicks) {
    if (!pick.userId) continue;
    const opt = pick.poll.options.find((o) => o.id === pick.optionId);
    if (!opt) continue;
    await prisma.prediction.upsert({
      where: {
        userId_matchId_pollId: {
          userId: pick.userId,
          matchId: pick.poll.matchId,
          pollId: pick.poll.id,
        },
      },
      update: {},
      create: {
        userId: pick.userId,
        matchId: pick.poll.matchId,
        pollId: pick.poll.id,
        question: pick.poll.question,
        category: pick.poll.category,
        selectedOptionId: opt.id,
        selectedLabel: opt.label,
        pointsReward: pick.poll.pointsReward,
        status: 'PENDING',
      },
    });
  }

  // 4. Seed chat messages
  for (const msg of SEED_CHAT) {
    await prisma.chatMessage.upsert({
      where: { id: msg.id },
      update: {},
      create: {
        id: msg.id,
        matchId: msg.matchId,
        userId: msg.handle ? userIdsByHandle.get(msg.handle) ?? null : null,
        author: msg.author,
        teamCode: msg.teamCode,
        text: msg.text,
        isAnalyst: Boolean(msg.isAnalyst),
        isPinned: Boolean(msg.isPinned),
        reactions: msg.reactions,
        timestamp: msg.timestamp,
      },
    });
  }

  const [userCount, matchCount, inningsCount, ballCount, predCount, chatCount] =
    await Promise.all([
      prisma.user.count(),
      prisma.match.count(),
      prisma.innings.count(),
      prisma.ballEvent.count(),
      prisma.prediction.count(),
      prisma.chatMessage.count(),
    ]);

  console.log(
    `[seed] Done -> users=${userCount}, matches=${matchCount}, innings=${inningsCount}, balls=${ballCount}, predictions=${predCount}, chat=${chatCount}`
  );
}

main()
  .catch((err) => {
    console.error('[seed] Failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
