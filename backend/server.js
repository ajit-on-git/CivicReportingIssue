import 'dotenv/config';
import { createBackendApp } from './app.js';

const PORT = Number(process.env.PORT) || 5000;

async function startStandaloneServer() {
  const app = await createBackendApp({ mountNotFound: true });
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[CivicConnect Backend] Running on http://0.0.0.0:${PORT}`);
  });
}

startStandaloneServer().catch((err) => {
  console.error('[CivicConnect Backend] Startup failed:', err);
  process.exit(1);
});
