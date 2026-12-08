import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { createBackendApp } from './backend/app.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// AI Studio proxies traffic from nginx (PORT=8080) to the app server on port 3000.
const PORT = Number(process.env.DEFAULT_APP_PORT) || 3000;

async function startFullStackServer() {
  const app = await createBackendApp({ mountNotFound: false });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[CivicConnect] Full-stack server listening on http://0.0.0.0:${PORT}`);
  });
}

startFullStackServer().catch((err) => {
  console.error('[CivicConnect] Failed to start server:', err);
  process.exit(1);
});
