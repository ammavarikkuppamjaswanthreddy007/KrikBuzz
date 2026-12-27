import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Info,
  Loader2,
  RefreshCw,
  RotateCcw,
  Send,
} from 'lucide-react';
import { CricketBatIcon } from '../brand/CricketBatIcon';
import {
  aiService,
  MATCH_AI_SUGGESTIONS,
  type AiChatTurn,
  type AiStatus,
} from '../../services/aiService';
import type { MatchRecord } from '../../types/cricket';

interface AskMatchAiPanelProps {
  match: MatchRecord;
  compact?: boolean;
}

interface ThreadMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  model?: string;
  isError?: boolean;
  retryQuestion?: string;
}

function formatNow(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/**
 * Gemini-powered AI Match Assistant routed exclusively through the Express
 * backend (`POST /api/ai/chat`) grounded in real SQLite match & schedule data.
 * Never fabricates answers or exposes API keys to the browser.
 */
export function AskMatchAiPanel({ match, compact = false }: AskMatchAiPanelProps) {
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ThreadMessage[]>([]);
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setStatusLoading(true);
    aiService
      .getStatus()
      .then((res) => {
        if (!cancelled) setStatus(res);
      })
      .catch(() => {
        if (!cancelled) setStatus(null);
      })
      .finally(() => {
        if (!cancelled) setStatusLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (messages.length > 0 && feedRef.current) {
      feedRef.current.scrollTo({
        top: feedRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages, sending]);

  async function ask(questionText: string) {
    const cleaned = questionText.trim();
    if (!cleaned || sending) return;

    const userMsg: ThreadMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: cleaned,
      timestamp: formatNow(),
    };

    const historyForApi: AiChatTurn[] = messages
      .filter((m) => !m.isError)
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const result = await aiService.askAssistant({
        matchId: match.id,
        question: cleaned,
        history: historyForApi,
      });

      const validatedAnswer =
        typeof result?.answer === 'string' ? result.answer.trim() : '';
      if (!validatedAnswer) {
        throw new Error(
          'Received an empty or invalid response from the AI service. Please try again.'
        );
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: validatedAnswer,
          timestamp: formatNow(),
          model: result.model,
        },
      ]);
    } catch (err) {
      const friendly =
        err instanceof Error
          ? err.message
          : 'AI service is temporarily unavailable. Please try again.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: friendly,
          timestamp: formatNow(),
          isError: true,
          retryQuestion: cleaned,
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(input);
  }

  const prompts = compact ? MATCH_AI_SUGGESTIONS.slice(0, 4) : MATCH_AI_SUGGESTIONS;

  return (
    <div className="glass-light rounded-[6px] border-t-[3px] border-t-[#0f8a4f] flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#e2e8f0]/80 bg-white/55 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-[4px] bg-[#e8f6ef] border border-[#b6e3cb] inline-flex items-center justify-center shrink-0">
            <CricketBatIcon className="w-4.5 h-4.5 text-[#0f8a4f]" />
          </span>
          <div>
            <h3 className="text-[14px] font-bold text-[#0f1722] leading-none">
              JARVIS AI Match Assistant
            </h3>
            <p className="mt-1 text-[11px] text-[#64748b]">
              Grounded in {match.teamA.shortName} vs {match.teamB.shortName} SQLite data & schedule
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-[3px] bg-white/80 hover:bg-white border border-[#e2e8f0] text-[11px] font-medium text-[#475569] ui-transition"
              title="Clear session conversation"
            >
              <RotateCcw className="w-3 h-3" />
              Clear
            </button>
          )}
          {statusLoading ? (
            <span className="px-2 py-0.5 rounded-[3px] bg-[#eef2f6] text-[10px] font-mono text-[#64748b] uppercase">
              Checking...
            </span>
          ) : status?.configured ? (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[3px] bg-[#e8f6ef] border border-[#b6e3cb] text-[10px] font-mono font-semibold text-[#0c7542] uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0f8a4f]" />
              Gemini Ready
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-[3px] bg-[#fef6e7] border border-[#f2d49b] text-[10px] font-mono font-semibold text-[#9b6206] uppercase">
              API Key Required
            </span>
          )}
        </div>
      </div>

      {/* Configuration hint if GEMINI_API_KEY is not yet set */}
      {!statusLoading && (!status || !status.configured) && (
        <div className="px-4 sm:px-5 py-2.5 bg-[#fef6e7]/85 border-b border-[#f2d49b] flex items-start gap-2 text-[12px] text-[#8a5504]">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#b87508]" />
          <span>
            {status
              ? 'Backend Gemini integration is active, but GEMINI_API_KEY is not set in backend/.env yet. Add your key and restart the backend to enable live answers.'
              : 'Unable to reach the backend AI status endpoint right now. Ensure the Express server is running on port 4000.'}
          </span>
        </div>
      )}

      {/* Quick prompts */}
      <div className="px-4 sm:px-5 py-3 border-b border-[#e2e8f0]/70 bg-[#f8fafc]/60 flex flex-wrap gap-1.5">
        {prompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={sending}
            onClick={() => void ask(prompt)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[4px] bg-white/85 hover:bg-[#e8f6ef] border border-[#dce3ec] hover:border-[#b6e3cb] text-[11px] font-medium text-[#334155] hover:text-[#0c7542] disabled:opacity-50 ui-transition"
          >
            {prompt}
            <ArrowUpRight className="w-3 h-3 text-[#0f8a4f]" />
          </button>
        ))}
      </div>

      {/* Conversation feed */}
      <div
        ref={feedRef}
        className={`flex-1 overflow-y-auto scroll-slim p-4 sm:p-5 space-y-4 ${
          compact ? 'min-h-[220px] max-h-[320px]' : 'min-h-[280px] max-h-[440px]'
        }`}
      >
        {messages.length === 0 && !sending ? (
          <div className="py-8 text-center space-y-1.5">
            <CricketBatIcon className="w-7 h-7 text-[#0f8a4f]/70 mx-auto" />
            <p className="text-[13px] font-semibold text-[#0f1722]">
              Ask anything about {match.teamA.name} vs {match.teamB.name}
            </p>
            <p className="text-[12px] text-[#64748b] max-w-sm mx-auto">
              Answers are generated live by Google Gemini strictly from the SQLite match
              database and available schedule. Conversation stays active during this session.
            </p>
          </div>
        ) : (
          messages.map((msg) =>
            msg.role === 'user' ? (
              <div key={msg.id} className="flex flex-col items-end gap-1">
                <div className="max-w-[85%] px-3.5 py-2 rounded-[6px] bg-[#0f1a2b] text-[13px] font-medium text-white shadow-[0_2px_8px_rgba(15,26,43,0.16)]">
                  {msg.text}
                </div>
                <span className="text-[10px] font-mono text-[#94a3b8] px-1">
                  You · {msg.timestamp}
                </span>
              </div>
            ) : msg.isError ? (
              <div
                key={msg.id}
                role="alert"
                className="max-w-[92%] p-3.5 rounded-[5px] bg-[#fef2f2]/90 border border-[#fecaca] space-y-2 text-[12px] text-[#991b1b]"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#dc2626]" />
                  <span>{msg.text}</span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[10px] font-mono text-[#b91c1c]/80">
                    {msg.timestamp}
                  </span>
                  {msg.retryQuestion && (
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => void ask(msg.retryQuestion!)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] bg-white hover:bg-[#fee2e2] border border-[#fca5a5] text-[11px] font-semibold text-[#991b1b] disabled:opacity-50 ui-transition"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Retry
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div
                key={msg.id}
                className="max-w-[92%] pl-3.5 pr-4 py-3 rounded-[5px] bg-white/90 border border-[#e2e8f0] border-l-[3px] border-l-[#0f8a4f] space-y-2 shadow-[0_1px_6px_rgba(15,23,34,0.04)] cricket-comm-enter"
              >
                <p className="text-[13px] leading-relaxed text-[#1e293b] whitespace-pre-line">
                  {msg.text}
                </p>
                <p className="text-[10px] font-mono text-[#64748b]">
                  Gemini ({msg.model ?? status?.model ?? 'gemini-2.5-flash'}) · {msg.timestamp} · Grounded in SQLite match data
                </p>
              </div>
            )
          )
        )}

        {sending && (
          <div className="flex items-center gap-2.5 px-3.5 py-2.5 max-w-fit rounded-[5px] bg-white/85 border border-[#e2e8f0] text-[12px] text-[#475569]">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0f8a4f]" />
            Generating answer with Gemini...
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-[#e2e8f0]/80 bg-white/60 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={sending}
          placeholder="Ask about current score, batters, chase rate, previous over, next match..."
          className="flex-1 min-w-0 bg-white/95 border border-[#cbd5e1] focus:border-[#0f8a4f] rounded-[4px] px-3 py-2 text-[13px] text-[#0f1722] placeholder:text-[#94a3b8] focus:outline-none ui-transition disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!input.trim() || sending}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[4px] bg-[#0f8a4f] hover:bg-[#0c7542] disabled:opacity-45 disabled:cursor-not-allowed text-white text-[12px] font-semibold ui-transition shrink-0"
        >
          {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">Ask AI</span>
        </button>
      </form>
    </div>
  );
}
