import { useEffect, useRef, useState } from 'react';
import { Video, Upload, Play, Scissors, Loader2 } from 'lucide-react';

type Clip = {
  id: string;
  name: string;
  file: File;
  url: string;
  start: number;
  end: number | null;
};

export default function VideoEditor() {
  const [clips, setClips] = useState<Clip[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);

  const active = clips.find((c) => c.id === activeId) ?? null;

  useEffect(() => {
    return () => clips.forEach((c) => URL.revokeObjectURL(c.url));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function addFiles(files: FileList | null) {
    if (!files) return;
    const next: Clip[] = Array.from(files)
      .filter((f) => f.type.startsWith('video/'))
      .map((f) => ({
        id: `${f.name}-${Date.now()}-${Math.random()}`,
        name: f.name,
        file: f,
        url: URL.createObjectURL(f),
        start: 0,
        end: null,
      }));
    setClips((list) => [...list, ...next]);
    if (next[0]) setActiveId((cur) => cur ?? next[0].id);
  }

  function trimTo() {
    if (!active || !videoRef.current) return;
    const t = videoRef.current.currentTime;
    setClips((list) =>
      list.map((c) => (c.id === active.id ? { ...c, end: t } : c)),
    );
  }

  function removeClip(id: string) {
    const c = clips.find((x) => x.id === id);
    if (c) URL.revokeObjectURL(c.url);
    setClips((list) => list.filter((x) => x.id !== id));
    if (activeId === id) setActiveId(clips.find((x) => x.id !== id)?.id ?? null);
  }

  return (
    <div className="px-4 py-6 sm:px-8">
      <header className="mb-6">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <Video size={20} className="text-pink-300" /> Video Editor
        </h1>
        <p className="text-sm text-slate-500">
          Import clips, preview them, and set trim points on the timeline.
        </p>
      </header>

      <label className="vx-card flex cursor-pointer flex-col items-center gap-3 border-dashed p-10 text-center transition-colors hover:border-cyan-500/40">
        <Upload size={28} className="text-cyan-400" />
        <span className="text-sm font-medium text-slate-200">Import video clips</span>
        <span className="text-xs text-slate-500">
          Drop or click to select — MP4, WebM, MOV
        </span>
        <input
          type="file"
          accept="video/*"
          multiple
          className="hidden"
          onChange={(e) => addFiles(e.target.files)}
        />
      </label>

      {clips.length > 0 && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="vx-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-2.5">
              <span className="truncate font-mono text-xs text-cyan-300">
                {active?.name ?? 'No clip selected'}
              </span>
              <div className="flex items-center gap-2">
                <button onClick={() => active && trimTo()} disabled={!active} className="vx-btn vx-btn-ghost px-2.5 py-1 text-xs">
                  <Scissors size={13} /> Trim to playhead
                </button>
                <button
                  onClick={() => {
                    const v = videoRef.current;
                    if (!v) return;
                    if (playing) v.pause();
                    else v.play();
                    setPlaying(!playing);
                  }}
                  disabled={!active}
                  className="vx-btn vx-btn-ghost px-2.5 py-1 text-xs"
                >
                  {playing ? 'Pause' : <><Play size={13} /> Play</>}
                </button>
              </div>
            </div>
            {active ? (
              <video
                ref={videoRef}
                src={active.url}
                controls
                onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
                className="max-h-[55vh] w-full bg-black"
              />
            ) : (
              <div className="flex h-64 items-center justify-center text-sm text-slate-500">
                <Loader2 size={20} className="mr-2 animate-spin" /> Select a clip
              </div>
            )}
            {active && (
              <div className="px-4 py-3">
                <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400"
                    style={{
                      left: `${active.start > 0 ? (active.start / (active.end || active.start || 1)) * 100 : 0}%`,
                      width: active.end
                        ? `${Math.min(100, (time / active.end) * 100)}%`
                        : `${Math.min(100, (time / (videoRef.current?.duration || 1)) * 100)}%`,
                    }}
                  />
                </div>
                <div className="mt-2 flex justify-between text-xs text-slate-500">
                  <span>Playhead {time.toFixed(1)}s</span>
                  <span>
                    Trim: {active.start.toFixed(1)}s – {active.end ? active.end.toFixed(1) + 's' : 'end'}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="vx-card h-fit p-3">
            <p className="px-1 pb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
              Timeline ({clips.length})
            </p>
            <div className="space-y-1.5">
              {clips.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors ${
                    c.id === activeId
                      ? 'bg-cyan-500/10 text-cyan-300'
                      : 'text-slate-400 hover:bg-slate-800/60'
                  }`}
                >
                  <button
                    onClick={() => setActiveId(c.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <Play size={13} className="shrink-0" />
                    <span className="truncate">{c.name}</span>
                  </button>
                  <button
                    onClick={() => removeClip(c.id)}
                    className="ml-2 shrink-0 text-slate-600 hover:text-red-400"
                    aria-label="Remove clip"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
