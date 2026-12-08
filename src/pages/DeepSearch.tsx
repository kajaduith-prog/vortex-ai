import { useState, type FormEvent } from 'react';
import { Search, Globe, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { VortexLogo } from '@/components/VortexFX';
import { useAuth } from '@/context/AuthContext';
import GroqKeyModal from '@/components/GroqKeyModal';

type Answer = { query: string; text: string };

const EXAMPLES = [
  'What are the latest breakthroughs in fusion energy?',
  'Compare RAG vs fine-tuning for enterprise AI assistants',
  'Summarize the state of EV adoption in Europe',
  'What should I know before building on Solana?',
];

export default function DeepSearch() {
  const { profile, refreshProfile, getToken } = useAuth();
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showKeyModal, setShowKeyModal] = useState(false);

  async function run(e?: { preventDefault: () => void }, q?: string) {
    e?.preventDefault();
    const text = (q ?? query).trim();
    if (!text || busy) return;
    setBusy(true);
    setError(null);
    setQuery('');

    try {
      const token = await getToken();
      if (!token) throw new Error('Please sign in to use Deep Search.');

      const body = await api<{ choices?: Array<{ message?: { content?: string } }> }>('/api/vx/chat', {
        method: 'POST',
        token,
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          max_tokens: 2048,
          messages: [
              {
                role: 'system',
                content:
                  'You are Vortex Deep Search, a research assistant. Give a thorough, well-structured synthesis of the topic: key facts, current state, notable numbers, competing viewpoints, and a short takeaway list. Use short markdown-free sections with clear headings. Be concrete and cite sources by name where relevant.',
              },
              { role: 'user', content: `Research this thoroughly: ${text}` },
            ],
          }),
      });

      const reply: string = body?.choices?.[0]?.message?.content ?? '';
      if (!reply) throw new Error('The search returned an empty result. Try again.');

      setAnswers((a) => [{ query: text, text: reply }, ...a]);
      await refreshProfile();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Something went wrong.';
      if ((err as { body?: { limit_reached?: boolean } })?.body?.limit_reached) setShowKeyModal(true);
      setError(msg);
    } finally {
      setBusy(false);
    }
  }

  const limitReached = !!profile && profile.role !== 'admin' && profile.message_count >= profile.daily_limit;

  return (
    <div className="px-4 py-6 sm:px-8">
      <header className="mb-6">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <Globe size={20} className="text-orange-300" /> Deep Search
        </h1>
        <p className="text-sm text-slate-500">
          AI-assisted research that synthesizes a real answer, not a link list.
        </p>
      </header>

      <form onSubmit={(e) => run(e)} className="vx-card space-y-3 p-5">
        <div className="flex items-center gap-2">
          <Search size={18} className="ml-3 shrink-0 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask a research question…"
            disabled={busy || limitReached}
            className="vx-input border-0 bg-transparent focus:ring-0"
          />
          <button
            type="submit"
            disabled={busy || limitReached || !query.trim()}
            className="vx-btn vx-btn-primary shrink-0"
          >
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
            {busy ? 'Researching…' : 'Search'}
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              type="button"
              key={ex}
              onClick={() => run(undefined, ex)} // q passed directly
              disabled={busy || limitReached}
              className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-400 transition-colors hover:border-orange-500/40 hover:text-orange-300"
            >
              {ex}
            </button>
          ))}
        </div>
        {limitReached && (
          <p className="text-xs text-amber-300">
            Daily limit reached — add your Groq key or come back tomorrow.
          </p>
        )}
        {error && (
          <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}
      </form>

      {answers.length === 0 && !busy && (
        <div className="py-16 text-center text-slate-500">
          <VortexLogo size={48} />
          <p className="mt-4 text-sm">Ask a question above and the research appears here.</p>
        </div>
      )}

      <div className="mt-6 space-y-4">
        {answers.map((a, i) => (
          <div key={`${a.query}-${i}`} className="vx-card fade-up p-5">
            <h2 className="mb-2 text-sm font-medium text-cyan-300">{a.query}</h2>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">{a.text}</p>
          </div>
        ))}
      </div>

      {showKeyModal && <GroqKeyModal onClose={() => setShowKeyModal(false)} />}
    </div>
  );
}
