import { env } from './config/env.js';
import { app } from './app.js';

app.listen(env.port, () => {
  console.log(`\n  CivicHall API listening on http://localhost:${env.port}`);
  console.log(
    `  Data Backend Mode: ${env.mode === 'supabase' ? 'Supabase PostgreSQL' : 'DEMO MODE (persistent JSON store)'}\n`
  );
});
