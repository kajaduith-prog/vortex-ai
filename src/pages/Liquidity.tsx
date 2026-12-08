import { useMemo, useState, type FormEvent } from 'react';
import { Waves, Save, Play } from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend,
} from 'recharts';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { VortexBackground, VortexLogo } from '@/components/VortexFX';

function simulate(params: {
  poolDepth: number;
  flowRate: number;
  volatility: number;
  slippage: number;
  hours: number;
}) {
  const { poolDepth, flowRate, volatility, slippage, hours } = params;
  const series: {
    hour: number; depth: number; inflow: number; outflow: number; price: number;
  }[] = [];
  let depth = poolDepth;
  let price = 1;
  let seed = 42;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  for (let h = 0; h <= hours; h++) {
    const shock = (rand() - 0.5) * 2 * volatility;
    const inflow = flowRate * (1 + shock);
    const outflow = flowRate * (1 - shock) * (1 + slippage * (depth < poolDepth * 0.5 ? 2 : 1));
    const net = inflow - outflow;
    depth = Math.max(depth + net, poolDepth * 0.05);
    price = Math.max(price * (1 + net / poolDepth / 4 + shock / 40), 0.01);
    series.push({
      hour: h,
      depth: Math.round(depth),
      inflow: Math.round(inflow),
      outflow: Math.round(outflow),
      price: Number(price.toFixed(4)),
    });
  }
  return series;
}

export default function Liquidity() {
  const { profile, getToken } = useAuth();
  const [poolDepth, setPoolDepth] = useState(1_000_000);
  const [flowRate, setFlowRate] = useState(25_000);
  const [volatility, setVolatility] = useState(0.4);
  const [slippage, setSlippage] = useState(0.1);
  const [hours, setHours] = useState(72);
  const [saved, setSaved] = useState<string | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);

  const series = useMemo(
    () => simulate({ poolDepth, flowRate, volatility, slippage, hours }),
    [poolDepth, flowRate, volatility, slippage, hours],
  );
  const last = series[series.length - 1];
  const minDepth = Math.min(...series.map((s) => s.depth));
  const maxPrice = Math.max(...series.map((s) => s.price));
  const minPrice = Math.min(...series.map((s) => s.price));

  async function saveRun() {
    setSaveBusy(true);
    const params = { poolDepth, flowRate, volatility, slippage, hours };
    const result = { minDepth, maxPrice, minPrice, endDepth: last?.depth, endPrice: last?.price };
    try {
      const token = await getToken();
      if (!token) throw new Error();
      const data = await api<{ id: string }>('/api/vx/simulations', {
        method: 'POST',
        token,
        body: JSON.stringify({ name: `Run ${new Date().toLocaleString()}`, params, result }),
      });
      setSaved(`Saved (id ${data.id.slice(0, 8)}…)`);
    } catch {
      setSaved('Sign in to save your runs.');
    } finally {
      setSaveBusy(false);
      setTimeout(() => setSaved(null), 3000);
    }
  }

  if (!profile) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <VortexBackground />
        <div className="vx-card fade-up max-w-md p-10 text-center">
          <VortexLogo size={52} />
          <h1 className="mt-4 text-xl font-semibold">Sign in required</h1>
          <p className="mt-2 text-sm text-slate-400">
            The Liquidity Flow Simulator is available to signed-in members. Create a
            free account to model liquidity flows and save your runs.
          </p>
          <a href="/login" className="vx-btn vx-btn-primary mt-6 w-full justify-center py-2.5">
            Sign in to continue
          </a>
        </div>
      </div>
    );
  }

  const field = (label: string, value: number, set: (n: number) => void,
    min: number, max: number, step: number, fmt: (n: number) => string) => (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono text-cyan-300">{fmt(value)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => set(Number(e.target.value))}
        className="w-full accent-cyan-400"
      />
    </div>
  );

  return (
    <div className="px-4 py-6 sm:px-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            <Waves size={20} className="text-cyan-400" /> Liquidity Flow Simulator
          </h1>
          <p className="text-sm text-slate-500">
            Model inflows, outflows and price drift across your pool.
          </p>
        </div>
        <button onClick={saveRun} disabled={saveBusy} className="vx-btn vx-btn-ghost text-xs">
          <Save size={14} /> {saveBusy ? 'Saving…' : 'Save run'}
        </button>
      </header>
      {saved && (
        <p className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300">
          {saved}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="vx-card h-fit space-y-5 p-5">
          <h2 className="text-sm font-medium text-slate-300">Parameters</h2>
          {field('Pool depth ($)', poolDepth, setPoolDepth, 100000, 10000000, 50000, (n) => `$${n.toLocaleString()}`)}
          {field('Flow rate / hour ($)', flowRate, setFlowRate, 1000, 200000, 1000, (n) => `$${n.toLocaleString()}`)}
          {field('Volatility', volatility, setVolatility, 0, 1, 0.05, (n) => n.toFixed(2))}
          {field('Slippage factor', slippage, setSlippage, 0, 1, 0.05, (n) => n.toFixed(2))}
          {field('Horizon (hours)', hours, setHours, 12, 168, 12, (n) => `${n}h`)}
          <button onClick={() => setVolatility(Math.random())} className="vx-btn vx-btn-ghost w-full text-xs">
            <Play size={13} /> Randomize volatility
          </button>
        </div>

        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: 'End depth', value: `$${last?.depth.toLocaleString()}` },
              { label: 'Min depth', value: `$${minDepth.toLocaleString()}` },
              { label: 'End price', value: `$${last?.price}` },
              { label: 'Price range', value: `$${minPrice}–$${maxPrice}` },
            ].map((s) => (
              <div key={s.label} className="vx-card p-4">
                <p className="text-xs text-slate-500">{s.label}</p>
                <p className="mt-1 font-mono text-lg text-cyan-300">{s.value}</p>
              </div>
            ))}
          </div>

          <div className="vx-card p-4">
            <h2 className="mb-3 text-sm font-medium text-slate-300">Pool depth over time</h2>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="hour" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0b1120', border: '1px solid #1e293b', borderRadius: 8 }}
                  labelFormatter={(h) => `Hour ${h}`}
                />
                <Legend />
                <Line type="monotone" dataKey="depth" name="Depth" stroke="#22d3ee" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="inflow" name="Inflow" stroke="#34d399" dot={false} strokeWidth={1.5} />
                <Line type="monotone" dataKey="outflow" name="Outflow" stroke="#f87171" dot={false} strokeWidth={1.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="vx-card p-4">
            <h2 className="mb-3 text-sm font-medium text-slate-300">Implied price</h2>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="hour" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} domain={['auto', 'auto']} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0b1120', border: '1px solid #1e293b', borderRadius: 8 }}
                  labelFormatter={(h) => `Hour ${h}`}
                />
                <Line type="monotone" dataKey="price" name="Price" stroke="#facc15" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
