import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { loadEnv, type Plugin } from 'vite';

/**
 * Runs the Vercel functions in /api inside the Vite dev server, so the preview
 * behaves like production (Vercel serves /api itself; Vite alone does not).
 */
export function vercelApiDev(): Plugin {
  return {
    name: 'vortex-vercel-api-dev',
    apply: 'serve',
    configureServer(server) {
      const root = server.config.root;
      const env = loadEnv(server.config.mode, root, '');
      for (const [k, v] of Object.entries(env)) if (process.env[k] === undefined) process.env[k] = v;
      const apiDir = path.join(root, 'api');

      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        if (!req.url?.startsWith('/api/')) return next();
        const url = new URL(req.url, 'http://localhost');
        const route = resolveRoute(apiDir, url.pathname.slice(5).split('/').filter(Boolean));
        const r = res as ServerResponse & Record<string, unknown>;
        r.status = (code: number) => ((res.statusCode = code), r);
        r.json = (data: unknown) => {
          if (!res.headersSent) res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(data));
          return r;
        };
        r.send = (data: unknown) => {
          if (typeof data === 'object' && data !== null && !Buffer.isBuffer(data)) return (r.json as (d: unknown) => unknown)(data);
          res.end(data as string);
          return r;
        };

        if (!route) return (r.status as (c: number) => typeof r)(404) && (r.json as (d: unknown) => void)({ error: 'Not found' });

        try {
          const raw = await readBody(req);
          const type = req.headers['content-type'] ?? '';
          let body: unknown = raw;
          if (raw && type.includes('application/json')) {
            try { body = JSON.parse(raw); } catch { body = raw; }
          }
          Object.assign(req, {
            query: { ...Object.fromEntries(url.searchParams), ...route.params },
            body,
            cookies: {},
          });
          const mod = await server.ssrLoadModule(route.file);
          await mod.default(req, res);
        } catch (err) {
          console.error('[dev-api]', url.pathname, err);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
          }
          res.end(JSON.stringify({ error: (err as Error).message }));
        }
      });
    },
  };
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

function resolveRoute(dir: string, segments: string[], params: Record<string, string> = {}): { file: string; params: Record<string, string> } | null {
  if (!fs.existsSync(dir)) return null;
  const entries = fs.readdirSync(dir).filter((e) => !e.startsWith('_'));
  if (segments.length === 0) {
    return entries.includes('index.ts') ? { file: path.join(dir, 'index.ts'), params } : null;
  }
  const [seg, ...rest] = segments;
  const dynamic = entries.find((e) => /^\[.+\](\.ts)?$/.test(e) && !e.includes('...'));
  const paramName = dynamic?.replace(/^\[(.+)\](\.ts)?$/, '$1');
  const catchAll = entries.find((e) => /^\[\.\.\.(\w+)\](\.ts)?$/.test(e));
  const catchAllName = catchAll?.replace(/^\[\.\.\.(\w+)\](\.ts)?$/, '$1');

  if (rest.length === 0 && entries.includes(`${seg}.ts`)) return { file: path.join(dir, `${seg}.ts`), params };
  if (entries.includes(seg) && fs.statSync(path.join(dir, seg)).isDirectory()) {
    const hit = resolveRoute(path.join(dir, seg), rest, params);
    if (hit) return hit;
  }
  if (dynamic && paramName) {
    const next = { ...params, [paramName]: decodeURIComponent(seg) };
    if (dynamic.endsWith('.ts')) return rest.length === 0 ? { file: path.join(dir, dynamic), params: next } : null;
    return resolveRoute(path.join(dir, dynamic), rest, next);
  }
  if (catchAll && catchAllName) {
    // Vercel exposes catch-all segments as query.path (array of strings).
    return { file: path.join(dir, catchAll), params: { ...params, path: segments.map((s) => decodeURIComponent(s)) } as unknown as Record<string, string> };
  }
  return null;
}
