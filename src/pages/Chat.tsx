import { useEffect, useRef, useState, type FormEvent } from 'react';
import { SendHorizonal, KeyRound, Trash2, Plus, MessageSquare } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { VortexLogo } from '@/components/VortexFX';
import GroqKeyModal from '@/components/GroqKeyModal';
import { useQuota } from '@/context/QuotaContext';

type Msg = { role: 'user' | 'assistant'; content: string };
type ChatRow = { id: string; title: string; created_at: string };

const SUGGESTIONS = [
  'Explain quantum computing like I am five',
  'Write a product description for a smart water bottle',
  'Brainstorm names for a coffee subscription startup',
  'Summarize the pros and cons of remote work',
];

export default function Chat() {
  const { profile, refreshProfile, getToken } = useAuth();
  const quota = useQuota();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [chats, setChats] = useState<ChatRow[]>([]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Load the signed-in user's saved conversations (and refresh when the active
  // chat changes, so a freshly created chat appears in the list).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token || cancelled) return;
      try {
        const data = await api<{ chats: ChatRow[] }>('/api/vx/chats', { method: 'GET', token });
        if (!cancelled) setChats(data.chats ?? []);
      } catch {
        // signed out or unreachable — leave the list empty
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getToken, conversationId]);

  async function openChat(id: string) {
    if (busy) return;
    try {
      const token = await getToken();
      if (!token) return;
      const data = await api<{ messages: Array<{ role: 'user' | 'assistant'; content: string }> }>(
        `/api/vx/chats/${id}/messages`,
        { method: 'GET', token },
      );
      setMessages((data.messages ?? []).map((m) => ({ role: m.role, content: m.content })));
      setConversationId(id);
      setError(null);
    } catch {
      setError('Could not load that conversation.');
    }
  }

  function newChat() {
    setMessages([]);
    setConversationId(null);
    setError(null);
  }

  async function removeChat(id: string) {
    try {
      const token = await getToken();
      if (!token) return;
      await api(`/api/vx/chats/${id}`, { method: 'DELETE', token });
      setChats((list) => list.filter((c) => c.id !== id));
      if (conversationId === id) newChat();
    } catch {
      setError('Could not delete that conversation.');
    }
  }

  async function send(e?: FormEvent, text?: string) {
    e?.preventDefault();
    const content = (text ?? input).trim();
    if (!content || busy) return;
    setInput('');
    setError(null);
    setBusy(true);

    const nextMessages: Msg[] = [...messages, { role: 'user', content }];
    setMessages(nextMessages);
    quota.consume();

    try {
      const token = await getToken();
      if (!token) throw new Error('Please sign in to chat.');

      // Ensure a chat row exists (persisted history)
      let chatId = conversationId;
      if (!chatId) {
        const chat = await api<{ id: string }>('/api/vx/chats', {
          method: 'POST',
          token,
          body: JSON.stringify({ title: content.slice(0, 60) }),
        });
        chatId = chat.id;
        setConversationId(chatId);
      }
      await api(`/api/vx/chats/${chatId}/messages`, {
        method: 'POST',
        token,
        body: JSON.stringify({ role: 'user', content }),
      });

      const body = await api<{ choices?: Array<{ message?: { content?: string } }>; quota?: unknown }>('/api/vx/chat', {
        method: 'POST',
        token,
        body: JSON.stringify({
          messages: nextMessages.slice(-20),
          model: 'llama-3.1-8b-instant',
        }),
      });
      if (body.quota) quota.applyServer(body.quota);

      const reply: string = body?.choices?.[0]?.message?.content ?? '';
      if (!reply) throw new Error('The AI returned an empty response. Try again.');

      setMessages((m) => [...m, { role: 'assistant', content: reply }]);
      await api(`/api/vx/chats/${chatId}/messages`, {
        method: 'POST',
        token,
        body: JSON.stringify({ role: 'assistant', content: reply }),
      });
      await refreshProfile();
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 429) quota.applyServer((err as { body?: { quota?: unknown } }).body?.quota);
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      setMessages((m) => m.slice(0, nextMessages.length - 1));
      quota.rollback();
    } finally {
      setBusy(false);
    }
  }

  const limitReached = !quota.unlimited && quota.remaining <= 0;

  return (
    <div className="flex h-[calc(100vh-3.5rem)] md:h-screen">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-800/60 bg-[#0b1120]/40 md:flex">
        <button
          onClick={newChat}
          className="mx-3 mt-3 flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-cyan-500/40 hover:text-cyan-200"
        >
          <Plus size={14} /> New chat
        </button>
        <div className="mt-3 flex-1 space-y-1 overflow-y-auto px-2 pb-3">
          {chats.map((c) => (
            <div
              key={c.id}
              className={`group flex items-center rounded-lg ${
                conversationId === c.id ? 'bg-cyan-500/10' : 'hover:bg-slate-800/50'
              }`}
            >
              <button
                onClick={() => openChat(c.id)}
                title={c.title}
                className="flex-1 truncate px-3 py-2 text-left text-sm text-slate-300 hover:text-cyan-200"
              >
                <MessageSquare size={13} className="mr-2 inline text-slate-500" />
                {c.title}
              </button>
              <button
                onClick={() => removeChat(c.id)}
                aria-label="Delete conversation"
                className="p-2 text-slate-600 opacity-0 transition-opacity hover:text-red-400 group-hover:opacity-100"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
          {chats.length === 0 && (
            <p className="px-3 py-2 text-xs text-slate-600">Your conversations will appear here.</p>
          )}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-slate-800/60 px-5 py-3.5">
        <div>
          <h1 className="font-semibold">Vortex Chat</h1>
          <p className="text-xs text-slate-500">Powered by Groq · Llama 3.3 70B</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowKeyModal(true)}
            className="vx-btn vx-btn-ghost px-3 py-1.5 text-xs"
          >
            <KeyRound size={14} /> Groq key
          </button>
          <button
            onClick={newChat}
            className="vx-btn vx-btn-ghost px-3 py-1.5 text-xs"
          >
            <Plus size={14} /> New chat
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-3xl space-y-4">
          {messages.length === 0 && !busy && (
            <div className="fade-up py-10 text-center">
              <VortexLogo size={56} />
              <h2 className="mt-4 text-xl font-semibold">How can I help you today?</h2>
              <div className="mx-auto mt-8 grid max-w-xl gap-3 sm:grid-cols-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(undefined, s)}
                    className="vx-card p-4 text-left text-sm text-slate-300 transition-colors hover:border-cyan-500/40 hover:text-cyan-200"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <div key={i} className={`fade-up flex gap-3 ${m.role === 'user' ? 'justify-end' : ''}`}>
              {m.role === 'assistant' && <VortexLogo size={30} />}
              <div
                className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-gradient-to-br from-sky-600 to-cyan-600 text-white'
                    : 'vx-card text-slate-200'
                }`}
              >
                {m.content}
              </div>
            </div>
          ))}

          {busy && (
            <div className="flex items-center gap-3">
              <VortexLogo size={30} />
              <div className="vx-card flex items-center gap-1.5 px-4 py-3.5">
                <span className="typing-dot" />
                <span className="typing-dot" />
                <span className="typing-dot" />
              </div>
            </div>
          )}

          {error && (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {error}
            </p>
          )}
          <div ref={endRef} />
        </div>
      </div>

      <form onSubmit={send} className="border-t border-slate-800/60 bg-[#0b1120]/70 p-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-end gap-2">
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder={
              limitReached
                ? 'Daily limit reached — add your Groq key or come back tomorrow'
                : 'Message Vortex AI…'
            }
            disabled={busy || limitReached}
            className="vx-input max-h-40 flex-1 resize-none"
          />
          <button
            type="submit"
            disabled={busy || limitReached || !input.trim()}
            className="vx-btn vx-btn-primary h-[42px] px-4"
            aria-label="Send"
          >
            <SendHorizonal size={18} />
          </button>
        </div>
        <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-slate-600">
          {quota.unlimited
            ? 'Unlimited messages · Admin'
            : limitReached
              ? `Daily limit reached — resets in ${quota.countdown}`
              : `${quota.remaining} messages left today`}
        </p>
      </form>

      {showKeyModal && <GroqKeyModal onClose={() => setShowKeyModal(false)} />}
      </div>
    </div>
  );
}
