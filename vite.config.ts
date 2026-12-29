import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { handleMultiplayerRequest } from './server/multiplayerMiddleware';

function imageProxyPlugin(): Plugin {
  const handler = async (
    req: { url?: string },
    res: {
      statusCode: number;
      setHeader: (k: string, v: string) => void;
      end: (buf?: Buffer | string) => void;
    },
    next: () => void
  ) => {
    if (!req.url || !req.url.startsWith('/img-proxy?')) {
      return next();
    }
    try {
      const parsed = new URL(req.url, 'http://localhost');
      const target = parsed.searchParams.get('url');
      if (!target || !/^https?:\/\//i.test(target)) {
        res.statusCode = 400;
        res.end('Invalid url');
        return;
      }
      const upstream = await fetch(target, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
      });
      if (!upstream.ok) {
        res.statusCode = upstream.status;
        res.end('Upstream error');
        return;
      }
      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.statusCode = 200;
      res.setHeader('Content-Type', contentType);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.end(buf);
    } catch {
      res.statusCode = 502;
      res.end('Proxy error');
    }
  };

  return {
    name: 'anime-image-proxy',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        void handleMultiplayerRequest(req, res, next);
      });
      server.middlewares.use(handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        void handleMultiplayerRequest(req, res, next);
      });
      server.middlewares.use(handler);
    },
  };
}

export default defineConfig({
  plugins: [react(), imageProxyPlugin()],
  preview: {
    allowedHosts: true,
  },
});
