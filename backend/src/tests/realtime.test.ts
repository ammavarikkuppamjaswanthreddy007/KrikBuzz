import assert from 'node:assert/strict';
import http from 'node:http';
import { io as createClient, type Socket } from 'socket.io-client';
import { createApp } from '../app.js';
import { prisma } from '../database/prisma.js';
import { initSocketServer } from '../realtime/socketServer.js';
import {
  enforceChatRateLimit,
  moderateChatMessage,
  resetChatRateLimit,
} from '../services/chatModeration.js';
import { computeLiveStateFromEvents, LIVE_MATCH_ID, liveMatchEngine } from '../services/liveMatchEngine.js';
import {
  getBucketForRuns,
  overPredictionService,
  scoreBucketPrediction,
} from '../services/overPredictionService.js';

const TEST_PORT = 4022;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

async function runUnitChecks() {
  console.log('\n[1/5] Unit: Scoreboard calculations (legal vs Wd vs Nb)...');
  const s = computeLiveStateFromEvents([
    {
      id: 't1', seq: 1, overLabel: '41.3', overNumber: 42, ballNumber: 3,
      bowler: 'Pat Cummins', batter: 'Virat Kohli', outcome: '4', runs: 4, batRuns: 4,
      extrasRuns: 0, isLegal: true, overCompleted: false, isWicket: false,
    },
    {
      id: 't2', seq: 2, overLabel: '41.3', overNumber: 42, ballNumber: 4,
      bowler: 'Pat Cummins', batter: 'Virat Kohli', outcome: 'Wd', runs: 1, batRuns: 0,
      extrasRuns: 1, isLegal: false, overCompleted: false, isWicket: false,
    },
    {
      id: 't3', seq: 3, overLabel: '41.3', overNumber: 42, ballNumber: 4,
      bowler: 'Pat Cummins', batter: 'Virat Kohli', outcome: 'Nb', runs: 2, batRuns: 1,
      extrasRuns: 1, isLegal: false, overCompleted: false, isWicket: false,
    },
  ]);
  assert.equal(s.runs, 234 + 7, 'Runs must include legal 4 + wide 1 + no-ball 2');
  assert.equal(s.oversFormatted, '41.3', 'Wides and no-balls must NOT advance legal overs');
  assert.equal(s.extrasTotal, 11 + 2, 'Extras must include wide + no-ball');

  // Target reached check
  const win = computeLiveStateFromEvents([
    {
      id: 't4', seq: 1, overLabel: '41.3', overNumber: 42, ballNumber: 3,
      bowler: 'Pat Cummins', batter: 'Virat Kohli', outcome: '6', runs: 54, batRuns: 54,
      extrasRuns: 0, isLegal: true, overCompleted: false, isWicket: false,
    },
  ]);
  assert.equal(win.matchStatus, 'COMPLETED');
  assert.equal(win.runsNeeded, 0);
  console.log('   PASS: Scoreboard legal/wide/no-ball & completion math verified.');

  console.log('[2/5] Unit: Prediction buckets & exact/adjacent/miss scoring...');
  assert.equal(getBucketForRuns(0), '0-5');
  assert.equal(getBucketForRuns(5), '0-5');
  assert.equal(getBucketForRuns(6), '6-10');
  assert.equal(getBucketForRuns(10), '6-10');
  assert.equal(getBucketForRuns(11), '11+');
  assert.deepEqual(scoreBucketPrediction('6-10', '6-10'), { status: 'EXACT', points: 10 });
  assert.deepEqual(scoreBucketPrediction('6-10', '0-5'), { status: 'ADJACENT', points: 3 });
  assert.deepEqual(scoreBucketPrediction('6-10', '11+'), { status: 'ADJACENT', points: 3 });
  assert.deepEqual(scoreBucketPrediction('0-5', '11+'), { status: 'MISS', points: 0 });
  console.log('   PASS: Bucket thresholds & 10/3/0 scoring verified.');

  console.log('[3/5] Unit: Chat moderation (422) & rate limit (5 / 10s -> 429)...');
  assert.equal(moderateChatMessage('Great cover drive!'), 'Great cover drive!');
  assert.throws(
    () => moderateChatMessage('You are an idiot loser'),
    (err: unknown) => (err as { statusCode?: number }).statusCode === 422
  );
  resetChatRateLimit('rate-test-user');
  for (let i = 0; i < 5; i++) {
    enforceChatRateLimit('rate-test-user');
  }
  assert.throws(
    () => enforceChatRateLimit('rate-test-user'),
    (err: unknown) => (err as { statusCode?: number }).statusCode === 429
  );
  resetChatRateLimit('rate-test-user');
  console.log('   PASS: Moderation 422 & rate-limit 429 verified.');
}

