import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Loader2, Lock, MessageSquare, Pin, Send, ThumbsUp, Wifi } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getRealtimeSocket } from '../../realtime/socketClient';
import { matchService, type DataOrigin } from '../../services/matchService';
import type { ChatMessage } from '../../types/cricket';

interface FanChatPanelProps {
  matchId: string;
  compact?: boolean;
}

export function FanChatPanel({ matchId, compact = false }: FanChatPanelProps) {
  const isRealMatch = matchId.startsWith('ss-');
  const { isAuthenticated, token } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [source, setSource] = useState<DataOrigin>('API');
  const [loading, setLoading] = useState(true);
  const [wsConnected, setWsConnected] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    matchService
      .fetchMatchChat(matchId)
      .then((res) => {
        if (cancelled) return;
        setMessages(res.messages);
        setSource(res.source);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    const socket = getRealtimeSocket();
    const join = () => {
      setWsConnected(true);
      socket.emit('match:join', { matchId });
    };
    const onDisconnect = () => setWsConnected(false);
    const onChatMessage = (msg: ChatMessage) => {
      if (msg.matchId !== matchId) return;
      setMessages((prev) =>
        prev.some((existing) => existing.id === msg.id) ? prev : [...prev, msg]
      );
    };

    if (socket.connected) join();
    socket.on('connect', join);
    socket.on('disconnect', onDisconnect);
    socket.on('chat:message', onChatMessage);

    return () => {
      cancelled = true;
      socket.off('connect', join);
      socket.off('disconnect', onDisconnect);
      socket.off('chat:message', onChatMessage);
    };
  }, [matchId]);

  useEffect(() => {
    if (messages.length > 0 && scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages.length]);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;

    setErrorMsg(null);
    if (!isAuthenticated || !token) {
      setErrorMsg('Please log in to post messages saved to the database.');
      return;
    }

    setSending(true);
    try {
      const saved = await matchService.postMatchChat({ matchId, text, token });
      setMessages((prev) =>
        prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]
      );
      setDraft('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  }

  function toggleLike(id: string) {
    setLikedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <div className="glass-light rounded-[6px] flex flex-col overflow-hidden">
      <div className="px-4 py-3 border-b border-[#e2e8f0] bg-[#f8fafc] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#0f8a4f]" />
          <h3 className="text-[13px] font-bold text-[#0f1722]">Matchday Fan Chat</h3>
        </div>
        <span
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] border text-[10px] font-mono font-semibold uppercase ${
            wsConnected
              ? 'bg-[#e8f6ef] border-[#b6e3cb] text-[#0c7542]'
              : source === 'API'
                ? 'bg-[#eef2f6] border-[#cbd5e1] text-[#334155]'
                : 'bg-[#fef6e7] border-[#f2d49b] text-[#9b6206]'
          }`}
        >
          <Wifi className="w-2.5 h-2.5" />
          {wsConnected
            ? isRealMatch
              ? 'Live Room'
              : 'Live WS'
            : source === 'API'
              ? isRealMatch
                ? 'Live'
                : 'SQLite'
              : 'Fallback'}
        </span>
      </div>

      <div
        ref={scrollRef}
        className={`flex-1 overflow-y-auto scroll-slim divide-y divide-[#eef2f6] ${
          compact ? 'max-h-[300px]' : 'max-h-[460px]'
        }`}
      >
        {loading ? (
          <div className="p-6 text-center text-[12px] text-[#64748b] animate-skeleton">
            Loading chat messages...
          </div>
        ) : messages.length === 0 ? (
          <div className="p-6 text-center text-[12px] text-[#64748b]">
            No messages for this match yet. Start the discussion!
          </div>
        ) : (
          messages.map((msg) => {
            const isLiked = Boolean(likedIds[msg.id]);
            return (
              <div
                key={msg.id}
                className={`px-4 py-3 ${
                  msg.isPinned ? 'bg-[#e8f6ef]/65 border-l-[3px] border-l-[#0f8a4f]' : 'hover:bg-[#f8fafc]'
                } ui-transition`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2 min-w-0">
                    {msg.isPinned && <Pin className="w-3 h-3 text-[#0f8a4f] shrink-0" />}
                    <span
                      className={`text-[12px] font-bold truncate ${
                        msg.isAnalyst ? 'text-[#0c7542]' : 'text-[#0f1722]'
                      }`}
                    >
                      {msg.author}
                    </span>
                    <span className="px-1.5 py-[1px] rounded-[2px] bg-[#eef2f6] text-[10px] font-mono font-medium text-[#475569]">
                      {msg.teamCode}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-[#64748b] shrink-0">
                    {msg.timestamp}
                  </span>
                </div>

                <p className="text-[13px] leading-relaxed text-[#334155]">{msg.text}</p>

                <button
                  type="button"
                  onClick={() => toggleLike(msg.id)}
                  className={`mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] border text-[11px] font-mono num-tabular ui-transition ${
                    isLiked
                      ? 'bg-[#e8f6ef] border-[#b6e3cb] text-[#0c7542] font-semibold'
                      : 'bg-white border-[#e2e8f0] text-[#64748b] hover:text-[#0f1722] hover:border-[#cbd5e1]'
                  }`}
                >
                  <ThumbsUp className="w-3 h-3" />
                  {msg.reactions + (isLiked ? 1 : 0)}
                </button>
              </div>
            );
          })
        )}
      </div>

      {errorMsg && (
        <div className="px-3 py-2 bg-[#fef2f2] border-t border-[#fecaca] flex items-center gap-1.5 text-[11px] text-[#991b1b]">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {isAuthenticated ? (
        <form
          onSubmit={handleSend}
          className="p-3 border-t border-[#e2e8f0] bg-[#f8fafc] flex items-center gap-2"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={500}
            placeholder={
              isRealMatch
                ? 'Share a live thought about this match...'
                : 'Share a tactical thought (saved to SQLite)...'
            }
            className="flex-1 min-w-0 bg-white border border-[#cbd5e1] focus:border-[#0f8a4f] rounded-[3px] px-3 py-2 text-[13px] text-[#0f1722] placeholder:text-[#94a3b8] focus:outline-none ui-transition"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-[3px] bg-[#0f8a4f] hover:bg-[#0c7542] disabled:opacity-45 disabled:cursor-not-allowed text-white text-[12px] font-semibold ui-transition shrink-0"
            aria-label="Send message"
          >
            {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">Post</span>
          </button>
        </form>
      ) : (
        <div className="p-3 border-t border-[#e2e8f0] bg-[#f8fafc] flex items-center justify-between gap-2 text-[12px] text-[#475569]">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#64748b]" />
            Log in to post in Matchday Chat
          </span>
          <Link
            to="/login"
            className="px-3 py-1 rounded-[3px] bg-[#0f1a2b] hover:bg-[#192b46] text-white text-[11px] font-semibold ui-transition"
          >
            Log In
          </Link>
        </div>
      )}
    </div>
  );
}
