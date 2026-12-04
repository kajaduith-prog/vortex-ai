import { useState, type FormEvent } from 'react';
import { X, KeyRound, CheckCircle2 } from 'lucide-react';
import { saveOwnKey } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

export default function GroqKeyModal({ onClose }: { onClose: () => void }) {
  const { getToken, refreshProfile } = useAuth();
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const token = await getToken();
      if (!token) throw new Error('Sign in first');
      await saveOwnKey(token, key);
      await refreshProfile();
      setSaved(true);
      setTimeout(onClose, 1200);
    } catch {
      setError('Could not save the key. Make sure you are signed in and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      const token = await getToken();
      if (token) await saveOwnKey(token, '');
      await refreshProfile();
      setSaved(true);
      setTimeout(onClose, 800);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="vx-card fade-up relative w-full max-w-md p-6">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded p-1 text-slate-400 hover:text-slate-200"
          aria-label="Close"
        >
          <X size={18} />
        </button>

        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-lg bg-cyan-500/10 p-2.5 text-cyan-300">
            <KeyRound size={20} />
          </div>
          <div>
            <h2 className="font-semibold">Your Groq API key</h2>
            <p className="text-xs text-slate-500">
              Unlimited messages — bypasses the daily 200 limit.
            </p>
          </div>
        </div>

        {saved ? (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
            <CheckCircle2 size={16} /> Key saved. You are all set!
          </div>
        ) : (
          <form onSubmit={save} className="space-y-4">
            <input
              type="password"
              required
              className="vx-input font-mono text-sm"
              placeholder="gsk_..."
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
            <p className="text-xs leading-relaxed text-slate-500">
              Free keys at console.groq.com. Your key is stored encrypted-at-rest in
              your profile and only used to route your own requests.
            </p>
            {error && (
              <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
                {error}
              </p>
            )}
            <div className="flex gap-2">
              <button type="submit" disabled={busy} className="vx-btn vx-btn-primary flex-1">
                {busy ? 'Saving…' : 'Save key'}
              </button>
              <button type="button" onClick={remove} disabled={busy} className="vx-btn vx-btn-danger">
                Remove
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
