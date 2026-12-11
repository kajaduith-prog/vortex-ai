import { useMemo, useState } from 'react';
import { Check, ChevronDown, Copy, Download, FileCode2 } from 'lucide-react';
import JSZip from 'jszip';

export type CodeSnippet = { filename: string; language: string; code: string };

const EXT_BY_LANG: Record<string, string> = {
  typescript: 'ts', javascript: 'js', python: 'py', html: 'html', css: 'css',
  json: 'json', markdown: 'md', sql: 'sql', bash: 'sh', shell: 'sh', yaml: 'yml',
};

export function parseFences(markdown: string): CodeSnippet[] {
  const out: CodeSnippet[] = [];
  const re = /```([a-zA-Z0-9_+.-]*)?(?::([^\n]+))?\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(markdown)) !== null) {
    const lang = (m[1] || 'text').toLowerCase();
    let filename = (m[2] || '').trim();
    if (!filename || filename.startsWith('//') || /[\s]/.test(filename)) {
      const ext = EXT_BY_LANG[lang] ?? (lang === 'text' ? 'txt' : lang.replace(/[^a-z0-9]/g, ''));
      filename = `snippet.${ext || 'txt'}`;
    }
    out.push({ filename, language: lang, code: m[3] });
  }
  return out;
}

function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  return new Promise((resolve, reject) => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      resolve();
    } catch (err) {
      reject(err);
    } finally {
      document.body.removeChild(ta);
    }
  });
}

function download(name: string, content: BlobPart, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const COLLAPSE_AT = 40;

export function CodeBlock({ snippet }: { snippet: CodeSnippet }) {
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(snippet.code.split('\n').length <= COLLAPSE_AT);

  async function onCopy() {
    try {
      await copyText(snippet.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard unavailable */ }
  }

  return (
    <div className="my-3 overflow-hidden rounded-lg border border-slate-700/70 bg-[#0d1117]">
      <div className="flex items-center justify-between gap-2 border-b border-slate-700/70 bg-slate-900/60 px-3 py-1.5">
        <span className="flex min-w-0 items-center gap-2 text-xs text-slate-400">
          <FileCode2 size={13} className="shrink-0 text-cyan-400" />
          <span className="truncate font-mono">{snippet.filename}</span>
        </span>
        <div className="flex shrink-0 items-center gap-1">
          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-slate-500">{snippet.language}</span>
          <button onClick={onCopy} className="rounded p-1 text-slate-400 transition-colors hover:text-cyan-300" aria-label="Copy code">
            {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
          </button>
          <button
            onClick={() => download(snippet.filename, snippet.code)}
            className="rounded p-1 text-slate-400 transition-colors hover:text-cyan-300"
            aria-label="Download file"
          >
            <Download size={13} />
          </button>
        </div>
      </div>
      {open ? (
        <pre className="max-h-[60vh] overflow-x-auto p-3 text-xs leading-relaxed text-slate-200">
          <code>{snippet.code}</code>
        </pre>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="flex w-full items-center gap-2 px-3 py-2 text-xs text-slate-500 transition-colors hover:text-cyan-300"
        >
          <ChevronDown size={13} /> {snippet.code.split('\n').length} lines — click to expand
        </button>
      )}
    </div>
  );
}

export function CodeMessageBar({ snippets }: { snippets: CodeSnippet[] }) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const allText = useMemo(() => snippets.map((s) => s.code).join('\n\n'), [snippets]);

  async function onCopyAll() {
    try {
      await copyText(allText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard unavailable */ }
  }

  async function onZip() {
    if (busy) return;
    setBusy(true);
    try {
      const zip = new JSZip();
      for (const s of snippets) zip.file(s.filename, s.code);
      const blob = await zip.generateAsync({ type: 'blob' });
      download('vortex-snippets.zip', blob, 'application/zip');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="text-slate-500">{snippets.length} file{snippets.length === 1 ? '' : 's'}</span>
      <button onClick={onCopyAll} className="rounded border border-slate-700 px-2 py-1 text-slate-300 transition-colors hover:border-cyan-500/40 hover:text-cyan-300">
        {copied ? 'Copied' : 'Copy all'}
      </button>
      <button
        onClick={onZip}
        disabled={busy}
        className="flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-slate-300 transition-colors hover:border-cyan-500/40 hover:text-cyan-300 disabled:opacity-50"
      >
        <Download size={11} /> All (.zip)
      </button>
    </div>
  );
}