import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { env, ROOT_DIR } from './config/env.js';
import { apiRouter } from './routes/api.js';
import { errorHandler } from './middleware/validate.js';

const app = express();

app.use(
  cors({
    origin: env.nodeEnv === 'production' ? env.clientOrigin : true,
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));

// Mount REST API
app.use('/api', apiRouter);

// Serve production Vite build if present
const distDir = path.join(ROOT_DIR, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// 404 handler for unknown API routes
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'API endpoint not found.' } });
});

app.use(errorHandler);

app.listen(env.port, () => {
  console.log(`\n  CivicHall API listening on http://localhost:${env.port}`);
  console.log(
    `  Data Backend Mode: ${env.mode === 'supabase' ? 'Supabase PostgreSQL' : 'DEMO MODE (persistent JSON store)'}\n`
  );
});
