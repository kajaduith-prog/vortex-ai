import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import { ImageIcon, Sparkles, Download, Loader2, Upload, Wand2, X } from 'lucide-react';
import { VortexLogo } from '@/components/VortexFX';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import GroqKeyModal from '@/components/GroqKeyModal';

type GenImage = { url: string; prompt: string; style: string };
type Mode = 'generate' | 'edit';

const STYLES = [
  { id: 'photorealistic', label: 'Photorealistic' },
  { id: 'digital-art', label: 'Digital art' },
  { id: 'anime', label: 'Anime' },
  { id: '3d-render', label: '3D render' },
  { id: 'watercolor', label: 'Watercolor' },
  { id: 'cyberpunk', label: 'Cyberpunk' },
];

const QUICK_EDITS = [
  'Remove the background',
  'Change the background to a beach at sunset',
  'Enhance the details and sharpness',
  'Turn it into a watercolor painting',
  'Remove the text and logos',
  'Make it look like a movie scene',
];

const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export default function Images() {
  const { profile, getToken } = useAuth();
  const [mode, setMode] = useState<Mode>('generate');
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState(STYLES[0].id);
  const [ratio, setRatio] = useState('1200x800');
  const [busy, setBusy] = useState(false);
  const [images, setImages] = useState<GenImage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [sourceImage, setSourceImage] = useState<string | null>(null);
  const [sourceName, setSourceName] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  function readFile(file: File) {
    setError(null);
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError('Unsupported file. Use a PNG, JPEG or WebP image.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('That image is too large. Use one under 3 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSourceImage(typeof reader.result === 'string' ? reader.result : null);
      setSourceName(file.name);
    };
    reader.onerror = () => setError('Could not read that file. Try again.');
    reader.readAsDataURL(file);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) readFile(file);
  }

  function clearSource() {
    setSourceImage(null);
    setSourceName(null);
    if (fileInput.current) fileInput.current.value = '';
  }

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

  async function edit(e: FormEvent) {
    e.preventDefault();
    if (!prompt.trim() || !sourceImage || busy) return;
    setBusy(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Please sign in to edit images.');
      const data = await api<{ image?: string; text?: string }>('/api/vx/image', {
        method: 'POST',
        token,
        body: JSON.stringify({ image: sourceImage, prompt }),
      });
      if (data.image) {
        setImages((list) => [{ url: data.image!, prompt, style: 'edited' }, ...list].slice(0, 24));
      } else {
        setError(data.text ?? 'The edit could not be completed. Try a different instruction.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Editing failed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-4 py-6 sm:px-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            <ImageIcon size={20} className="text-violet-300" /> Image Studio
          </h1>
          <p className="text-sm text-slate-500">Generate from text, or upload a photo and edit it with words.</p>
        </div>
        <div className="flex items-center gap-1 rounded-lg bg-slate-800/60 p-0.5">
          {(['generate', 'edit'] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => { setMode(m); setError(null); }}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === m ? 'bg-violet-500/20 text-violet-200' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {m === 'generate' ? <Sparkles size={13} /> : <Wand2 size={13} />}
              {m === 'generate' ? 'Generate' : 'Edit'}
            </button>
          ))}
        </div>
      </header>

      {mode === 'generate' ? (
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
      ) : (
        <form onSubmit={edit} className="vx-card space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
            <div
              onDrop={onDrop}
              onDragOver={(e) => e.preventDefault()}
              onClick={() => fileInput.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-700 p-4 text-center transition-colors hover:border-violet-500/50"
            >
              {sourceImage ? (
                <div className="relative w-full">
                  <img src={sourceImage} alt="Upload preview" className="max-h-40 w-full rounded-lg object-contain" />
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); clearSource(); }}
                    className="absolute -right-2 -top-2 rounded-full bg-red-500 p-1 text-white shadow"
                    aria-label="Remove image"
                  >
                    <X size={12} />
                  </button>
                </div>
              ) : (
                <>
                  <Upload size={22} className="text-slate-500" />
                  <p className="mt-2 text-xs text-slate-400">Click or drag an image here</p>
                  <p className="mt-1 text-[11px] text-slate-600">PNG, JPEG or WebP · up to 3 MB</p>
                </>
              )}
              <input
                ref={fileInput}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) readFile(f);
                }}
              />
            </div>
            <div className="flex flex-col gap-3">
              <textarea
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe the edit: change the background to a mountain lake, remove the person on the left, make it look vintage…"
                className="vx-input flex-1 resize-none"
              />
              <div className="flex flex-wrap gap-2">
                {QUICK_EDITS.map((q) => (
                  <button
                    type="button"
                    key={q}
                    onClick={() => setPrompt(q)}
                    disabled={busy}
                    className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-400 transition-colors hover:border-violet-500/40 hover:text-violet-200"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={busy || !prompt.trim() || !sourceImage}
              className="vx-btn vx-btn-primary"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />}
              {busy ? 'Editing…' : 'Apply edit'}
            </button>
            <p className="text-xs text-slate-500">Powered by Gemini image editing</p>
          </div>
          {error && (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {error}
            </p>
          )}
        </form>
      )}

      {images.length === 0 && !busy && (
        <div className="py-16 text-center text-slate-500">
          <VortexLogo size={48} />
          <p className="mt-4 text-sm">
            {mode === 'generate'
              ? 'Describe an image above and it will appear here.'
              : 'Upload an image and describe the edit you want.'}
          </p>
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {images.map((img, i) => (
          <div key={`${img.url.slice(0, 60)}-${i}`} className="vx-card fade-up group overflow-hidden">
            <img src={img.url} alt={img.prompt} className="aspect-[3/2] w-full object-cover" />
            <div className="flex items-center justify-between gap-2 p-3">
              <p className="line-clamp-1 text-xs text-slate-400">{img.prompt}</p>
              <a
                href={img.url}
                target="_blank"
                rel="noreferrer"
                download={img.style === 'edited' ? `vortex-edit-${i + 1}.png` : undefined}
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
