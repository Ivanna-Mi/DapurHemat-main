import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { dapurRouter } from './server/routes/dapur.ts';
import { aiRouter } from './server/routes/ai.ts';
import { authRouter } from './server/routes/auth.ts';
import { isSupabaseConfigured } from './server/lib/supabase.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_API_ONLY =
  process.argv.includes('--api-only') || process.env.API_ONLY === 'true';

async function createServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '15mb' }));

  // Mount modular REST API, Auth & Gemini AI routes
  app.use('/api/auth', authRouter);
  app.use('/api', dapurRouter);
  app.use('/api', aiRouter);

  if (IS_API_ONLY) {
    app.get('/', (_req, res) => {
      res.json({
        name: 'DapurHemat API Backend',
        status: 'running',
        health: '/api/health',
      });
    });
  } else if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true' ? { server: httpServer } : false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  function startListening(port: number, retriesLeft = 10) {
    const onError = (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE' && retriesLeft > 0) {
        console.log(`Port ${port} sedang digunakan, mencoba port ${port + 1}...`);
        startListening(port + 1, retriesLeft - 1);
      } else {
        console.error('Failed to start server:', err);
        process.exit(1);
      }
    };

    httpServer.once('error', onError);
    httpServer.listen(port, '0.0.0.0', () => {
      httpServer.off('error', onError);
      const dbMode = isSupabaseConfigured() ? 'Supabase PostgreSQL' : 'In-Memory (local dev)';
      const modeLabel = IS_API_ONLY ? 'API Only' : 'Full-Stack';
      console.log(
        `DapurHemat server (${modeLabel}) listening on http://localhost:${port} [DB: ${dbMode}]`
      );
    });
  }

  startListening(PORT);
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
