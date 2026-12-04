import { useState, type FormEvent } from 'react';
import { KeyRound, Info } from 'lucide-react';
import { saveOwnKey } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

export default function Settings() {
  const { profile, getToken, refreshProfile } = useAuth();
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-8">
      <h1 className="text-xl font-semibold">Settings</h1>
      <p className="mt-1 text-sm text-slate-500">
        Signed in as {profile?.email} ({profile?.role})
      </p>

      <div className="vx-card mt-6 p-6">
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-lg bg-cyan-500/10 p-2.5 text-cyan-300">
            <KeyRound size={18} />
          </div>
          <div>
            <h2 className="font-medium">Groq API key (optional)</h2>
            <p className="text-xs text-slate-500">
              Bypass the {profile?.daily_limit ?? 200}/day message limit with your own free key from console.groq.com.
            </p>
          </div>
        </div>
        <form onSubmit={save} className="space-y-3">
          <input
            type="password"
            className="vx-input font-mono text-sm"
            placeholder="gsk_..."
            value={key}
            onChange={(e) => setKey(e.target.value)}
          />
          {error && <p className="text-sm text-red-300">{error}</p>}
          {saved && <p className="text-sm text-emerald-300">Key updated.</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={busy || !key.trim()} className="vx-btn vx-btn-primary text-xs">
              {busy ? 'Saving…' : 'Save key'}
            </button>
            <button type="button" onClick={removeKey} className="vx-btn vx-btn-ghost text-xs">
              Remove key
            </button>
          </div>
        </form>
      </div>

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
