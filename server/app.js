import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { env, ROOT_DIR } from './config/env.js';
import { apiRouter } from './routes/api.js';
import { errorHandler } from './middleware/validate.js';

export const app = express();

app.use(
  cors({
    origin: env.nodeEnv === 'production' && env.clientOrigin !== 'http://localhost:5173' ? env.clientOrigin : true,
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));

// Mount REST API
app.use('/api', apiRouter);

// Serve production Vite build when running standalone Node server (Render/local/Railway)
if (!process.env.VERCEL) {
  const distDir = path.join(ROOT_DIR, 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }
}

// 404 handler for unknown API routes
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'API endpoint not found.' } });
});

app.use(errorHandler);

export default app;
