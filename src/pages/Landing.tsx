import { useEffect, useState } from 'react';
import type { AppSettings } from '@/lib/api-types';
import { Link } from 'react-router-dom';
import { ArrowRight, Bot, Code2, Image as ImageIcon, Video, LineChart, Search, Waves, ShieldCheck } from 'lucide-react';
import { VortexBackground, VortexLogo, GlowCard, useTypewriter, PulseDot } from '@/components/VortexFX';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';

const features = [
  {
    icon: Code2,
    title: 'Powerful Coding Agent',
    desc: 'Describe an app in plain words and Vortex generates a complete, working multi-file project — components, styles, logic — like a full dev team on demand.',
    accent: '#22d3ee',
  },
  {
    icon: Bot,
    title: 'Vortex Chat',
    desc: 'A friendly, fast AI assistant powered by Groq. 200 messages a day free, or plug in your own Groq key for unlimited use.',
    accent: '#34d399',
  },
  {
    icon: Waves,
    title: 'Liquidity Flow Simulator',
    desc: 'Model how liquidity moves through token pools with adjustable flow rates, depth, and volatility. Sign in to save your runs.',
    accent: '#0ea5e9',
  },
  {
    icon: ImageIcon,
    title: 'Image Generator',
    desc: 'Turn text prompts into images with multiple styles and aspect ratios, straight from your dashboard.',
    accent: '#a78bfa',
  },
  {
    icon: Video,
    title: 'Video Editor',
    desc: 'Trim, arrange, and sequence clips on a timeline, then export your cut — all in the browser.',
    accent: '#f472b6',
  },
  {
    icon: LineChart,
    title: 'Crypto Tracker',
    desc: 'Live prices, market caps, and 24h movement for the top cryptocurrencies with watchlist support.',
    accent: '#facc15',
  },
  {
    icon: Search,
    title: 'Deep Search',
    desc: 'AI-assisted research that reads across sources and returns a synthesized answer, not a link list.',
    accent: '#fb923c',
  },
  {
    icon: ShieldCheck,
    title: 'Admin Control',
    desc: 'Super Admin Panel with Uncensored Mode and Aggressive Mode toggles, user management, and shared key configuration.',
    accent: '#f87171',
  },
];

export default function Landing() {
  const { profile } = useAuth();
  const typed = useTypewriter(['apps', 'agents', 'images', 'insights', 'anything']);
  const [settings, setSettings] = useState<AppSettings | null>(null);

  useEffect(() => {
    api<AppSettings>('/api/vx/settings', { method: 'GET' }).then(setSettings).catch(() => {});
  }, []);

  return (
    <div className="min-h-screen">
      <VortexBackground />

      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-slate-800/60 bg-[#06080f]/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <VortexLogo size={32} />
            <span className="text-lg font-bold tracking-tight">
              Vortex <span className="text-gradient">AI</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-slate-400 md:flex">
            <a href="#features" className="hover:text-cyan-300 transition-colors">Features</a>
            {settings?.uncensored_mode && (
              <span className="flex items-center gap-1.5 text-red-400">
                <PulseDot color="#f87171" /> Uncensored
              </span>
            )}
          </nav>
          <div className="flex items-center gap-3">
            {profile ? (
              <Link to="/dashboard" className="vx-btn vx-btn-primary">
                Open Dashboard <ArrowRight size={16} />
              </Link>
            ) : (
              <>
                <Link to="/login" className="vx-btn vx-btn-ghost">Sign in</Link>
                <Link to="/signup" className="vx-btn vx-btn-primary">Get started</Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative mx-auto max-w-7xl px-4 pb-20 pt-20 text-center sm:px-6 sm:pt-28">
        <div className="fade-up mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-cyan-500/25 bg-cyan-500/10 px-4 py-1.5 text-xs font-medium text-cyan-300">
          <PulseDot /> The all-in-one AI workspace
        </div>
        <h1 className="fade-up mx-auto max-w-4xl text-4xl font-extrabold leading-[1.15] tracking-tight sm:text-6xl">
          Build, generate and analyze{' '}
          <span className="text-gradient">{typed}</span>
          <span className="animate-pulse text-cyan-400">|</span>
        </h1>
        <p className="fade-up mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
          Vortex AI is one workspace for a powerful coding agent, chat, image
          generation, video editing, crypto analytics and deep research —
          friendly by default, and completely uncensored when you flip the switch.
        </p>
        <div className="fade-up mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
          {profile ? (
            <Link to="/dashboard" className="vx-btn vx-btn-primary px-8 py-3 text-base">
              Go to Dashboard <ArrowRight size={18} />
            </Link>
          ) : (
            <>
              <Link to="/signup" className="vx-btn vx-btn-primary px-8 py-3 text-base">
                Start building free <ArrowRight size={18} />
              </Link>
              <Link to="/login" className="vx-btn vx-btn-ghost px-8 py-3 text-base">
                I already have an account
              </Link>
            </>
          )}
        </div>

        {/* Fake terminal preview */}
        <GlowCard className="fade-up mx-auto mt-16 max-w-3xl text-left">
          <div className="flex items-center gap-2 border-b border-slate-800/80 px-4 py-3">
            <span className="h-3 w-3 rounded-full bg-red-400/80" />
            <span className="h-3 w-3 rounded-full bg-yellow-400/80" />
            <span className="h-3 w-3 rounded-full bg-green-400/80" />
            <span className="ml-3 text-xs text-slate-500">vortex-agent</span>
          </div>
          <div className="space-y-2 p-5 font-mono text-sm">
            <p className="text-slate-400">$ vortex generate "a habit tracker with streaks"</p>
            <p className="text-cyan-300">✓ Planning project structure…</p>
            <p className="text-emerald-300">✓ Generated 8 files (App, HabitCard, StreakChart, store…)</p>
            <p className="text-emerald-300">✓ Styling with Tailwind, wiring state…</p>
            <p className="text-slate-300">Done in 34s — your app is ready to preview.</p>
          </div>
        </GlowCard>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <h2 className="text-center text-3xl font-bold sm:text-4xl">
          Everything in <span className="text-gradient">one vortex</span>
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-center text-slate-400">
          Eight tools, one login, zero setup.
        </p>
        <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <GlowCard key={f.title} className="group p-6 transition-transform duration-300 hover:-translate-y-1">
              <div
                className="mb-4 inline-flex rounded-lg p-2.5"
                style={{ backgroundColor: `${f.accent}1a`, color: f.accent }}
              >
                <f.icon size={22} />
              </div>
              <h3 className="mb-2 font-semibold text-slate-100">{f.title}</h3>
              <p className="text-sm leading-relaxed text-slate-400">{f.desc}</p>
            </GlowCard>
          ))}
        </div>
      </section>

      <footer className="border-t border-slate-800/60 py-8 text-center text-sm text-slate-500">
        Vortex AI — build anything. © {new Date().getFullYear()}
      </footer>
    </div>
  );
}
