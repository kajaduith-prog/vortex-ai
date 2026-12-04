import { useState, type FormEvent } from 'react';
import { ImageIcon, Sparkles, Download, Loader2 } from 'lucide-react';
import { VortexLogo } from '@/components/VortexFX';
import { useAuth } from '@/context/AuthContext';
import GroqKeyModal from '@/components/GroqKeyModal';

type GenImage = { url: string; prompt: string; style: string };

const STYLES = [
  { id: 'photorealistic', label: 'Photorealistic' },
  { id: 'digital-art', label: 'Digital art' },
  { id: 'anime', label: 'Anime' },
  { id: '3d-render', label: '3D render' },
  { id: 'watercolor', label: 'Watercolor' },
  { id: 'cyberpunk', label: 'Cyberpunk' },
];

export default function Images() {
  const { profile } = useAuth();
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState(STYLES[0].id);
  const [ratio, setRatio] = useState('1200x800');
  const [busy, setBusy] = useState(false);
  const [images, setImages] = useState<GenImage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showKeyModal, setShowKeyModal] = useState(false);

  async function generate(e: FormEvent) {
    e.preventDefault();
    if (!prompt.trim() || busy) return;
    setBusy(true);
    setError(null);

    const [w, h] = ratio.split('x').map(Number);
    try {
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(
        `${prompt}, ${style} style, high detail, vortex ai`,
      )}?width=${w}&height=${h}&seed=${Math.floor(Math.random() * 1e9)}&nologo=true`;

      // Preload so we only show finished images
      await new Promise<void>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('The image service is busy. Try again.'));
        img.src = url;
      });

      setImages((list) => [{ url, prompt, style }, ...list].slice(0, 24));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-4 py-6 sm:px-8">
      <header className="mb-6">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <ImageIcon size={20} className="text-violet-300" /> Image Generator
        </h1>
        <p className="text-sm text-slate-500">Text to image, six styles, instant results.</p>
      </header>

      <form onSubmit={generate} className="vx-card space-y-4 p-5">
        <textarea
          rows={2}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="A glass vortex floating above a neon city, volumetric light…"
          className="vx-input resize-none"
        />
        <div className="flex flex-wrap gap-2">
          {STYLES.map((s) => (
            <button
              type="button"
              key={s.id}
              onClick={() => setStyle(s.id)}
              className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                style === s.id
                  ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-300'
                  : 'border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={ratio}
            onChange={(e) => setRatio(e.target.value)}
            className="vx-input w-auto text-sm"
          >
            <option value="1200x800">Landscape 3:2</option>
            <option value="800x1200">Portrait 2:3</option>
            <option value="1024x1024">Square 1:1</option>
            <option value="1280x720">Wide 16:9</option>
          </select>
          <button type="submit" disabled={busy || !prompt.trim()} className="vx-btn vx-btn-primary">
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            {busy ? 'Generating…' : 'Generate'}
          </button>
          {profile?.role !== 'admin' && (
            <button type="button" onClick={() => setShowKeyModal(true)} className="vx-btn vx-btn-ghost text-xs">
              Groq key
            </button>
          )}
        </div>
        {error && (
          <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}
      </form>

      {images.length === 0 && !busy && (
        <div className="py-16 text-center text-slate-500">
          <VortexLogo size={48} />
          <p className="mt-4 text-sm">Describe an image above and it will appear here.</p>
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {images.map((img, i) => (
          <div key={`${img.url}-${i}`} className="vx-card fade-up group overflow-hidden">
            <img src={img.url} alt={img.prompt} className="aspect-[3/2] w-full object-cover" />
            <div className="flex items-center justify-between gap-2 p-3">
              <p className="line-clamp-1 text-xs text-slate-400">{img.prompt}</p>
              <a
                href={img.url}
                target="_blank"
                rel="noreferrer"
                download
                className="shrink-0 rounded p-1.5 text-slate-400 hover:text-cyan-300"
                aria-label="Download"
              >
                <Download size={15} />
              </a>
            </div>
          </div>
        ))}
      </div>

      {showKeyModal && <GroqKeyModal onClose={() => setShowKeyModal(false)} />}
    </div>
  );
}
