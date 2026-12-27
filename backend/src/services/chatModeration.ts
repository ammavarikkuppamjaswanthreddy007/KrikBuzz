import { AppError } from '../middleware/errorHandler.js';

const RATE_LIMIT_WINDOW_MS = 10_000;
const RATE_LIMIT_MAX_MESSAGES = 5;

/**
 * Per-user sliding-window timestamp buckets for chat rate limiting.
 */
const userMessageTimestamps = new Map<string, number[]>();

const BLOCKED_TERMS = [
  'fuck',
  'shit',
  'bitch',
  'bastard',
  'asshole',
  'slut',
  'whore',
  'idiot',
  'moron',
  'stupid',
  'loser',
  'kill yourself',
  'kys',
  'scam',
  'spam link',
  'free crypto',
];

const BLOCKED_PATTERNS: RegExp[] = [
  /https?:\/\/\S+\.(xyz|ru|click|top)\b/i,
  /(.)\1{9,}/i, // Extreme character flooding
];

export function resetChatRateLimit(userId?: string): void {
  if (userId) userMessageTimestamps.delete(userId);
  else userMessageTimestamps.clear();
}

export function enforceChatRateLimit(userId: string): void {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const recent = (userMessageTimestamps.get(userId) ?? []).filter(
    (ts) => ts > windowStart
  );

  if (recent.length >= RATE_LIMIT_MAX_MESSAGES) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
    throw new AppError(
      `Rate limit exceeded: maximum ${RATE_LIMIT_MAX_MESSAGES} messages per 10 seconds. Try again in ${retryAfterSec}s.`,
      429,
      'RATE_LIMIT_EXCEEDED'
    );
  }

  recent.push(now);
  userMessageTimestamps.set(userId, recent);
}

/**
 * Moderates chat text BEFORE saving to SQLite or broadcasting over WebSocket.
 * Throws HTTP 422 on abusive, harassing, or spammy content.
 */
export function moderateChatMessage(rawText: string): string {
  const text = rawText.trim();
  if (text.length === 0) {
    throw new AppError('Message cannot be empty.', 400, 'VALIDATION_ERROR');
  }
  if (text.length > 500) {
    throw new AppError(
      'Message must be 500 characters or fewer.',
      400,
      'VALIDATION_ERROR'
    );
  }

  const lower = text.toLowerCase();
  for (const term of BLOCKED_TERMS) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = term.includes(' ')
      ? new RegExp(escaped, 'i')
      : new RegExp(`\\b${escaped}\\b`, 'i');
    if (regex.test(lower)) {
      throw new AppError(
        'Message rejected by moderation: please keep Fan Chat respectful and free of abusive language.',
        422,
        'MODERATION_REJECTED'
      );
    }
  }

  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(text)) {
      throw new AppError(
        'Message rejected by moderation: spam or repetitive flooding is not allowed.',
        422,
        'MODERATION_REJECTED'
      );
    }
  }

  return text;
}
