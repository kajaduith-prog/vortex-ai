import { useEffect, useState, type FormEvent } from 'react';
import { KeyRound, Info, ExternalLink, Loader2 } from 'lucide-react';
import { saveOwnKey } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useQuota } from '@/context/QuotaContext';

type Lane = Record<string, boolean>;

const TABS = ['Providers', 'Keys', 'Docs', 'Limits'] as const;
type Tab = (typeof TABS)[number];

const PROVIDERS = [
  { name: 'groq', label: 'Groq', env: 'GROQ_API_KEY', signup: 'https://console.groq.com/keys', free: 'Generous free tier, generous rate limits', phone: false },
  { name: 'gemini', label: 'Google Gemini', env: 'GEMINI_API_KEY (or GOOGLE_GENERATIVE_AI_API_KEY)', signup: 'https://aistudio.google.com/app/apikey', free: 'Free tier available', phone: false },
  { name: 'openrouter', label: 'OpenRouter', env: 'OPENROUTER_API_KEY', signup: 'https://openrouter.ai/keys', free: 'Some free models', phone: false },
  { name: 'coding', label: 'Coding engine (Apibook)', env: 'APIBOOK_API_KEY + APIBOOK_BASE_URL', signup: 'https://apibook.dev', free: 'Varies', phone: false },
  { name: 'coingecko', label: 'CoinGecko (optional)', env: 'COINGECKO_API_KEY', signup: 'https://www.coingecko.com/en/api', free: 'Free demo key raises rate limits', phone: false },
  { name: 'upstash', label: 'Upstash Redis (optional quota store)', env: 'UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN', signup: 'https://console.upstash.com', free: 'Free tier', phone: false },
  { name: 'github_pat', label: 'GitHub PAT (optional, private repos)', env: 'GITHUB_PAT', signup: 'https://github.com/settings/tokens', free: 'Free', phone: false },
];

const TROUBLESHOOT = [
  { code: '401', text: 'Key missing or invalid. Re-check the value, then redeploy.' },
  { code: '403', text: 'Key valid but not allowed for that model/plan, or GitHub rate limit without a PAT.' },
  { code: '429', text: 'Rate limited. The app automatically switches provider; if all are limited, wait and retry.' },
];