async function runIntegrationChecks() {
  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  await new Promise<void>((resolve) => httpServer.listen(TEST_PORT, '127.0.0.1', resolve));
  let clientA: Socket | null = null;
  let clientB: Socket | null = null;

  try {
    console.log('[4/5] Integration: WebSocket multi-client + missed-delivery replay...');
    await liveMatchEngine.resetDemoChase();

    const receivedA: number[] = [];
    const receivedB: number[] = [];
    const chatReceivedB: string[] = [];

    clientA = createClient(BASE_URL, { transports: ['websocket'] });
    clientB = createClient(BASE_URL, { transports: ['websocket'] });

    await Promise.all([
      new Promise<void>((resolve) => clientA!.on('connect', resolve)),
      new Promise<void>((resolve) => clientB!.on('connect', resolve)),
    ]);

    clientA.on('delivery:new', (p: { seq: number }) => receivedA.push(p.seq));
    clientB.on('delivery:new', (p: { seq: number }) => receivedB.push(p.seq));
    clientB.on('chat:message', (m: { text: string }) => chatReceivedB.push(m.text));

    clientA.emit('match:join', { matchId: LIVE_MATCH_ID, lastSeq: 0 });
    clientB.emit('match:join', { matchId: LIVE_MATCH_ID, lastSeq: 0 });
    await new Promise((r) => setTimeout(r, 150));

    // Tick 1 -> both clients receive seq #1
    await liveMatchEngine.tickOnce();
    await new Promise((r) => setTimeout(r, 150));
    assert.deepEqual(receivedA, [1], 'Client A must receive seq 1');
    assert.deepEqual(receivedB, [1], 'Client B must receive seq 1');

    // Disconnect B, tick seq #2 and #3
    clientB.disconnect();
    await liveMatchEngine.tickOnce();
    await liveMatchEngine.tickOnce();
    await new Promise((r) => setTimeout(r, 150));
    assert.deepEqual(receivedA, [1, 2, 3], 'Client A must receive seqs [1,2,3] in order');

    // Reconnect B with lastSeq: 1 and verify replay delivers [2, 3]
    const replayPromise = new Promise<number[]>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('Replay timeout')), 3000);
      clientB!.once('match:replay', (p: { deliveries: { seq: number }[] }) => {
        clearTimeout(t);
        resolve(p.deliveries.map((d) => d.seq));
      });
    });
    clientB.connect();
    await new Promise<void>((resolve) => clientB!.once('connect', resolve));
    clientB.emit('match:join', { matchId: LIVE_MATCH_ID, lastSeq: 1 });
    const replayedSeqs = await replayPromise;
    assert.deepEqual(replayedSeqs, [2, 3], 'Reconnect replay must send missed [2,3] in order');
    console.log('   PASS: Multi-client broadcast & reconnect replay [2, 3] verified.');

    console.log('[5/5] Integration: Auth, Prediction lock/dup/score/LB, Chat 401/422/429/WS...');
    const testEmail = 'rt.tester@krikbuzz.live';
    await prisma.user.deleteMany({ where: { email: testEmail } });

    const suRes = await fetch(`${BASE_URL}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'RT Tester',
        email: testEmail,
        password: 'TestPassword123!',
        favoriteTeamCode: 'IND',
      }),
    });
    assert.equal(suRes.status, 201);
    const suJson = (await suRes.json()) as { data: { token: string; user: { id: string } } };
    const token = suJson.data.token;
    const testUserId = suJson.data.user.id;

    // Anonymous prediction rejected (401)
    const anonPred = await fetch(`${BASE_URL}/api/matches/${LIVE_MATCH_ID}/over-predictions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ overNumber: 43, bucket: '6-10' }),
    });
    assert.equal(anonPred.status, 401);

    // Fetch open over number
    const stateRes = await fetch(`${BASE_URL}/api/matches/${LIVE_MATCH_ID}/over-predictions`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const stateJson = (await stateRes.json()) as {
      data: { currentOverNumber: number; openOverNumber: number };
    };
    const { currentOverNumber, openOverNumber } = stateJson.data;

    // Locked current over rejected (409)
    const lockedRes = await fetch(`${BASE_URL}/api/matches/${LIVE_MATCH_ID}/over-predictions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ overNumber: currentOverNumber, bucket: '6-10' }),
    });
    assert.equal(lockedRes.status, 409);

    // Valid next-over prediction (201)
    const okPred = await fetch(`${BASE_URL}/api/matches/${LIVE_MATCH_ID}/over-predictions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ overNumber: openOverNumber, bucket: '6-10' }),
    });
    assert.equal(okPred.status, 201);

    // Duplicate same-over prediction rejected (409)
    const dupPred = await fetch(`${BASE_URL}/api/matches/${LIVE_MATCH_ID}/over-predictions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ overNumber: openOverNumber, bucket: '11+' }),
    });
    assert.equal(dupPred.status, 409);

    // Settle over with exact runs (8 -> "6-10" -> +10 pts, streak 1)
    const settled = await overPredictionService.settleOver(LIVE_MATCH_ID, openOverNumber, 8);
    assert.equal(settled.actualBucket, '6-10');
    assert.equal(settled.settledCount, 1);

    const updatedUser = await prisma.user.findUnique({ where: { id: testUserId } });
    assert.equal(updatedUser?.points, 10, 'Exact prediction must award +10 points in SQLite');
    assert.equal(updatedUser?.streak, 1, 'Exact prediction must increment streak to 1');
    assert.equal(updatedUser?.accuracy, 100);

    // Leaderboard reflects updated points
    const lbRes = await fetch(`${BASE_URL}/api/matches/${LIVE_MATCH_ID}/leaderboard?timeframe=SEASON`);
    const lbJson = (await lbRes.json()) as { data: { userId: string; points: number }[] };
    const lbEntry = lbJson.data.find((r) => r.userId === testUserId);
    assert.equal(lbEntry?.points, 10, 'Leaderboard must reflect newly settled points');

    // Chat unauthorized -> 401
    const anonChat = await fetch(`${BASE_URL}/api/matches/${LIVE_MATCH_ID}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Hello' }),
    });
    assert.equal(anonChat.status, 401);

    // Chat moderation rejection -> 422 (and NOT saved or broadcast)
    const badChat = await fetch(`${BASE_URL}/api/matches/${LIVE_MATCH_ID}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ text: 'Shut up you stupid idiot' }),
    });
    assert.equal(badChat.status, 422);

    // Chat clean message -> 201 and live WS broadcast
    resetChatRateLimit(testUserId);
    const msgText = 'Clean real-time broadcast check!';
    const okChat = await fetch(`${BASE_URL}/api/matches/${LIVE_MATCH_ID}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ text: msgText }),
    });
    assert.equal(okChat.status, 201);
    await new Promise((r) => setTimeout(r, 150));
    assert.ok(chatReceivedB.includes(msgText), 'Client B must receive clean chat message over WS');

    // Rate limit remaining 4 allowed + 5th -> 429
    for (let i = 0; i < 4; i++) {
      const r = await fetch(`${BASE_URL}/api/matches/${LIVE_MATCH_ID}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ text: `Cheer message ${i + 1}` }),
      });
      assert.equal(r.status, 201);
    }
    const sixth = await fetch(`${BASE_URL}/api/matches/${LIVE_MATCH_ID}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ text: 'Too fast message' }),
    });
    assert.equal(sixth.status, 429);

    // Cleanup synthetic test user, chat rows & reset simulated engine cleanly
    await prisma.chatMessage.deleteMany({ where: { userId: testUserId } });
    await prisma.user.deleteMany({ where: { id: testUserId } });
    await liveMatchEngine.resetDemoChase();
    resetChatRateLimit(testUserId);

    console.log('   PASS: Auth, over-prediction rules/scoring/LB, chat 401/422/429 & WS broadcast verified.');
  } finally {
    clientA?.disconnect();
    clientB?.disconnect();
    liveMatchEngine.stop();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    await prisma.$disconnect();
  }
}

async function main() {
  await runUnitChecks();
  await runIntegrationChecks();
  console.log('\nALL REAL-TIME TESTS PASSED CLEANLY.');
}

main().catch((err) => {
  console.error('\nTEST FAILED:', err);
  process.exit(1);
});
