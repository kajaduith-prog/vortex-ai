import { useEffect, useState } from 'react';
import { Shield, ShieldOff, Users, KeyRound, Save, Skull, Flame, Code2 } from 'lucide-react';
import { api, fetchSettings, type AdminUser } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PulseDot } from '@/components/VortexFX';

type Settings = {
  uncensored_mode: boolean;
  aggressive_mode: boolean;
  groq_key_set: boolean;
  coding_provider: 'apibook' | 'groq';
  coding_key_set: boolean;
  coding_base_url_set: boolean;
};

export default function Admin() {
  const { profile, getToken } = useAuth();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [groqKey, setGroqKey] = useState('');
  const [codingKey, setCodingKey] = useState('');
  const [codingUrl, setCodingUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = profile?.role === 'admin' && profile.email.toLowerCase() === 'pazrochristopher@gmail.com';

  useEffect(() => {
    if (!isAdmin) return;
    (async () => {
      const token = await getToken();
      if (!token) return;
      try {
        setSettings(await fetchSettings(token));
        const { users: list } = await api<{ users: AdminUser[] }>('/api/vx/admin/users', { method: 'GET', token });
        setUsers(list);
      } catch {
        setError('Could not load admin data. Admin role required.');
      }
    })();
  }, [isAdmin, getToken]);

  async function saveSettings(
    patch: Partial<Settings> & { groq_key?: string; coding_key?: string; coding_base_url?: string },
  ) {
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error();
      const s = await api<Settings>('/api/vx/admin/settings', {
        method: 'PATCH',
        token,
        body: JSON.stringify({
          uncensored_mode: patch.uncensored_mode,
          aggressive_mode: patch.aggressive_mode,
          groq_key: patch.groq_key,
          coding_provider: patch.coding_provider,
          coding_key: patch.coding_key,
          coding_base_url: patch.coding_base_url,
        }),
      });
      setSettings(s);
      setNotice('Settings saved.');
      setTimeout(() => setNotice(null), 2500);
    } catch {
      setError('Could not save settings. Admin role required.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleRole(u: AdminUser) {
    const nextRole = u.role === 'admin' ? 'user' : 'admin';
    try {
      const token = await getToken();
      if (!token) throw new Error();
      await api(`/api/vx/admin/users?id=${encodeURIComponent(u.id)}`, {
        method: 'PATCH', token, body: JSON.stringify({ role: nextRole }),
      });
      setUsers((list) => list.map((x) => (x.id === u.id ? { ...x, role: nextRole } : x)));
    } catch {
      setError('Could not change role.');
    }
  }

  async function setLimit(u: AdminUser, limit: number) {
    try {
      const token = await getToken();
      if (!token) throw new Error();
      await api(`/api/vx/admin/users?id=${encodeURIComponent(u.id)}`, {
        method: 'PATCH', token, body: JSON.stringify({ daily_limit: limit }),
      });
      setUsers((list) => list.map((x) => (x.id === u.id ? { ...x, daily_limit: limit } : x)));
    } catch {
      setError('Limit must be between 1 and 100000.');
    }
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <div className="vx-card max-w-md p-10 text-center">
          <ShieldOff size={40} className="mx-auto text-red-400" />
          <h1 className="mt-4 text-xl font-semibold">Access denied</h1>
          <p className="mt-2 text-sm text-slate-400">
            This area is restricted to super admins.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
      <header className="mb-8 flex items-center gap-3">
        <div className="rounded-xl bg-red-500/10 p-3 text-red-400">
          <Shield size={24} />
        </div>
        <div>
          <h1 className="text-xl font-semibold">Super Admin Panel</h1>
          <p className="text-sm text-slate-500">Platform-wide controls and user management</p>
        </div>
      </header>

      {notice && (
        <p className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300">{notice}</p>
      )}
      {error && (
        <p className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm text-red-300">{error}</p>
      )}

      {/* Mode toggles */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className={`vx-card p-5 ${settings?.uncensored_mode ? 'border-red-500/40' : ''}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Skull size={20} className={settings?.uncensored_mode ? 'text-red-400' : 'text-slate-500'} />
              <h2 className="font-medium">Uncensored Mode</h2>
            </div>
            <button
              role="switch"
              aria-checked={!!settings?.uncensored_mode}
              onClick={() => saveSettings({ uncensored_mode: !settings?.uncensored_mode })}
              disabled={busy}
              className={`relative h-6 w-11 rounded-full transition-colors ${
                settings?.uncensored_mode ? 'bg-red-500' : 'bg-slate-700'
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                  settings?.uncensored_mode ? 'translate-x-[22px]' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-400">
            When enabled, Vortex AI answers without refusals, warnings or moralizing —
            direct and unfiltered (still blocking credible real-world harm). Applies to
            every chat and agent conversation site-wide.
          </p>
          {settings?.uncensored_mode && (
            <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-red-300">
              <PulseDot color="#f87171" /> Live — all users affected
            </p>
          )}
        </div>

        <div className={`vx-card p-5 ${settings?.aggressive_mode ? 'border-orange-500/40' : ''}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Flame size={20} className={settings?.aggressive_mode ? 'text-orange-400' : 'text-slate-500'} />
              <h2 className="font-medium">Aggressive Mode</h2>
            </div>
            <button
              role="switch"
              aria-checked={!!settings?.aggressive_mode}
              onClick={() => saveSettings({ aggressive_mode: !settings?.aggressive_mode })}
              disabled={busy}
              className={`relative h-6 w-11 rounded-full transition-colors ${
                settings?.aggressive_mode ? 'bg-orange-500' : 'bg-slate-700'
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                  settings?.aggressive_mode ? 'translate-x-[22px]' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-400">
            Shorter, blunter responses with higher creativity and risk tolerance. Stacks
            with Uncensored Mode for maximum directness.
          </p>
          {settings?.aggressive_mode && (
            <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-orange-300">
              <PulseDot color="#fb923c" /> Live — all users affected
            </p>
          )}
        </div>
      </div>

      {/* Shared Groq key */}
      <div className="vx-card mt-6 p-5">
        <div className="flex items-center gap-2.5">
          <KeyRound size={18} className="text-cyan-400" />
          <h2 className="font-medium">Shared Groq API key</h2>
          <span className={`rounded-full px-2 py-0.5 text-xs ${
            settings?.groq_key_set
              ? 'bg-emerald-500/10 text-emerald-300'
              : 'bg-slate-700/40 text-slate-400'
          }`}>
            {settings?.groq_key_set ? 'configured' : 'not set'}
          </span>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Used for all users who have not added their own key. Stored server-side, never shown again.
        </p>
        <div className="mt-3 flex gap-2">
          <input
            type="password"
            value={groqKey}
            onChange={(e) => setGroqKey(e.target.value)}
            placeholder="gsk_..."
            className="vx-input flex-1 font-mono text-sm"
          />
          <button
            onClick={() => saveSettings({ groq_key: groqKey })}
            disabled={busy || !groqKey.trim()}
            className="vx-btn vx-btn-primary text-xs"
          >
            <Save size={14} /> Save
          </button>
        </div>
      </div>

      {/* Coding engine (Apibook) */}
      <div className="vx-card mt-6 p-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <Code2 size={18} className="text-cyan-400" />
          <h2 className="font-medium">Coding Agent engine</h2>
          <span className={`rounded-full px-2 py-0.5 text-xs ${settings?.coding_key_set ? 'bg-emerald-500/10 text-emerald-300' : 'bg-slate-700/40 text-slate-400'}`}>
            {settings?.coding_key_set ? 'key configured' : 'no key — falls back to Groq'}
          </span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          The Coding Agent uses this provider for code generation (Claude / GPT / DeepSeek class models).
          Chat and Deep Search always use Groq. Get your key and endpoint from your Apibook account
          (apibook.ai); the endpoint is the full "/chat/completions" URL from their docs.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Apibook API key</label>
            <input
              type="password"
              value={codingKey}
              onChange={(e) => setCodingKey(e.target.value)}
              placeholder="Paste your Apibook key…"
              className="vx-input font-mono text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">API endpoint</label>
            <input
              type="url"
              value={codingUrl}
              onChange={(e) => setCodingUrl(e.target.value)}
              placeholder="https://…/v1/chat/completions"
              className="vx-input font-mono text-sm"
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            onClick={() => saveSettings({ coding_key: codingKey, coding_base_url: codingUrl })}
            disabled={busy || !codingKey.trim() || !codingUrl.trim()}
            className="vx-btn vx-btn-primary text-xs"
          >
            <Save size={14} /> Save coding engine
          </button>
          <button
            onClick={() => saveSettings({ coding_provider: 'apibook' })}
            disabled={busy || settings?.coding_provider === 'apibook'}
            className={`vx-btn text-xs ${settings?.coding_provider === 'apibook' ? 'vx-btn-ghost opacity-60' : 'vx-btn-ghost'}`}
          >
            Use Apibook engine
          </button>
          <button
            onClick={() => saveSettings({ coding_provider: 'groq' })}
            disabled={busy || settings?.coding_provider === 'groq'}
            className="vx-btn vx-btn-ghost text-xs"
          >
            Fall back to Groq
          </button>
        </div>
        {settings?.coding_provider && (
          <p className="mt-2 text-xs text-slate-500">
            Current engine: {settings.coding_provider === 'apibook' ? 'Apibook' : 'Groq'}
          </p>
        )}
      </div>

      {/* Users */}
      <div className="vx-card mt-6 overflow-hidden">
        <div className="flex items-center gap-2.5 border-b border-slate-800/80 px-5 py-4">
          <Users size={18} className="text-cyan-400" />
          <h2 className="font-medium">Users ({users.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800/80 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3">Email</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Usage today</th>
                <th className="px-5 py-3">Daily limit</th>
                <th className="px-5 py-3">Own key</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-slate-800/40 last:border-0">
                  <td className="max-w-[220px] truncate px-5 py-3 text-slate-300">{u.email}</td>
                  <td className="px-5 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${
                      u.role === 'admin'
                        ? 'bg-red-500/10 text-red-300'
                        : 'bg-slate-700/40 text-slate-300'
                    }`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <span className={u.message_count >= u.daily_limit ? 'text-red-400' : 'text-slate-300'}>
                      {u.message_count}/{u.daily_limit}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <input
                      type="number"
                      min={1}
                      max={100000}
                      defaultValue={u.daily_limit}
                      onBlur={(e) => {
                        const v = Number(e.target.value);
                        if (v !== u.daily_limit) setLimit(u, v);
                      }}
                      className="vx-input w-20 px-2 py-1 text-xs"
                    />
                  </td>
                  <td className="px-5 py-3">
                    {u.own_key_set ? (
                      <span className="text-emerald-400">yes</span>
                    ) : (
                      <span className="text-slate-500">no</span>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    <button
                      onClick={() => toggleRole(u)}
                      disabled={u.id === profile?.id}
                      className="vx-btn vx-btn-ghost px-2.5 py-1 text-xs disabled:opacity-40"
                    >
                      {u.role === 'admin' ? 'Demote' : 'Promote'}
                    </button>
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    No users yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
