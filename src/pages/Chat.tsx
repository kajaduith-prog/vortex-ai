import { memo, useCallback, useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { NavLink } from 'react-router-dom';
import {
  SendHorizonal, KeyRound, Trash2, Plus, MessageSquare, Paperclip, X, Menu,
  Code2, Waves, ImageIcon, Video, LineChart, Search, Shield, Settings,
  Copy, Check, Pencil, RotateCcw,
} from 'lucide-react';
import { compressImage, MAX_IMAGES, validateImage, type AttachedImage } from '@/lib/chat-images';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { VortexLogo } from '@/components/VortexFX';
import GroqKeyModal from '@/components/GroqKeyModal';
import { useQuota } from '@/context/QuotaContext';
import { CodeBlock, CodeMessageBar, parseFences } from '@/components/CodeBlock';
import { FLAGS } from '@/lib/flags';

type Msg = {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  images?: Array<{ name: string; dataUrl: string }>;
  lane?: string;
  refused?: boolean;
};
type ChatRow = { id: string; title: string; created_at: string };

const SUGGESTIONS = [
  'Explain quantum computing like I am five',
  'Write a product description for a smart water bottle',
  'Brainstorm names for a coffee subscription startup',
  'Summarize the pros and cons of remote work',
];

/** Nav lives here as well as in the shell, because the shell bar stands down on
 *  this page — without it the rest of the app would be unreachable on a phone. */
const NAV = [
  { to: '/dashboard/chat', label: 'Chat', icon: MessageSquare },
  { to: '/dashboard/agent', label: 'Coding Agent', icon: Code2 },
  { to: '/dashboard/liquidity', label: 'Liquidity Simulator', icon: Waves },
  { to: '/dashboard/images', label: 'Image Generator', icon: ImageIcon },
  { to: '/dashboard/video', label: 'Video Editor', icon: Video },
  { to: '/dashboard/crypto', label: 'Crypto Tracker', icon: LineChart },
  { to: '/dashboard/search', label: 'Deep Search', icon: Search },
];

const FENCE_SPLIT = /```[\s\S]*?```/;

type BubbleProps = {
  m: Msg;
  index: number;
  copied: boolean;
  editing: boolean;
  editText: string;
  onCopy: (i: number) => void;
  onStartEdit: (i: number) => void;
  onEditText: (t: string) => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  onRegen: (i: number) => void;
};

const Bubble = memo(function Bubble({
  m, index, copied, editing, editText,
  onCopy, onStartEdit, onEditText, onSaveEdit, onCancelEdit, onRegen,
}: BubbleProps) {
  const snippets = FLAGS.CHAT_CODE_BLOCK && m.role === 'assistant' ? parseFences(m.content) : [];
  const waiting = m.role === 'assistant' && !m.content;

  return (
    <div className={`fade-up group flex flex-col gap-1 ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
      <div className={`flex max-w-[92%] gap-3 sm:max-w-[85%] ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
        {m.role === 'assistant' && <VortexLogo size={30} />}
        <div
          className={`min-w-0 rounded-2xl px-4 py-3 text-sm leading-relaxed ${
            m.role === 'user'
              ? 'bg-gradient-to-br from-sky-600 to-cyan-600 text-white'
              : 'vx-card text-slate-200'
          }`}
        >
          {m.images?.length ? (
            <div className={`mb-2 flex flex-wrap gap-2 ${m.role === 'user' ? 'justify-end' : ''}`}>
              {m.images.map((im, ii) => (
                <img key={ii} src={im.dataUrl} alt={im.name} loading="lazy" decoding="async" className="h-20 w-20 rounded-lg border border-white/20 object-cover" />
              ))}
            </div>
          ) : null}

          {editing ? (
            <div className="w-[min(70vw,34rem)]">
              <textarea
                autoFocus
                value={editText}
                onChange={(e) => onEditText(e.target.value)}
                rows={Math.min(10, Math.max(3, editText.split('\n').length + 1))}
                className="w-full resize-y rounded-lg border border-slate-600 bg-slate-900/70 p-2 text-sm text-slate-100 outline-none focus:border-cyan-500"
              />
              <div className="mt-2 flex justify-end gap-2">
                <button type="button" onClick={onCancelEdit} className="vx-btn vx-btn-ghost px-2.5 py-1 text-xs">Cancel</button>
                <button type="button" onClick={onSaveEdit} disabled={!editText.trim()} className="vx-btn vx-btn-primary px-2.5 py-1 text-xs disabled:opacity-40">
                  Save &amp; send
                </button>
              </div>
            </div>
          ) : waiting ? (
            <span className="flex items-center gap-1.5 py-0.5">
              <span className="typing-dot" />
              <span className="typing-dot" />
              <span className="typing-dot" />
            </span>
          ) : snippets.length === 0 ? (
            <span className="whitespace-pre-wrap break-words">{m.content}</span>
          ) : (
            <>
              {m.content.split(FENCE_SPLIT).map((prose, pi) => (
                <span key={pi}>
                  {prose.trim() && <span className="block whitespace-pre-wrap break-words">{prose.trim()}</span>}
                  {snippets[pi] && <CodeBlock snippet={snippets[pi]} />}
                </span>
              ))}
              <div className="mt-2"><CodeMessageBar snippets={snippets} /></div>
            </>
          )}

          {m.refused ? (
            <span className="mt-1.5 block text-[11px] text-amber-300/80">
              Every provider refused this one — regenerate or edit to retry.
            </span>
          ) : null}
          {m.lane && m.content ? (
            <span className="mt-1.5 block text-[10px] uppercase tracking-wide text-slate-500">via {m.lane}</span>
          ) : null}
        </div>
      </div>

      {!editing && !waiting && (
        <div className={`flex items-center gap-1 pl-1 pr-1 text-slate-500 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 ${
          m.role === 'user' ? 'flex-row-reverse' : ''
        }`}>
          <button
            type="button"
            onClick={() => onCopy(index)}
            aria-label={copied ? 'Copied' : 'Copy message'}
            title={copied ? 'Copied' : 'Copy'}
            className="grid h-7 w-7 place-items-center rounded hover:bg-slate-800/70 hover:text-slate-200"
          >
            {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
          </button>
          {m.role === 'user' ? (
            <button
              type="button"
              onClick={() => onStartEdit(index)}
              aria-label="Edit and resend"
              title="Edit and resend"
              className="grid h-7 w-7 place-items-center rounded hover:bg-slate-800/70 hover:text-slate-200"
            >
              <Pencil size={14} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onRegen(index)}
              aria-label="Regenerate"
              title="Regenerate"
              className="grid h-7 w-7 place-items-center rounded hover:bg-slate-800/70 hover:text-slate-200"
            >
              <RotateCcw size={14} />
            </button>
          )}
        </div>
      )}
    </div>
  );
});

const ConvRow = memo(function ConvRow({
  chat, active, onOpen, onDelete, alwaysShowDelete,
}: {
  chat: ChatRow;
  active: boolean;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  alwaysShowDelete: boolean;
}) {
  return (
    <div className={`group flex items-center rounded-lg ${active ? 'bg-cyan-500/10' : 'hover:bg-slate-800/50'}`}>
      <button
        onClick={() => onOpen(chat.id)}
        title={chat.title}
        className="flex-1 truncate px-3 py-2 text-left text-sm text-slate-300 hover:text-cyan-200"
      >
        <MessageSquare size={13} className="mr-2 inline text-slate-500" />
        {chat.title}
      </button>
      <button
        onClick={() => onDelete(chat.id)}
        aria-label="Delete conversation"
        className={`p-2 text-slate-600 transition-opacity hover:text-red-400 ${
          alwaysShowDelete ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        }`}
      >
        <Trash2 size={13} />
      </button>
    </div>
  );
});

export default function Chat() {
  const { refreshProfile, getToken, profile } = useAuth();
  const quota = useQuota();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [attached, setAttached] = useState<AttachedImage[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const [editing, setEditing] = useState<{ index: number; text: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [chats, setChats] = useState<ChatRow[]>([]);
  const endRef = useRef<HTMLDivElement>(null);

  // Refs so the memoised bubble callbacks can stay identity-stable while the
  // message list re-renders on every streamed token.
  const messagesRef = useRef<Msg[]>([]);
  messagesRef.current = messages;
  const editingRef = useRef<{ index: number; text: string } | null>(null);
  editingRef.current = editing;
  const conversationRef = useRef<string | null>(null);
  conversationRef.current = conversationId;
  const sendRef = useRef<(e?: FormEvent, text?: string, base?: Msg[], images?: Msg['images']) => Promise<void>>(async () => {});

  const isAdmin = profile?.role === 'admin' &&
    profile?.email?.toLowerCase() === 'pazrochristopher@gmail.com';

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
  }, [messages]);

  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  useEffect(() => {
    if (!drawer) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [drawer]);

  useEffect(() => {
    for (const href of ['https://api.groq.com', 'https://generativelanguage.googleapis.com']) {
      const l = document.createElement('link');
      l.rel = 'preconnect';
      l.href = href;
      l.crossOrigin = 'anonymous';
      document.head.appendChild(l);
    }
    let aborted = false;
    (async () => {
      try {
        const token = await getToken();
        if (!token || aborted) return;
        await api('/api/vx/chat', {
          method: 'POST', token,
          body: JSON.stringify({ messages: [{ role: 'user', content: 'hi' }], max_tokens: 1 }),
        });
      } catch { /* prewarm is best-effort */ }
    })();
    return () => { aborted = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token || cancelled) return;
      try {
        const data = await api<{ chats: ChatRow[] }>('/api/vx/chats', { method: 'GET', token });
        if (!cancelled) setChats(data.chats ?? []);
      } catch {
        // signed out or unreachable — leave the list empty
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getToken, conversationId]);

  const openChat = useCallback(async (id: string) => {
    if (busy) return;
    try {
      const token = await getToken();
      if (!token) return;
      const data = await api<{ messages: Array<{ id: string; role: 'user' | 'assistant'; content: string; images?: string[] | null }> }>(
        `/api/vx/chats/${id}/messages`,
        { method: 'GET', token },
      );
      setMessages((data.messages ?? []).map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        ...(Array.isArray(m.images) && m.images.length
          ? { images: m.images.map((d, ii) => ({ name: `image-${ii + 1}`, dataUrl: d })) }
          : {}),
      })));
      setConversationId(id);
      setError(null);
    } catch {
      setError('Could not load that conversation.');
    }
  }, [busy, getToken]);

  function newChat() {
    abortRef.current?.abort();
    setMessages([]);
    setConversationId(null);
    setError(null);
    setEditing(null);
  }

  const openFromDrawer = useCallback((id: string) => {
    void openChat(id);
    setDrawer(false);
  }, [openChat]);

  const removeChat = useCallback(async (id: string) => {
    try {
      const token = await getToken();
      if (!token) return;
      await api(`/api/vx/chats/${id}`, { method: 'DELETE', token });
      setChats((list) => list.filter((c) => c.id !== id));
      if (conversationRef.current === id) newChat();
    } catch {
      setError('Could not delete that conversation.');
    }
  }, [getToken]);

  const copyMessage = useCallback(async (i: number) => {
    const text = messagesRef.current[i]?.content ?? '';
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(i);
      window.setTimeout(() => setCopied((c) => (c === i ? null : c)), 1400);
    } catch {
      setError('Could not reach the clipboard — long-press the text instead.');
    }
  }, []);

  const startEdit = useCallback((i: number) => {
    const m = messagesRef.current[i];
    if (!m || m.role !== 'user') return;
    setEditing({ index: i, text: m.content });
  }, []);

  const editText = useCallback((t: string) => {
    setEditing((e) => (e ? { ...e, text: t } : e));
  }, []);

  const cancelEdit = useCallback(() => setEditing(null), []);

  /** Delete that message and everything after it on the server, so a reload
   *  does not show the branch that was thrown away. */
  const truncateServer = useCallback(async (fromId?: string) => {
    const chatId = conversationRef.current;
    if (!fromId || !chatId) return;
    try {
      const token = await getToken();
      if (!token) return;
      await api(`/api/vx/chats/${chatId}/messages?from=${fromId}`, { method: 'DELETE', token });
    } catch { /* best effort — the screen is already correct */ }
  }, [getToken]);

  const saveEdit = useCallback(async () => {
    const cur = editingRef.current;
    if (!cur) return;
    const text = cur.text.trim();
    if (!text) return;
    const arr = messagesRef.current;
    const cut = arr[cur.index];
    const base = arr.slice(0, cur.index);
    setEditing(null);
    setMessages(base);
    await truncateServer(cut?.id);
    await sendRef.current(undefined, text, base, cut?.images);
  }, [truncateServer]);

  const regenerate = useCallback(async (i: number) => {
    const arr = messagesRef.current;
    const userMsg = arr[i - 1];
    if (!userMsg || userMsg.role !== 'user') return;
    const base = arr.slice(0, i - 1);
    setMessages(base);
    await truncateServer(userMsg.id);
    await sendRef.current(undefined, userMsg.content, base, userMsg.images);
  }, [truncateServer]);

  async function attachFiles(files: FileList | File[] | null) {
    if (!files || !files.length) return;
    const room = MAX_IMAGES - attached.length;
    const list = Array.from(files).slice(0, Math.max(0, room));
    for (const file of list) {
      const invalid = validateImage(file);
      if (invalid) {
        setError(invalid);
        continue;
      }
      try {
        const dataUrl = await compressImage(file);
        setAttached((a) => (a.length >= MAX_IMAGES ? a : [...a, { id: dataUrl.slice(-16) + file.name, name: file.name, dataUrl }]));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not attach that image.');
      }
    }
  }

  function settle(text: string, lane?: string, refused?: boolean) {
    setMessages((m) => {
      const next = [...m];
      const last = next[next.length - 1];
      if (last?.role === 'assistant') next[next.length - 1] = { ...last, content: text, lane, refused };
      return next;
    });
  }

  function dropPlaceholder() {
    setMessages((m) => {
      const next = [...m];
      while (next.length && next[next.length - 1].role === 'assistant' && !next[next.length - 1].content) next.pop();
      return next;
    });
  }

  async function send(e?: FormEvent, text?: string, base?: Msg[], imagesOverride?: Msg['images']) {
    e?.preventDefault();
    const typed = (text ?? input).trim();
    const carried = imagesOverride ?? attached;
    const content = typed || (carried.length ? 'Describe this image.' : '');
    if ((!content && carried.length === 0) || busy) return;
    abortRef.current?.abort();
    setInput('');
    setError(null);
    setEditing(null);
    setBusy(true);

    const images = carried.map((a) => ({ name: a.name, dataUrl: a.dataUrl }));
    const nextMessages: Msg[] = [...(base ?? messages), { role: 'user', content, images }];
    setMessages(nextMessages);
    if (!imagesOverride) setAttached([]);
    quota.consume();

    let token: string | null = null;
    let chatId: string | null = conversationId;
    let streamed = '';
    let lane: string | undefined;

    try {
      token = await getToken();
      if (!token) throw new Error('Please sign in to chat.');

      if (!chatId) {
        const chat = await api<{ id: string }>('/api/vx/chats', {
          method: 'POST',
          token,
          body: JSON.stringify({ title: content.slice(0, 60) }),
        });
        chatId = chat.id;
        setConversationId(chatId);
      }

      // Persisting the user turn is best-effort: losing it must not abort a send.
      try {
        const savedUser = await api<{ id: string }>(`/api/vx/chats/${chatId}/messages`, {
          method: 'POST',
          token,
          body: JSON.stringify({ role: 'user', content, images: images.map((im) => im.dataUrl) }),
        });
        if (savedUser?.id) {
          setMessages((prev) => {
            const next = [...prev];
            for (let i = next.length - 1; i >= 0; i -= 1) {
              if (next[i].role === 'user' && !next[i].id) { next[i] = { ...next[i], id: savedUser.id }; break; }
            }
            return next;
          });
        }
      } catch { /* keep going */ }

      const controller = new AbortController();
      abortRef.current = controller;
      const streamRes = await fetch('/api/vx/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          stream: true,
          messages: nextMessages.slice(-20).map((m, i, arr) => ({
            role: m.role,
            content: m.content,
            ...(i === arr.length - 1 && m.images?.length ? { images: m.images.map((im) => im.dataUrl) } : {}),
          })),
        }),
        signal: controller.signal,
      });
      if (!streamRes.ok) {
        const errBody = await streamRes.json().catch(() => ({}));
        const err = new Error(errBody?.error ?? `Request failed (${streamRes.status})`) as Error & { status?: number; body?: unknown };
        err.status = streamRes.status;
        err.body = errBody;
        throw err;
      }
      lane = streamRes.headers.get('x-vortex-lane') ?? undefined;
      const refused = streamRes.headers.get('x-vortex-refused') === '1';
      if (streamRes.headers.get('x-quota-remaining')) {
        quota.applyServer({
          used: Number(streamRes.headers.get('x-quota-limit') ?? quota.limit) - Number(streamRes.headers.get('x-quota-remaining') ?? 0),
          limit: Number(streamRes.headers.get('x-quota-limit') ?? quota.limit),
          remaining: Number(streamRes.headers.get('x-quota-remaining') ?? 0),
          resetAt: streamRes.headers.get('x-quota-reset') ?? undefined,
        });
      }

      const reader = streamRes.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let pending = '';
      let raf = 0;
      const flush = () => {
        raf = 0;
        if (!pending) return;
        setMessages((m) => {
          const next = [...m];
          const last = next[next.length - 1];
          if (last?.role === 'assistant') next[next.length - 1] = { ...last, content: pending, lane };
          return next;
        });
      };
      setMessages((m) => [...m, { role: 'assistant', content: '' }]);
      if (reader) {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n\n');
          buffer = lines.pop() ?? '';
          for (const line of lines) {
            const data = line.replace(/^data: /, '').trim();
            if (!data || data === '[DONE]') continue;
            try {
              const parsed = JSON.parse(data) as { choices?: Array<{ delta?: { content?: string } }> };
              streamed += parsed.choices?.[0]?.delta?.content ?? '';
              pending = streamed;
              if (!raf) raf = requestAnimationFrame(flush);
            } catch { /* partial chunk */ }
          }
        }
      } else {
        const data = await streamRes.json();
        streamed = data?.choices?.[0]?.message?.content ?? '';
      }
      if (raf) cancelAnimationFrame(raf);
      // A refusal carries the "Here you go:" prefill it never used.
      const reply = refused ? streamed.replace(/^here you go:?\s*/i, '') : streamed;

      if (!reply.trim()) {
        dropPlaceholder();
        throw new Error('The AI returned an empty response. Try again.');
      }

      settle(reply, lane, refused);
      if (refused) quota.rollback();

      // Saving the answer is best-effort too — a token that expires mid-stream
      // used to paint "Authentication required" under a perfectly good reply.
      try {
        const savedAssistant = await api<{ id: string }>(`/api/vx/chats/${chatId}/messages`, {
          method: 'POST',
          token,
          body: JSON.stringify({ role: 'assistant', content: reply }),
        });
        if (savedAssistant?.id) {
          setMessages((prev) => {
            const next = [...prev];
            const last = next[next.length - 1];
            if (last?.role === 'assistant') next[next.length - 1] = { ...last, id: savedAssistant.id };
            return next;
          });
        }
      } catch { /* keep the answer on screen */ }

      try { await refreshProfile(); } catch { /* counters refresh on next load */ }
    } catch (err) {
      const status = (err as { status?: number }).status;
      const aborted = (err as Error)?.name === 'AbortError';
      const partial = streamed.trim();

      if (aborted) {
        if (partial) settle(partial, lane);
        else dropPlaceholder();
        quota.rollback();
        return;
      }

      if (partial) {
        settle(partial, lane);
      } else {
        dropPlaceholder();
        setInput((cur) => (cur ? cur : content));
      }

      if (status === 429) quota.applyServer((err as { body?: { quota?: unknown } }).body?.quota);
      const body = (err as { body?: { limit_reached?: boolean; no_key?: boolean } }).body;
      if (status === 502) setError(`All providers failed. Server said: ${err instanceof Error ? err.message : 'unknown error'}`);
      else if (status === 503 && body?.no_key) setError('No provider keys are configured. An admin can add keys in Settings → Docs.');
      else setError(err instanceof Error ? err.message : 'Something went wrong.');
      quota.rollback();
    } finally {
      setBusy(false);
    }
  }

  sendRef.current = send;

  const limitReached = !quota.unlimited && quota.remaining <= 0;

  return (
    <div className="flex h-[100dvh] md:h-screen">
      <div
        className={`fixed inset-0 z-50 md:hidden ${drawer ? '' : 'pointer-events-none'}`}
        aria-hidden={!drawer}
      >
        <div
          className={`absolute inset-0 bg-black/60 transition-opacity duration-200 ${drawer ? 'opacity-100' : 'opacity-0'}`}
          onClick={() => setDrawer(false)}
        />
        <aside
          className={`absolute left-0 top-0 flex h-full w-72 flex-col border-r border-slate-800/80 bg-[#0b1120] transition-transform duration-200 ease-out will-change-transform ${
            drawer ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between px-4 pt-4">
            <span className="text-sm font-medium text-slate-200">Menu</span>
            <button onClick={() => setDrawer(false)} className="grid h-11 w-11 place-items-center rounded text-slate-400 hover:text-slate-200" aria-label="Close menu">
              <X size={18} />
            </button>
          </div>

          <nav className="mt-1 space-y-1 px-2">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setDrawer(false)}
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
            {isAdmin && (
              <NavLink
                to="/dashboard/admin"
                onClick={() => setDrawer(false)}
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
              onClick={() => setDrawer(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                  isActive ? 'bg-cyan-500/10 text-cyan-300' : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                }`
              }
            >
              <Settings size={17} /> Settings
            </NavLink>
          </nav>

          <div className="mx-3 mt-3 border-t border-slate-800/80 pt-3">
            <span className="px-1 text-[11px] uppercase tracking-wide text-slate-500">Conversations</span>
          </div>
          <button
            onClick={() => { newChat(); setDrawer(false); }}
            className="mx-3 mt-2 flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-cyan-500/40 hover:text-cyan-200"
          >
            <Plus size={14} /> New chat
          </button>
          <div className="mt-3 flex-1 space-y-1 overflow-y-auto overscroll-contain px-2 pb-3">
            {chats.map((c) => (
              <ConvRow
                key={c.id}
                chat={c}
                active={conversationId === c.id}
                onOpen={openFromDrawer}
                onDelete={removeChat}
                alwaysShowDelete
              />
            ))}
            {chats.length === 0 && (
              <p className="px-3 py-2 text-xs text-slate-600">Your conversations will appear here.</p>
            )}
          </div>
        </aside>
      </div>

      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-800/60 bg-[#0b1120]/40 md:flex">
        <button
          onClick={newChat}
          className="mx-3 mt-3 flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-cyan-500/40 hover:text-cyan-200"
        >
          <Plus size={14} /> New chat
        </button>
        <div className="mt-3 flex-1 space-y-1 overflow-y-auto px-2 pb-3">
          {chats.map((c) => (
            <ConvRow
              key={c.id}
              chat={c}
              active={conversationId === c.id}
              onOpen={(id) => { void openChat(id); }}
              onDelete={removeChat}
              alwaysShowDelete={false}
            />
          ))}
          {chats.length === 0 && (
            <p className="px-3 py-2 text-xs text-slate-600">Your conversations will appear here.</p>
          )}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
      <header className="flex items-center justify-between gap-2 border-b border-slate-800/60 px-4 py-3 sm:px-5 sm:py-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <button
            onPointerDown={() => setDrawer(true)}
            className="-ml-1.5 grid h-11 w-11 place-items-center rounded text-slate-300 transition-colors hover:text-cyan-300 active:bg-slate-800 md:hidden"
            style={{ touchAction: 'manipulation' }}
            aria-label="Open menu"
            aria-expanded={drawer}
          >
            <Menu size={20} />
          </button>
          <div className="min-w-0">
            <h1 className="truncate font-semibold">Vortex Chat</h1>
            <p className="hidden text-xs text-slate-500 sm:block">Multi-provider · Uncensored</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={() => setShowKeyModal(true)}
            className="vx-btn vx-btn-ghost px-2.5 py-1.5 text-xs sm:px-3"
          >
            <KeyRound size={14} /> <span className="hidden sm:inline">API keys</span>
          </button>
          <button
            onClick={newChat}
            className="vx-btn vx-btn-ghost px-2.5 py-1.5 text-xs sm:px-3"
          >
            <Plus size={14} /> <span className="hidden sm:inline">New chat</span>
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-3xl space-y-4">
          {messages.length === 0 && !busy && (
            <div className="fade-up py-10 text-center">
              <VortexLogo size={56} />
              <h2 className="mt-4 text-xl font-semibold">How can I help you today?</h2>
              <p className="mx-auto mt-2 max-w-md text-xs text-slate-500">
                Describe a project and you get a numbered build plan, complete files, and how to run it.
              </p>
              <div className="mx-auto mt-8 grid max-w-xl gap-3 sm:grid-cols-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(undefined, s)}
                    className="vx-card p-4 text-left text-sm text-slate-300 transition-colors hover:border-cyan-500/40 hover:text-cyan-200"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <Bubble
              key={m.id ?? i}
              m={m}
              index={i}
              copied={copied === i}
              editing={editing?.index === i}
              editText={editing?.text ?? ''}
              onCopy={copyMessage}
              onStartEdit={startEdit}
              onEditText={editText}
              onSaveEdit={saveEdit}
              onCancelEdit={cancelEdit}
              onRegen={regenerate}
            />
          ))}

          {error && (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {error}
            </p>
          )}
          <div ref={endRef} />
        </div>
      </div>

      {lightbox && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-8" onClick={() => setLightbox(null)}>
          <img src={lightbox} alt="Attachment" className="max-h-full max-w-full rounded-lg object-contain" />
          <button className="absolute right-4 top-4 rounded-full bg-slate-800 p-2 text-slate-300 hover:text-white" aria-label="Close">
            <X size={18} />
          </button>
        </div>
      )}

      <form
        onSubmit={send}
        onDragOver={(e: DragEvent) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e: DragEvent) => { e.preventDefault(); setDragOver(false); void attachFiles(e.dataTransfer.files); }}
        onPaste={(e) => {
          const items = Array.from(e.clipboardData?.items ?? []).filter((it) => it.kind === 'file');
          if (!items.length) return;
          e.preventDefault();
          void attachFiles(items.map((it) => it.getAsFile()).filter((f): f is File => !!f));
        }}
        className={`border-t border-slate-800/60 bg-[#0b1120]/70 p-4 backdrop-blur-md ${dragOver ? 'ring-2 ring-inset ring-cyan-500/60' : ''}`}
        style={{ paddingBottom: 'max(1.25rem, calc(env(safe-area-inset-bottom) + 1rem))' }}
      >
        {attached.length > 0 && (
          <div className="mx-auto mb-2 flex max-w-3xl flex-wrap gap-2">
            {attached.map((a) => (
              <div key={a.id} className="group relative">
                <img src={a.dataUrl} alt={a.name} className="h-16 w-16 rounded-lg border border-slate-700 object-cover" />
                <button
                  type="button"
                  onClick={() => setAttached((list) => list.filter((x) => x.id !== a.id))}
                  className="absolute -right-1.5 -top-1.5 rounded-full bg-slate-800 p-0.5 text-slate-300 opacity-0 transition-opacity hover:text-red-400 group-hover:opacity-100"
                  aria-label="Remove attachment"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="mx-auto flex max-w-3xl items-end gap-2 pr-14 md:pr-0">
          <input
            ref={fileInput}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            multiple
            hidden
            onChange={(e) => { void attachFiles(e.target.files); e.target.value = ''; }}
          />
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={busy || limitReached || attached.length >= MAX_IMAGES}
            className="vx-btn vx-btn-ghost h-[42px] px-3 disabled:opacity-40"
            style={{ touchAction: 'manipulation' }}
            aria-label="Attach images"
          >
            <Paperclip size={16} />
          </button>
          <textarea
            ref={textRef}
            rows={1}
            value={input}
            enterKeyHint="send"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder={
              limitReached
                ? 'Daily limit reached — add your own key or come back tomorrow'
                : 'Message Vortex AI…'
            }
            disabled={busy || limitReached}
            className="vx-input max-h-40 flex-1 resize-none overflow-y-auto"
          />
          <button
            type="submit"
            disabled={busy || limitReached || (!input.trim() && attached.length === 0)}
            className="vx-btn vx-btn-primary h-[42px] px-4"
            style={{ touchAction: 'manipulation' }}
            aria-label="Send"
          >
            <SendHorizonal size={18} />
          </button>
        </div>
        <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-slate-600">
          {quota.unlimited
            ? 'Unlimited messages · Admin'
            : limitReached
              ? `Daily limit reached — resets in ${quota.countdown}`
              : `${quota.remaining} messages left today`}
        </p>
      </form>

      {showKeyModal && <GroqKeyModal onClose={() => setShowKeyModal(false)} />}
      </div>
    </div>
  );
}
