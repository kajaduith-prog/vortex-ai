import { useEffect, useRef, useState } from 'react';
import { Download, FolderGit2, Sparkles, FileCode2, ChevronDown, Cpu } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { VortexLogo } from '@/components/VortexFX';

type GeneratedFile = { path: string; content: string; language: string };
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

const GROQ_MODEL = 'llama-3.3-70b-versatile';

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
  const re = /```(?:[\w.+-]*)?\s*(?:file:\s*)?([\w./-]+\.[a-zA-Z]{2,4})\s*\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const path = m[1];
    if (!files.some((f) => f.path === path)) {
      files.push({ path, content: m[2].trimEnd(), language: langFor(path) });
    }
  }
  return files;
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
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token || cancelled) return;
      try {
        const data = await api<{ projects: Project[] }>('/api/projects', { method: 'GET', token });
        if (!cancelled) {
          setProjects(
            (data.projects ?? []).map((p) => ({ ...p, files: (p.files as GeneratedFile[]) ?? [] })),
          );
        }
      } catch {
        // signed out or unreachable — leave the list empty
      }
      try {
        const s = await api<{ coding_provider: string; coding_key_set: boolean }>('/api/settings', { method: 'GET' });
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

      const body = await api<{ choices?: Array<{ message?: { content?: string } }> }>('/api/chat', {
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
                  `You are Vortex Agent, an expert full-stack engineer. Build a COMPLETE, working front-end project for this request: "${task}"\n\n` +
                  `Rules:\n` +
                  `- Use React 18 + TypeScript + Tailwind CSS (no other libraries).\n` +
                  `- Output EVERY file in its own fenced code block, prefaced by the exact file path as a comment on the first line, like:\n\`\`\`tsx\n// src/App.tsx\n<code>\`\`\`\n` +
                  `- Include src/App.tsx, src/main.tsx, src/index.css, and any components/hooks the app needs (at least 4 files).\n` +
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
      await api('/api/projects', {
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
      <header className="flex items-center justify-between border-b border-slate-800/60 px-5 py-3.5">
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
                <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-2.5">
                  <span className="font-mono text-xs text-cyan-300">{files[activeFile]?.path}</span>
                  <span className="text-xs text-slate-500">{files[activeFile]?.language}</span>
                </div>
                <pre className="max-h-[60vh] overflow-auto p-4 text-xs leading-relaxed text-slate-300">
                  <code>{files[activeFile]?.content}</code>
                </pre>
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
