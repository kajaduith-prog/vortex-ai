import { useEffect, useState } from 'react';
import { LineChart, TrendingUp, TrendingDown, RefreshCw, Star } from 'lucide-react';

type Coin = {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number;
  market_cap: number;
  price_change_percentage_24h: number;
};

const FALLBACK: Coin[] = [];

function formatUsd(n: number): string {
  return n >= 1
    ? `$${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
    : `$${n.toPrecision(4)}`;
}

function fmtCap(n: number): string {
  if (n >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  return `$${n.toLocaleString()}`;
}

export default function Crypto() {
  const [coins, setCoins] = useState<Coin[]>(FALLBACK);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [watchlist, setWatchlist] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('vortex-watchlist') ?? '[]') as string[];
    } catch {
      return [];
    }
  });
  const [updated, setUpdated] = useState<Date | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=50&page=1&sparkline=false&price_change_percentage=24h'
      );
      if (!res.ok) throw new Error(`Market data unavailable (${res.status})`);
      const data: Coin[] = await res.json();
      if (!Array.isArray(data) || data.length === 0) throw new Error('Market data unavailable');
      setCoins(data);
      setUpdated(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load market data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, []);

  function toggleWatch(id: string) {
    setWatchlist((w) => {
      const next = w.includes(id) ? w.filter((x) => x !== id) : [...w, id];
      localStorage.setItem('vortex-watchlist', JSON.stringify(next));
      return next;
    });
  }

  const sorted = [...coins].sort(
    (a, b) => Number(watchlist.includes(b.id)) - Number(watchlist.includes(a.id))
  );

  return (
    <div className="px-4 py-6 sm:px-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            <LineChart size={20} className="text-yellow-300" /> Crypto Tracker
          </h1>
          <p className="text-sm text-slate-500">
            Top 50 by market cap{updated ? ` · updated ${updated.toLocaleTimeString()}` : ''}
          </p>
        </div>
        <button onClick={load} disabled={loading} className="vx-btn vx-btn-ghost text-xs">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </header>

      {error && (
        <p className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </p>
      )}

      <div className="vx-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800/80 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 w-8"></th>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Coin</th>
                <th className="px-4 py-3 text-right">Price</th>
                <th className="px-4 py-3 text-right">24h</th>
                <th className="px-4 py-3 text-right">Market cap</th>
              </tr>
            </thead>
            <tbody>
              {loading && coins.length === 0
                ? Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i} className="border-b border-slate-800/40">
                      <td colSpan={6} className="px-4 py-3">
                        <div className="h-4 w-full animate-pulse rounded bg-slate-800/60" />
                      </td>
                    </tr>
                  ))
                : sorted.map((c, i) => {
                    const up = c.price_change_percentage_24h >= 0;
                    const watched = watchlist.includes(c.id);
                    return (
                      <tr key={c.id} className="border-b border-slate-800/40 last:border-0 hover:bg-slate-800/30">
                        <td className="px-4 py-3">
                          <button
                            onClick={() => toggleWatch(c.id)}
                            aria-label={watched ? 'Remove from watchlist' : 'Add to watchlist'}
                            className={watched ? 'text-yellow-400' : 'text-slate-600 hover:text-yellow-300'}
                          >
                            <Star size={15} fill={watched ? 'currentColor' : 'none'} />
                          </button>
                        </td>
                        <td className="px-4 py-3 text-slate-500">{i + 1}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <img src={c.image} alt="" className="h-6 w-6 rounded-full" />
                            <span className="font-medium text-slate-200">{c.name}</span>
                            <span className="text-xs uppercase text-slate-500">{c.symbol}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right text-slate-200">{formatUsd(c.current_price)}</td>
                        <td className={`px-4 py-3 text-right ${up ? 'text-emerald-400' : 'text-red-400'}`}>
                          <span className="inline-flex items-center gap-1">
                            {up ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                            {Math.abs(c.price_change_percentage_24h).toFixed(2)}%
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right text-slate-400">{fmtCap(c.market_cap)}</td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
