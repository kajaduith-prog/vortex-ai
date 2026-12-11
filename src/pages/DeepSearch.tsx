import { useState, type FormEvent } from 'react';
import { Search, Loader2, ExternalLink } from 'lucide-react';
import { api } from '@/lib/api';
import { VortexLogo } from '@/components/VortexFX';
import { useAuth } from '@/context/AuthContext';
import { useQuota } from '@/context/QuotaContext';

type SearchResult = { title: string; url: string; snippet: string };
type Answer = { query: string; text: string; results: SearchResult[] };

const EXAMPLES = [
  'What are the latest breakthroughs in fusion energy?',
  'Compare RAG vs fine-tuning for enterprise AI assistants',
  'Summarize the state of EV adoption in Europe',
  'What should I know before building on Solana?',
];

export default function DeepSearch() {
  const { refreshProfile, getToken } = useAuth();
  const quota = useQuota();
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [error, setError] = useState<string | null>(null);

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
      quota.consume();

      const body = await api<{ answer?: string; results?: SearchResult[]; quota?: unknown }>('/api/vx/deepsearch', {
        method: 'POST',
        token,
        body: JSON.stringify({ query: text }),
      });
      if (body.quota) quota.applyServer(body.quota);
      if (!body.answer) throw new Error('The search returned an empty result. Try again.');

      setAnswers((a) => [{ query: text, text: body.answer!, results: body.results ?? [] }, ...a]);
      await refreshProfile();
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 429) quota.applyServer((err as { body?: { quota?: unknown } }).body?.quota);
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      quota.rollback();
    } finally {
      setBusy(false);
    }
  }

  const limitReached = !quota.unlimited && quota.remaining <= 0;

  return (
    <div className="px-4 py-6 sm:px-8">
      <header className="mb-6">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <Search size={20} className="text-cyan-300" /> Deep Search
        </h1>
        <p className="text-sm text-slate-500">Live web results, synthesized with citations.</p>
      </header>

      <form onSubmit={run} className="space-y-3">
        <div className="flex gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={limitReached ? 'Daily limit reached' : 'Research a topic…'}
            disabled={busy || limitReached}
            className="vx-input flex-1"
          />
          <button type="submit" disabled={busy || limitReached || !query.trim()} className="vx-btn vx-btn-primary px-4">
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => run(undefined, ex)}
              disabled={busy || limitReached}
              className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-400 transition-colors hover:border-cyan-500/40 hover:text-orange-300"
            >
              {ex}
            </button>
          ))}
        </div>
        {limitReached && (
          <p className="text-xs text-amber-300">Daily limit reached — resets at 00:00 UTC.</p>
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
            {a.results.length > 0 && (
              <div className="mt-4 border-t border-slate-800 pt-3">
                <p className="mb-2 text-xs font-medium text-slate-500">Sources</p>
                <ul className="space-y-1.5">
                  {a.results.map((r) => (
                    <li key={r.url} className="text-xs">
                      <a
                        href={r.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300"
                      >
                        <ExternalLink size={11} />
                        <span className="truncate">{r.title || r.url}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}