export default function Settings() {
  const { profile, getToken, refreshProfile } = useAuth();
  const quota = useQuota();
  const [tab, setTab] = useState<Tab>('Providers');
  const [lanes, setLanes] = useState<Lane | null>(null);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openDoc, setOpenDoc] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/vx/health').then((r) => r.json()).then((d) => setLanes(d?.lanes ?? null)).catch(() => setLanes(null));
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error();
      await saveOwnKey(token, key.trim());
      await refreshProfile();
      setSaved(true);
      setKey('');
      setTimeout(() => setSaved(false), 2500);
    } catch {
      setError('Could not save the key. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function removeKey() {
    const token = await getToken();
    if (!token) return;
    await saveOwnKey(token, '');
    await refreshProfile();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  const anyConfigured = lanes ? Object.values(lanes).some(Boolean) : null;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-8">
      <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold">Settings</h1>
      <p className="mt-1 text-sm text-slate-500">Signed in as {profile?.email} ({profile?.role})</p>

      <div className="mt-6 flex gap-1 rounded-lg border border-slate-800 bg-slate-900/50 p-1">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${tab === t ? 'bg-cyan-500/15 text-cyan-300' : 'text-slate-400 hover:text-slate-200'}`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'Providers' && (
        <div className="mt-4 space-y-2">
          {lanes === null && (
            <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={14} className="animate-spin" /> Checking providers…</p>
          )}
          {lanes && Object.keys(lanes).length === 0 && (
            <div className="vx-card p-6 text-center">
              <p className="text-sm text-slate-300">No keys configured.</p>
              <p className="mt-1 text-xs text-slate-500">Add at least one provider key to power chat and the agent.</p>
              <button onClick={() => setTab('Docs')} className="vx-btn vx-btn-primary mt-4 text-xs">
                Open setup docs <ExternalLink size={12} />
              </button>
            </div>
          )}
          {PROVIDERS.filter((p) => lanes && p.name in lanes).map((p) => (
            <div key={p.name} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/50 px-4 py-3 text-sm">
              <div>
                <span className="text-slate-200">{p.label}</span>
                <p className="text-[11px] font-mono text-slate-500">{p.env}</p>
              </div>
              <span className={`flex items-center gap-1.5 text-xs ${lanes?.[p.name] ? 'text-emerald-400' : 'text-slate-500'}`}>
                <span className={`h-2 w-2 rounded-full ${lanes?.[p.name] ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                {lanes?.[p.name] ? 'Configured' : 'Not set'}
              </span>
            </div>
          ))}
        </div>
      )}

      {tab === 'Keys' && (
        <div className="vx-card mt-4 p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="rounded-lg bg-cyan-500/10 p-2.5 text-cyan-300"><KeyRound size={18} /></div>
            <div>
              <h2 className="font-medium">Groq API key (optional)</h2>
              <p className="text-xs text-slate-500">Bypass the {quota.limit}/day limit with your own free key.</p>
            </div>
          </div>
          <form onSubmit={save} className="space-y-3">
            <input type="password" className="vx-input font-mono text-sm" placeholder="gsk_..." value={key} onChange={(e) => setKey(e.target.value)} />
            {error && <p className="text-sm text-red-300">{error}</p>}
            {saved && <p className="text-sm text-emerald-300">Key updated.</p>}
            <div className="flex gap-2">
              <button type="submit" disabled={busy || !key.trim()} className="vx-btn vx-btn-primary text-xs">{busy ? 'Saving…' : 'Save key'}</button>
              <button type="button" onClick={removeKey} className="vx-btn vx-btn-ghost text-xs">Remove key</button>
            </div>
          </form>
          <div className="mt-5 border-t border-slate-800 pt-4 text-xs text-slate-400">
            <p className="mb-2 font-medium text-slate-300">Adding keys on Vercel</p>
            <ol className="list-decimal space-y-1 pl-4">
              <li>Open your project in the Vercel dashboard.</li>
              <li>Settings → Environment Variables.</li>
              <li>Add the name (e.g. <code className="font-mono text-slate-300">GROQ_API_KEY</code>) and value, for Production, Preview and Development.</li>
              <li>Redeploy — settings only take effect after a redeploy.</li>
            </ol>
          </div>
        </div>
      )}

      {tab === 'Docs' && (
        <div className="mt-4 space-y-2">
          {[...PROVIDERS].sort((a, b) => Number(a.phone) - Number(b.phone)).map((p) => (
            <div key={p.name} className="overflow-hidden rounded-lg border border-slate-800">
              <button
                onClick={() => setOpenDoc(openDoc === p.name ? null : p.name)}
                className="flex w-full items-center justify-between bg-slate-900/50 px-4 py-3 text-left text-sm text-slate-200 hover:bg-slate-900/80"
              >
                <span className="flex items-center gap-2">{p.label}{p.phone && <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">phone verify</span>}</span>
                <ExternalLink size={13} className="text-slate-500" />
              </button>
              {openDoc === p.name && (
                <div className="border-t border-slate-800 bg-slate-900/30 px-4 py-3 text-xs text-slate-400">
                  <p><span className="text-slate-300">Free tier:</span> {p.free}</p>
                  <p className="mt-1"><span className="text-slate-300">Env var:</span> <code className="font-mono text-slate-300">{p.env}</code></p>
                  <p className="mt-1"><span className="text-slate-300">Sign up:</span> <a href={p.signup} target="_blank" rel="noreferrer noopener" className="text-cyan-400 hover:text-cyan-300">{p.signup}</a></p>
                  <p className="mt-1"><span className="text-slate-300">Steps:</span> create account → open {p.signup} → generate key → paste into Vercel env vars → redeploy.</p>
                </div>
              )}
            </div>
          ))}
          <div className="vx-card mt-2 p-4 text-xs text-slate-400">
            <p className="mb-2 font-medium text-slate-300">Troubleshooting</p>
            {TROUBLESHOOT.map((t) => (
              <p key={t.code} className="mt-1"><span className="font-mono text-amber-300">{t.code}</span> — {t.text}</p>
            ))}
          </div>
        </div>
      )}

      {tab === 'Limits' && (
        <div className="vx-card mt-4 p-6 text-sm text-slate-300">
          <p>Daily messages: <span className="font-medium text-cyan-300">{quota.unlimited ? 'Unlimited' : `${quota.used}/${quota.limit}`}</span></p>
          <p className="mt-2 text-xs text-slate-500">Resets at 00:00 UTC{quota.unlimited ? '' : ` — ${quota.countdown} remaining`}. Add your own Groq key in the Keys tab to remove the cap.</p>
          {anyConfigured === false && (
            <p className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
              No provider keys are configured. The app cannot answer until an admin adds one.
            </p>
          )}
        </div>
      )}

      <div className="vx-card mt-6 flex gap-3 p-5 text-sm text-slate-400">
        <Info size={18} className="mt-0.5 shrink-0 text-cyan-400" />
        <p className="leading-relaxed">
          Your key is stored server-side and never exposed to other users. When set,
          chat and the coding agent route requests through your key and skip the
          daily counter entirely.
        </p>
      </div>
    </div>
  );
}