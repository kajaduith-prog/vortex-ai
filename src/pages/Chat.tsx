import { useEffect, useRef, useState, type FormEvent } from 'react';
import { SendHorizonal, KeyRound, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { VortexLogo } from '@/components/VortexFX';
import GroqKeyModal from '@/components/GroqKeyModal';

type Msg = { role: 'user' | 'assistant'; content: string };

const SUGGESTIONS = [
  'Explain quantum computing like I am five',
  'Write a product description for a smart water bottle',
  'Brainstorm names for a coffee subscription startup',
  'Summarize the pros and cons of remote work',
];

export default function Chat() {
  const { profile, refreshProfile, getToken } = useAuth();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function send(e?: FormEvent, text?: string) {
    e?.preventDefault();
    const content = (text ?? input).trim();
    if (!content || busy) return;
    setInput('');
    setError(null);
    setBusy(true);

    const nextMessages: Msg[] = [...messages, { role: 'user', content }];
    setMessages(nextMessages);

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

      const body = await api<{ choices?: Array<{ message?: { content?: string } }> }>('/api/vx/chat', {
        method: 'POST',
        token,
        body: JSON.stringify({
          messages: nextMessages.slice(-20),
          model: 'llama-3.3-70b-versatile',
        }),
      });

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
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      setMessages((m) => m.slice(0, nextMessages.length - 1));
    } finally {
      setBusy(false);
    }
  }

  const limitReached =
    !!profile && profile.role !== 'admin' && profile.message_count >= profile.daily_limit;

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col md:h-screen">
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
          {messages.length > 0 && (
            <button
              onClick={() => { setMessages([]); setConversationId(null); }}
              className="vx-btn vx-btn-ghost px-3 py-1.5 text-xs"
            >
              <Trash2 size={14} /> Clear
            </button>
          )}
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
          {profile
            ? profile.role === 'admin' || profile.message_count < profile.daily_limit
              ? `${profile.daily_limit - profile.message_count} messages left today`
              : 'Limit reached'
            : 'Sign in to chat'}
        </p>
      </form>

      {showKeyModal && <GroqKeyModal onClose={() => setShowKeyModal(false)} />}
    </div>
  );
}
