import { useEffect, useRef, useState } from 'react';
import { Download, FolderGit2, Sparkles, FileCode2, ChevronDown, Cpu, Play, Code2, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import JSZip from 'jszip';
import { useAuth } from '@/context/AuthContext';
import { VortexLogo } from '@/components/VortexFX';

type GeneratedFile = { path: string; content: string; language: string };
type ViewMode = 'preview' | 'code';

type Project = {
  id: string;
  name: string;
  description: string | null;
  files: GeneratedFile[];
  created_at: string;
};

// Coding models available through the configured coding provider.
const CODE_MODELS = [
  { id: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5', hint: 'Best overall for complex builds' },
  { id: 'gpt-4.1', label: 'GPT-4.1', hint: 'Strong all-round coding' },
  { id: 'deepseek-chat', label: 'DeepSeek V3', hint: 'Fast and cost-effective' },
];

const IDEAS = [
  'A pomodoro timer with task list and daily stats',
  'A markdown note-taking app with folders and search',
  'A landing page for a SaaS analytics product',
  'A recipe box with tags and shopping list',
];

const LANGUAGE_BY_EXT: Record<string, string> = {
  ts: 'typescript', tsx: 'typescript', js: 'javascript', jsx: 'javascript',
  css: 'css', html: 'html', json: 'json', md: 'markdown', py: 'python', sql: 'sql',
};

function langFor(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() ?? '';
  return LANGUAGE_BY_EXT[ext] ?? 'text';
}

function extractFiles(text: string): GeneratedFile[] {
  const files: GeneratedFile[] = [];
  // Matches fenced blocks whose info string or first comment line names a file.
  const re = /```[a-zA-Z0-9]*:?\s*([\w./@-]+\.[a-zA-Z]{2,4})?\s*\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    let path = m[1] ?? '';
    let content = m[2];
    if (!path) {
      const first = content.match(/^\s*(?:\/\/|#|<!--)\s*([\w./-]+\.[a-zA-Z]{2,4})/);
      if (!first) continue;
      path = first[1];
      content = content.replace(/^\s*(?:\/\/|#|<!--)\s*[\w./-]+\.[a-zA-Z]{2,4}\s*(?:-->|:)?/, '');
    }
    if (!files.some((f) => f.path === path)) {
      files.push({ path, content: content.trimEnd(), language: langFor(path) });
    }
  }
  return files;
}

// Assembles generated files into a single runnable HTML document for the live
// preview iframe. React/Tailwind load from a CDN; every generated module is
// transpiled in-browser with Babel and resolved through a small require shim,
// so relative imports between files work like a real bundler and the actual
// src/App.tsx is rendered.
function buildPreviewDoc(files: GeneratedFile[]): string {
  const css = files.filter((f) => f.path.endsWith('.css')).map((f) => f.content).join('\n');
  const modules: Record<string, string> = {};
  for (const f of files) {
    if (!/\.(tsx|jsx|ts)$/.test(f.path)) continue;
    // The entry point is generated fresh below; css needs no module.
    if (/(^|\/)(main|index)\.(tsx|jsx|ts)$/.test(f.path)) continue;
    modules[f.path] = f.content;
    const base = f.path.replace(/^src\//, '');
    if (base !== f.path) {
      modules[base] = f.content;
      modules[`./${base}`] = f.content;
      modules[`../${base}`] = f.content;
    }
  }
  const sources = JSON.stringify(modules);

  return `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>${css ? `<style>${css}</style>` : ''}<script src="https://unpkg.com/react@18/umd/react.production.min.js" crossorigin></script>
<script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js" crossorigin></script>
<script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
<script src="https://cdn.tailwindcss.com"></script>
<style>body{margin:0;font-family:ui-sans-serif,system-ui,sans-serif;}</style>
</head><body><div id="root"></div>
<script>
var __sources = ${sources};
var __cache = {};
function __showError(msg) {
  document.getElementById('root').innerHTML = '<pre style="font:12px monospace;color:#f87171;padding:1.5rem;white-space:pre-wrap">' + String(msg).replace(/</g, '&lt;') + '</pre>';
}
function __resolve(spec) {
  if (Object.prototype.hasOwnProperty.call(__sources, spec)) return spec;
  var norm = spec.replace(/^\.?\//, '').replace(/^src\//, '');
  if (Object.prototype.hasOwnProperty.call(__sources, norm)) return norm;
  var keys = Object.keys(__sources);
  for (var i = 0; i < keys.length; i++) {
    if (keys[i] === norm || keys[i].endsWith('/' + norm)) return keys[i];
  }
  return null;
}
function __stub() {
  return new Proxy({}, { get: function (t, p) { return p === '__esModule' ? true : function () { return null; }; } });
}
function require(spec) {
  if (spec === 'react') return React;
  if (spec === 'react-dom' || spec === 'react-dom/client') return ReactDOM;
  if (spec === 'lucide-react') return __stub();
  if (!spec.startsWith('.') && !spec.startsWith('/')) return __stub();
  var path = __resolve(spec);
  if (!path) return __stub();
  if (__cache[path]) return __cache[path].exports;
  var js = Babel.transform(__sources[path], {
    presets: [['env', { modules: 'commonjs', targets: { chrome: '100' } }], 'react', 'typescript'],
    filename: path,
  }).code;
  var mod = { exports: {} };
  __cache[path] = mod;
  new Function('require', 'module', 'exports', 'React', 'ReactDOM', js)(require, mod, mod.exports, React, ReactDOM);
  return mod.exports;
}
window.addEventListener('error', function (e) { __showError(e.message); });
function __boot() {
  try {
    if (typeof React === 'undefined' || typeof ReactDOM === 'undefined' || typeof Babel === 'undefined') {
      setTimeout(__boot, 120);
      return;
    }
    var appKey = Object.keys(__sources).find(function (k) { return /(^|\/)App\.(tsx|jsx)$/.test(k); });
    if (!appKey) {
      __showError('No src/App.tsx found. Open the Code tab to inspect the generated files.');
      return;
    }
    var App = require(appKey).default;
    if (typeof App !== 'function') throw new Error('App.tsx has no default export component.');
    ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(App));
  } catch (e) {
    __showError(e && e.message ? e.message : String(e));
  }
}
__boot();
</script></body></html>`;
}

function planSummary(prompt: string): string[] {
  const base = prompt.replace(/[.?!]+$/, '');
  return [
    `Analyzing the request: "${base}"`,
    'Designing the project structure and data flow',
    'Choosing components, state shape and styling approach',
    'Writing each file with full working code',
    'Final wiring: imports, routing and polish',
  ];
}

export default function Agent() {
  const { profile, refreshProfile, getToken } = useAuth();
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<string[]>([]);
  const [stepIdx, setStepIdx] = useState(0);
  const [replyText, setReplyText] = useState('');
  const [files, setFiles] = useState<GeneratedFile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeFile, setActiveFile] = useState(0);
  const [showProjects, setShowProjects] = useState(false);
  const [model, setModel] = useState(CODE_MODELS[0].id);
  const [engineReady, setEngineReady] = useState<boolean | null>(null);
  const [view, setView] = useState<ViewMode>('preview');
  const [repoInput, setRepoInput] = useState('');
  const [repoFiles, setRepoFiles] = useState<Array<{ path: string; size: number }>>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [repoBusy, setRepoBusy] = useState(false);
  const [repoFilter, setRepoFilter] = useState('');
  const [repoError, setRepoError] = useState<string | null>(null);
  const [previewKey, setPreviewKey] = useState(0);
  const previewDoc = files.length > 0 ? buildPreviewDoc(files) : '';

  // Reload the iframe whenever the file set changes.
  useEffect(() => {
    setPreviewKey((k) => k + 1);
  }, [files]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token || cancelled) return;
      try {
        const data = await api<{ projects: Project[] }>('/api/vx/projects', { method: 'GET', token });
        if (!cancelled) {
          setProjects(
            (data.projects ?? []).map((p) => ({ ...p, files: (p.files as GeneratedFile[]) ?? [] })),
          );
        }
      } catch {
        // signed out or unreachable — leave the list empty
      }
      try {
        const s = await api<{ coding_provider: string; coding_key_set: boolean }>('/api/vx/settings', { method: 'GET' });
        if (!cancelled) setEngineReady(!!s.coding_key_set || s.coding_provider !== 'apibook');
      } catch {
        if (!cancelled) setEngineReady(null);
      }
    })();
    return () => {
      cancelled = true;
      timers.current.forEach(clearTimeout);
    };
  }, [getToken]);

  function repoCacheKey(repo: string) {
    return 'vx:repo:' + repo.toLowerCase();
  }

  async function loadRepo() {
    const repo = repoInput.trim();
    if (!repo || repoBusy) return;
    setRepoBusy(true);
    setRepoError(null);
    try {
      const cacheRaw = localStorage.getItem(repoCacheKey(repo));
      if (cacheRaw) {
        const cached = JSON.parse(cacheRaw) as { at: number; files: Array<{ path: string; size: number }> };
        if (Date.now() - cached.at < 30 * 60 * 1000 && Array.isArray(cached.files)) {
          setRepoFiles(cached.files);
          setSelected(new Set(cached.files.slice(0, 40).map((f) => f.path)));
          return;
        }
      }
    } catch { /* cache unreadable — refetch */ }
    try {
      const token = await getToken();
      if (!token) throw new Error('Sign in to load a repository.');
      const pat = localStorage.getItem('vx:github-pat') ?? '';
      const data = await api<{ files: Array<{ path: string; size: number }>; error?: string }>('/api/vx/repotree', {
        method: 'POST', token,
        body: JSON.stringify({ repo, pat: pat || undefined }),
      });
      setRepoFiles(data.files ?? []);
      setSelected(new Set((data.files ?? []).slice(0, 40).map((f) => f.path)));
      try {
        localStorage.setItem(repoCacheKey(repo), JSON.stringify({ at: Date.now(), files: data.files ?? [] }));
      } catch { /* storage full */ }
    } catch (err) {
      setRepoError(err instanceof Error ? err.message : 'Could not load the repository.');
    } finally {
      setRepoBusy(false);
    }
  }

  async function loadProject(p: Project) {
    setFiles(p.files);
    setReplyText('');
    setSteps([]);
    setStepIdx(0);
    setActiveFile(0);
    setShowProjects(false);
  }

  async function generate() {
    const task = prompt.trim();
    if (!task || busy) return;
    setBusy(true);
    setError(null);
    setSteps(planSummary(task));
    setStepIdx(0);
    setReplyText('');
    setFiles([]);
    setActiveFile(0);

    const plan = planSummary(task);
    plan.forEach((_, i) => {
      if (i === 0) return;
      const t = setTimeout(() => setStepIdx(i), i * 900);
      timers.current.push(t);
    });

    try {
      const token = await getToken();
      if (!token) throw new Error('Please sign in to use the coding agent.');

      let repoContext = '';
      if (selected.size > 0) {
        const token2 = await getToken();
        const pat = localStorage.getItem('vx:github-pat') ?? '';
        const repo = repoInput.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/, '');
        const parts = repo.split('/');
        if (token2 && parts.length >= 2) {
          try {
            const raw = await fetch(`https://raw.githubusercontent.com/${parts[0]}/${parts[1]}/HEAD/${encodeURIComponent('')}`).catch(() => null);
            void raw;
            const wanted = Array.from(selected).slice(0, 40);
            const contents: string[] = [];
            for (const path of wanted) {
              try {
                const fr = await fetch(`https://raw.githubusercontent.com/${parts[0]}/${parts[1]}/HEAD/${path.split('/').map(encodeURIComponent).join('/')}`);
                if (fr.ok) contents.push(`--- ${path} ---\n` + (await fr.text()).slice(0, 6000));
              } catch { /* skip missing file */ }
            }
            if (contents.length) repoContext = `\n\nExisting repository context (reference these files and conventions):\n\n${contents.join('\n\n')}`;
          } catch { /* context optional */ }
        }
        void pat;
      }

      const body = await api<{ choices?: Array<{ message?: { content?: string } }> }>('/api/vx/chat', {
        method: 'POST',
        token,
        body: JSON.stringify({
          mode: 'coding',
          model,
          max_tokens: 8000,
          messages: [
              {
                role: 'user',
                content:
                  `You are Vortex Agent, an expert full-stack engineer. Build a COMPLETE, working front-end project for this request: "${task}"${repoContext}\n\n` +
                  `Rules:\n` +
                  `- Use React 18 + TypeScript + Tailwind CSS (no other libraries). Do not import from lucide-react or other icon packs — use inline SVG or unicode symbols instead, since the preview sandbox does not include them.\n` +
                  `- Output EVERY file in its own fenced code block, prefaced by the exact file path as a comment on the first line, like:\n\`\`\`tsx\n// src/App.tsx\n<code>\`\`\`\n` +
                  `- Include src/App.tsx, src/main.tsx, src/index.css, and any components/hooks the app needs (at least 4 files).\n` +
                  `- In src/main.tsx, do NOT render anything or call createRoot — define the App component in src/App.tsx with a default export; the preview renders it automatically.\n` +
                  `- Code must be complete and runnable — no TODOs, no placeholders, no omissions.\n` +
                  `- After the code blocks, add one short paragraph starting with "SUMMARY:" describing what you built.`,
              },
            ],
          }),
      });

      const text: string = body?.choices?.[0]?.message?.content ?? '';
      if (!text) throw new Error('The agent returned an empty response. Try again.');

      setReplyText(text);
      const extracted = extractFiles(text);
      if (extracted.length === 0) {
        throw new Error('The agent did not return any files. Please rephrase and try again.');
      }
      setFiles(extracted);

      const name = task.length > 50 ? task.slice(0, 50) + '…' : task;
      const summaryMatch = text.match(/SUMMARY:\s*([\s\S]+)$/);
      await api('/api/vx/projects', {
        method: 'POST',
        token,
        body: JSON.stringify({
          name,
          description: summaryMatch ? summaryMatch[1].trim().slice(0, 500) : null,
          prompt: task,
          files: extracted,
        }),
      });
      await refreshProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed. Please try again.');
    } finally {
      timers.current.forEach(clearTimeout);
      setBusy(false);
      setStepIdx(plan.length);
    }
  }

  const download = () => {
    const bundle = files
      .map((f) => `// ===== ${f.path} =====\n${f.content}`)
      .join('\n\n');
    const blob = new Blob([bundle], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vortex-project.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col md:h-screen">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/60 px-4 py-3 sm:px-5 sm:py-3.5">
        <div>
          <h1 className="flex items-center gap-2 font-semibold">
            <Sparkles size={18} className="text-cyan-400" /> Coding Agent
          </h1>
          <p className="text-xs text-slate-500">Full project generation, file by file</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300">
            <Cpu size={14} className="text-cyan-400" />
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              disabled={busy}
              className="bg-transparent text-xs outline-none"
            >
              {CODE_MODELS.map((m) => (
                <option key={m.id} value={m.id} className="bg-slate-900">
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          {projects.length > 0 && (
            <button
              onClick={() => setShowProjects((s) => !s)}
              className="vx-btn vx-btn-ghost px-3 py-1.5 text-xs"
            >
              <FolderGit2 size={14} /> Projects ({projects.length})
              <ChevronDown size={14} className={showProjects ? 'rotate-180 transition-transform' : 'transition-transform'} />
            </button>
          )}
        </div>
      </header>

      {engineReady === false && (
        <p className="border-b border-amber-500/20 bg-amber-500/5 px-5 py-2 text-xs text-amber-300">
          The advanced coding engine is not configured yet — builds will run on Groq. An admin can add the
          Apibook key in the Admin Panel.
        </p>
      )}

      {showProjects && (
        <div className="border-b border-slate-800/60 bg-slate-900/40 px-5 py-3">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p) => (
              <button
                key={p.id}
                onClick={() => loadProject(p)}
                className="vx-card px-3 py-2 text-left text-sm text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200"
              >
                <span className="line-clamp-1">{p.name}</span>
                <span className="text-xs text-slate-500">
                  {p.files.length} files · {new Date(p.created_at).toLocaleDateString()}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-5xl">
          {/* Repository context */}
          <div className="vx-card mb-4 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <FolderGit2 size={16} className="text-cyan-400" />
              <input
                value={repoInput}
                onChange={(e) => setRepoInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void loadRepo(); } }}
                disabled={repoBusy || busy}
                placeholder="GitHub repo — owner/name, URL, or owner/name/branch"
                className="vx-input min-w-0 flex-1 font-mono text-xs sm:min-w-[220px]"
              />
              <button type="button" onClick={() => void loadRepo()} disabled={repoBusy || busy || !repoInput.trim()} className="vx-btn vx-btn-ghost px-3 py-1.5 text-xs">
                {repoBusy ? 'Loading…' : 'Load tree'}
              </button>
            </div>
            {repoError && <p className="mt-2 text-xs text-red-300">{repoError}</p>}
            {repoFiles.length > 0 && (
              <div className="mt-3">
                <input
                  value={repoFilter}
                  onChange={(e) => setRepoFilter(e.target.value)}
                  placeholder="Filter files…"
                  className="vx-input mb-2 text-xs"
                />
                <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-800 p-2">
                  {repoFiles
                    .filter((f) => !repoFilter || f.path.toLowerCase().includes(repoFilter.toLowerCase()))
                    .map((f) => (
                      <label key={f.path} className="flex items-center gap-2 rounded px-1.5 py-1 text-xs text-slate-300 hover:bg-slate-800/50">
                        <input
                          type="checkbox"
                          checked={selected.has(f.path)}
                          onChange={() => setSelected((s) => {
                            const next = new Set(s);
                            if (next.has(f.path)) next.delete(f.path); else next.add(f.path);
                            return next;
                          })}
                        />
                        <span className="truncate font-mono">{f.path}</span>
                        <span className="ml-auto shrink-0 text-slate-600">{(f.size / 1024).toFixed(1)} KB</span>
                      </label>
                    ))}
                </div>
                <p className="mt-2 text-[11px] text-slate-500">
                  {selected.size} of {repoFiles.length} files selected
                  {selected.size > repoFiles.length * 0.6 && ' — large context: slower and less focused'}
                </p>
              </div>
            )}
          </div>

          {/* Prompt */}
          <div className="vx-card p-4">
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={busy}
              placeholder='Describe the app you want, e.g. "A kanban board with drag-and-drop and dark mode"'
              className="vx-input resize-none"
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                onClick={generate}
                disabled={busy || !prompt.trim()}
                className="vx-btn vx-btn-primary"
              >
                {busy ? 'Building…' : 'Generate project'}
              </button>
              {files.length > 0 && (
                <button onClick={download} className="vx-btn vx-btn-ghost">
                  <Download size={15} /> Download all files
                </button>
              )}
              {IDEAS.map((idea) => (
                <button
                  key={idea}
                  onClick={() => setPrompt(idea)}
                  disabled={busy}
                  className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-400 transition-colors hover:border-cyan-500/40 hover:text-cyan-300"
                >
                  {idea}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {error}
            </p>
          )}

          {/* Build progress */}
          {steps.length > 0 && (
            <div className="vx-card mt-4 p-4">
              <h3 className="mb-3 text-sm font-medium text-slate-300">Agent plan</h3>
              <ol className="space-y-2">
                {steps.map((s, i) => (
                  <li key={s} className="flex items-center gap-2.5 text-sm">
                    {busy && i === stepIdx ? (
                      <span className="h-2 w-2 animate-ping rounded-full bg-cyan-400" />
                    ) : i < stepIdx || (!busy && files.length > 0) ? (
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    ) : (
                      <span className="h-2 w-2 rounded-full bg-slate-600" />
                    )}
                    <span className={i <= stepIdx ? 'text-slate-200' : 'text-slate-500'}>{s}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Output */}
          {files.length > 0 && (
            <div className="mt-4 grid gap-4 lg:grid-cols-[240px_1fr]">
              <div className="vx-card h-fit p-2">
                <p className="px-2 py-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">
                  {files.length} files
                </p>
                {files.map((f, i) => (
                  <button
                    key={f.path}
                    onClick={() => setActiveFile(i)}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                      i === activeFile
                        ? 'bg-cyan-500/10 text-cyan-300'
                        : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                    }`}
                  >
                    <FileCode2 size={15} />
                    <span className="truncate">{f.path}</span>
                  </button>
                ))}
              </div>
              <div className="vx-card overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-2">
                  <div className="flex items-center gap-1 rounded-lg bg-slate-800/60 p-0.5">
                    <button
                      onClick={() => setView('preview')}
                      className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                        view === 'preview' ? 'bg-cyan-500/15 text-cyan-300' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Play size={12} /> Preview
                    </button>
                    <button
                      onClick={() => setView('code')}
                      className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                        view === 'code' ? 'bg-cyan-500/15 text-cyan-300' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Code2 size={12} /> Code
                    </button>
                  </div>
                  {view === 'code' ? (
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-cyan-300">{files[activeFile]?.path}</span>
                      <span className="text-xs text-slate-500">{files[activeFile]?.language}</span>
                    </div>
                  ) : (
                    <button
                      onClick={() => setPreviewKey((k) => k + 1)}
                      className="flex items-center gap-1 text-xs text-slate-400 transition-colors hover:text-cyan-300"
                    >
                      <RefreshCw size={12} /> Reload
                    </button>
                  )}
                </div>

                {view === 'preview' ? (
                  <iframe
                    key={previewKey}
                    title="Live preview"
                    srcDoc={previewDoc}
                    sandbox="allow-scripts allow-modals allow-forms allow-popups"
                    className="h-[50vh] w-full border-0 bg-white sm:h-[60vh]"
                  />
                ) : (
                  <pre className="max-h-[50vh] overflow-auto p-4 text-xs leading-relaxed text-slate-300 sm:max-h-[60vh]">
                    <code>{files[activeFile]?.content}</code>
                  </pre>
                )}
              </div>
            </div>
          )}

          {busy && files.length === 0 && (
            <div className="mt-6 flex items-center gap-3 text-sm text-slate-400">
              <VortexLogo size={28} /> Vortex Agent is building your project…
            </div>
          )}

          {replyText && files.length === 0 && !busy && (
            <div className="vx-card mt-4 whitespace-pre-wrap p-4 text-sm text-slate-300">
              {replyText}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
