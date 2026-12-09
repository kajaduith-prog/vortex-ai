import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  MessageSquare, Code2, Waves, ImageIcon, Video, LineChart, Search,
  Shield, Settings, LogOut, Menu, X, Zap,
} from 'lucide-react';
import { VortexBackground, VortexLogo, PulseDot } from '@/components/VortexFX';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import type { AppSettings } from '@/lib/api-types';

const nav = [
  { to: '/dashboard/chat', label: 'Chat', icon: MessageSquare },
  { to: '/dashboard/agent', label: 'Coding Agent', icon: Code2 },
  { to: '/dashboard/liquidity', label: 'Liquidity Simulator', icon: Waves },
  { to: '/dashboard/images', label: 'Image Generator', icon: ImageIcon },
  { to: '/dashboard/video', label: 'Video Editor', icon: Video },
  { to: '/dashboard/crypto', label: 'Crypto Tracker', icon: LineChart },
  { to: '/dashboard/search', label: 'Deep Search', icon: Search },
];

function UsageMeter() {
  const { profile } = useAuth();
  if (!profile) return null;
  if (profile.role === 'admin') {
    return (
      <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-3 text-xs">
        <span className="text-slate-400">Daily messages</span>
        <span className="float-right font-medium text-emerald-400">Unlimited · Admin</span>
      </div>
    );
  }
  const pct = Math.min(100, (profile.message_count / profile.daily_limit) * 100);
  const low = pct >= 90;
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-3">
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="text-slate-400">Daily messages</span>
        <span className={low ? 'text-red-400' : 'text-cyan-300'}>
          {profile.message_count}/{profile.daily_limit}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${pct}%`,
            background: low
              ? 'linear-gradient(90deg, #f87171, #fb923c)'
              : 'linear-gradient(90deg, #0ea5e9, #22d3ee)',
          }}
        />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { profile, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    api<AppSettings>('/api/vx/settings', { method: 'GET' }).then(setSettings).catch(() => {});
  }, []);

  const isAdmin = profile?.role === 'admin' && profile.email.toLowerCase() === 'pazrochristopher@gmail.com';

  const sidebar = (
    <div className="flex h-full flex-col gap-1 p-3">
      <div className="mb-4 flex items-center justify-between px-2 pt-2">
        <NavLink to="/" className="flex items-center gap-2">
          <VortexLogo size={28} />
          <span className="font-bold">Vortex <span className="text-gradient">AI</span></span>
        </NavLink>
        <button className="rounded p-1 text-slate-400 hover:text-slate-200 md:hidden" onClick={() => setOpen(false)}>
          <X size={20} />
        </button>
      </div>

      {settings?.uncensored_mode && (
        <div className="mb-2 flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-300">
          <PulseDot color="#f87171" /> Uncensored Mode active
        </div>
      )}

      {nav.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
              isActive
                ? 'bg-cyan-500/10 text-cyan-300'
                : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
            }`
          }
        >
          <item.icon size={17} />
          {item.label}
        </NavLink>
      ))}

      <div className="mt-auto space-y-2">
        <UsageMeter />
        {isAdmin && (
          <NavLink
            to="/dashboard/admin"
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                isActive ? 'bg-red-500/10 text-red-300' : 'text-slate-400 hover:bg-slate-800/60 hover:text-red-300'
              }`
            }
          >
            <Shield size={17} /> Super Admin Panel
          </NavLink>
        )}
        <NavLink
          to="/dashboard/settings"
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
              isActive ? 'bg-cyan-500/10 text-cyan-300' : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
            }`
          }
        >
          <Settings size={17} /> Settings
        </NavLink>
        <button
          onClick={async () => {
            await signOut();
            navigate('/');
          }}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-400 transition-colors hover:bg-slate-800/60 hover:text-red-300"
        >
          <LogOut size={17} /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <VortexBackground />
      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-slate-800/60 bg-[#06080f]/85 px-4 backdrop-blur-md md:hidden">
        <button onClick={() => setOpen(true)} className="rounded p-1.5 text-slate-300 hover:text-cyan-300">
          <Menu size={22} />
        </button>
        <div className="flex items-center gap-2">
          <VortexLogo size={24} />
          <span className="font-bold">Vortex <span className="text-gradient">AI</span></span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-slate-400">
          <Zap size={14} className="text-cyan-400" />
          {profile?.role === 'admin'
            ? 'Unlimited'
            : profile?.daily_limit
              ? `${Math.max(0, profile.daily_limit - profile.message_count)} left`
              : ''}
        </div>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-72 border-r border-slate-800/80 bg-[#0b1120]">
            {sidebar}
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="fixed left-0 top-0 z-30 hidden h-screen w-64 border-r border-slate-800/60 bg-[#0b1120]/80 backdrop-blur-md md:block">
        {sidebar}
      </aside>

      <main className="md:pl-64">
        <Outlet context={{ settings }} />
      </main>
    </div>
  );
}
