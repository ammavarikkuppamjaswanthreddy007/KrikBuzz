import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import {
  AlertCircle,
  Loader2,
  Maximize2,
  Minus,
  RefreshCw,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { CricketBatIcon } from '../brand/CricketBatIcon';
import { aiService, type AiChatTurn, type AiStatus } from '../../services/aiService';

const SUGGESTED_QUESTIONS = [
  'What is the current score?',
  'Who is batting?',
  'Who is bowling?',
  'What happened in the last over?',
  'Who is the top scorer?',
  'Explain the current match situation.',
  'Compare both teams.',
  'What is the next scheduled match?',
];

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  model?: string;
  isError?: boolean;
  retryQuestion?: string;
}

function formatTime(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function extractActiveMatchId(pathname: string): string | null {
  const m = pathname.match(/^\/matches?\/([^/?#]+)/i);
  if (!m) return null;
  const slug = decodeURIComponent(m[1]);
  if (slug === 'demo') return 'ind-vs-aus-2026';
  return slug;
}

/**
 * Compact circular floating JARVIS AI assistant button + panel.
 * Fixed at bottom-right across all pages, preserving Krikbuzz Live theme.
 * Connects exclusively to backend Gemini endpoints (/api/ai/status & /api/ai/chat).
 * Never exposes API keys or fabricates responses when unconfigured.
 */
export function FloatingAiAssistant() {
  const { pathname } = useLocation();
  const routeMatchId = useMemo(() => extractActiveMatchId(pathname), [pathname]);
  const activeMatchId = routeMatchId ?? 'ind-vs-aus-2026';

  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [statusChecked, setStatusChecked] = useState(false);

  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen || statusChecked) return;
    let cancelled = false;
    aiService
      .getStatus()
      .then((res) => {
        if (!cancelled) setStatus(res);
      })
      .catch(() => {
        if (!cancelled) setStatus(null);
      })
      .finally(() => {
        if (!cancelled) setStatusChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, statusChecked]);

  useEffect(() => {
    if (isOpen && !isMinimized && feedRef.current) {
      feedRef.current.scrollTo({
        top: feedRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages.length, sending, isOpen, isMinimized]);

  async function sendQuestion(questionText: string) {
    const cleaned = questionText.trim();
    if (!cleaned || sending) return;

    const historyForApi: AiChatTurn[] = messages
      .filter((m) => !m.isError)
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        role: 'user',
        text: cleaned,
        timestamp: formatTime(),
      },
    ]);
    setInput('');
    setSending(true);

    try {
      const result = await aiService.askAssistant({
        matchId: activeMatchId,
        question: cleaned,
        history: historyForApi,
      });

      const answer = typeof result?.answer === 'string' ? result.answer.trim() : '';
      if (!answer) {
        throw new Error('Received an empty response from Gemini. Please try again.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: answer,
          timestamp: formatTime(),
          model: result.model,
        },
      ]);
      // Mark configured if a real call succeeded
      setStatus({ configured: true, model: result.model, provider: 'google-genai' });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to reach JARVIS AI right now. Please try again.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: msg,
          timestamp: formatTime(),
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
    void sendQuestion(input);
  }

  // Minimized pill state (preserves conversation; raised above Netlify promotional banner)
  if (isOpen && isMinimized) {
    return (
      <div className="fixed bottom-20 right-4 sm:right-5 z-[60] flex items-center gap-1 rounded-full bg-gradient-to-r from-[#5B21B6] via-[#315FEA] to-[#168BFF] border border-[#83CFFF]/50 shadow-[0_8px_28px_rgba(75,123,255,0.42)] px-3.5 py-2 text-white">
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="inline-flex items-center gap-2 text-[13px] font-semibold pr-1"
          aria-label="Restore JARVIS AI chat"
        >
          <CricketBatIcon className="w-4 h-4 text-[#F5F8FF]" />
          JARVIS AI
          <Maximize2 className="w-3.5 h-3.5 text-[#DCE5F2]" />
        </button>
        <button
          type="button"
          onClick={() => {
            setIsOpen(false);
            setIsMinimized(false);
          }}
          className="p-1 rounded-full hover:bg-white/15 text-[#DCE5F2] hover:text-white"
          aria-label="Close JARVIS AI chat"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  // Closed state: futuristic violet-to-electric-blue floating JARVIS orb
  // Raised to bottom-20 (z-[60]) so Netlify's bottom-right banner never covers it
  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => {
          setIsOpen(true);
          setIsMinimized(false);
        }}
        title="Ask JARVIS AI (Gemini)"
        aria-label="Open JARVIS AI assistant"
        className="kbz-ai-orb fixed bottom-20 right-4 sm:right-5 z-[60] w-14 h-14 rounded-full border border-white/35 flex items-center justify-center text-white ui-transition group"
      >
        <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.35),transparent_60%)] pointer-events-none" />
        <CricketBatIcon className="relative w-7 h-7 text-white drop-shadow-[0_1px_6px_rgba(255,255,255,0.55)] group-hover:rotate-12 ui-transition" />
      </button>
    );
  }

  // Expanded compact floating panel (distinct glowing frame, theme-aware high contrast)
  return (
    <div
      role="dialog"
      aria-label="JARVIS AI Assistant"
      className="kbz-ai-panel-enter fixed bottom-20 right-4 sm:right-5 z-[60] w-[calc(100vw-2rem)] sm:w-[380px] h-[520px] max-h-[calc(100vh-7.5rem)] rounded-[16px] border border-[#4B7BFF]/60 shadow-[0_20px_56px_rgba(3,7,18,0.62),0_0_0_1px_rgba(124,58,237,0.28)] flex flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--rb-card)', color: 'var(--rb-text)' }}
    >
      {/* Gradient futuristic header */}
      <div className="px-4 py-3 bg-gradient-to-r from-[#2E1065] via-[#1E3A8A] to-[#0D2B5E] text-white flex items-center justify-between gap-2 shrink-0 border-b border-white/15">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#7C3AED] to-[#168BFF] border border-white/35 shadow-[0_0_12px_rgba(124,58,237,0.55)] flex items-center justify-center shrink-0">
            <CricketBatIcon className="w-4.5 h-4.5 text-white" />
          </span>
          <div className="min-w-0">
            <div className="text-[14px] font-bold leading-none flex items-center gap-1.5">
              JARVIS AI
              {statusChecked && (
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    status?.configured ? 'bg-[#83CFFF] shadow-[0_0_6px_#83CFFF]' : 'bg-[#f4b942]'
                  }`}
                  title={status?.configured ? 'Gemini connected' : 'API key required'}
                />
              )}
            </div>
            <p className="mt-1 text-[11px] text-[#CBD5E1] truncate">
              Context: {routeMatchId ? routeMatchId : 'Featured Live Match'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              className="p-1.5 rounded-[4px] hover:bg-white/10 text-[#9cb0c9] hover:text-white"
              title="Clear conversation"
              aria-label="Clear conversation"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsMinimized(true)}
            className="p-1.5 rounded-[4px] hover:bg-white/10 text-[#9cb0c9] hover:text-white"
            title="Minimize"
            aria-label="Minimize JARVIS AI"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              setIsMinimized(false);
            }}
            className="p-1.5 rounded-[4px] hover:bg-white/10 text-[#9cb0c9] hover:text-white"
            title="Close"
            aria-label="Close JARVIS AI"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Honest status strip when Gemini key isn't set yet */}
      {statusChecked && !status?.configured && (
        <div className="px-3.5 py-2 bg-[#fef6e7] border-b border-[#f2d49b] text-[11.5px] text-[#8a5504] shrink-0">
          {status
            ? 'Gemini API key is not configured yet. Add GEMINI_API_KEY in backend/.env and restart the backend to enable live answers.'
            : 'Unable to reach the backend AI service right now. Ensure port 4000 is running.'}
        </div>
      )}

      {/* Messages area */}
      <div
        ref={feedRef}
        className="flex-1 overflow-y-auto scroll-slim p-3.5 space-y-3"
        style={{ backgroundColor: 'var(--rb-bg-secondary)' }}
      >
        {messages.length === 0 && !sending ? (
          <div className="space-y-3">
            <p className="text-[12.5px] leading-relaxed" style={{ color: 'var(--rb-text-muted)' }}>
              Ask about scores, batters, bowlers, last over, comparisons, upcoming matches, or cricket rules.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendQuestion(q)}
                  className="px-2.5 py-2 rounded-[8px] border text-[11.5px] font-medium text-left hover:border-[#4B7BFF] ui-transition"
                  style={{
                    backgroundColor: 'var(--rb-elevated)',
                    borderColor: 'var(--rb-border)',
                    color: 'var(--rb-text-body)',
                  }}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) =>
            m.role === 'user' ? (
              <div key={m.id} className="flex flex-col items-end gap-0.5">
                <div className="max-w-[85%] px-3.5 py-2 rounded-[12px] rounded-br-[3px] bg-gradient-to-r from-[#5B21B6] to-[#315FEA] text-[13px] text-white shadow-[0_3px_10px_rgba(49,95,234,0.28)]">
                  {m.text}
                </div>
                <span className="text-[10px] font-mono px-1" style={{ color: 'var(--rb-text-muted)' }}>{m.timestamp}</span>
              </div>
            ) : m.isError ? (
              <div
                key={m.id}
                role="alert"
                className="max-w-[92%] p-3 rounded-[8px] bg-[#fef2f2] border border-[#fecaca] text-[12px] text-[#991b1b] space-y-1.5"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#dc2626]" />
                  <span>{m.text}</span>
                </div>
                {m.retryQuestion && (
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => void sendQuestion(m.retryQuestion!)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] bg-white border border-[#fca5a5] text-[11px] font-semibold text-[#991b1b]"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Retry
                  </button>
                )}
              </div>
            ) : (
              <div
                key={m.id}
                className="max-w-[92%] px-3.5 py-2.5 rounded-[12px] rounded-bl-[3px] border border-l-[3px] border-l-[#4B7BFF] space-y-1 shadow-[0_2px_8px_rgba(3,7,18,0.16)]"
                style={{
                  backgroundColor: 'var(--rb-card)',
                  borderColor: 'var(--rb-border)',
                  borderLeftColor: '#4B7BFF',
                }}
              >
                <p className="text-[13px] leading-relaxed whitespace-pre-line" style={{ color: 'var(--rb-text)' }}>
                  {m.text}
                </p>
                <span className="block text-[10px] font-mono" style={{ color: 'var(--rb-text-muted)' }}>
                  Gemini ({m.model ?? status?.model ?? 'gemini-3.5-flash-lite'}) · {m.timestamp}
                </span>
              </div>
            )
          )
        )}

        {sending && (
          <div
            className="inline-flex items-center gap-2 px-3 py-2 rounded-[8px] border text-[12px]"
            style={{
              backgroundColor: 'var(--rb-elevated)',
              borderColor: 'var(--rb-border)',
              color: 'var(--rb-text-body)',
            }}
          >
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#83CFFF]" />
            Thinking with Gemini...
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="p-2.5 border-t flex items-center gap-2 shrink-0"
        style={{ backgroundColor: 'var(--rb-card)', borderColor: 'var(--rb-border)' }}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={sending}
          placeholder="Ask JARVIS AI..."
          className="flex-1 min-w-0 px-3 py-2 rounded-[8px] border focus:border-[#4B7BFF] text-[13px] focus:outline-none ui-transition"
          style={{
            backgroundColor: 'var(--rb-elevated)',
            borderColor: 'var(--rb-border-strong)',
            color: 'var(--rb-text)',
          }}
        />
        <button
          type="submit"
          disabled={!input.trim() || sending}
          aria-label="Send message"
          className="w-9 h-9 rounded-[8px] bg-gradient-to-br from-[#7C3AED] to-[#168BFF] hover:brightness-110 disabled:opacity-45 text-white flex items-center justify-center shrink-0 ui-transition"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
