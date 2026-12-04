import { createApp } from './app';
import { config } from './config';
import { createMemoryDb, createPostgresDb } from './db';
import { initDb } from './db/schema';

async function main() {
  const db = config.databaseUrl ? createPostgresDb(config.databaseUrl) : await createMemoryDb();
  await initDb(db);

  const app = createApp({
    db,
    demoUser: config.demoUser,
    hashSalt: config.hashSalt,
    corsOrigin: config.corsOrigin,
  });

  app.listen(config.port, () => {
    const mode = config.databaseUrl ? 'PostgreSQL' : 'banco em memória';
    console.log(`radar-lgpd na porta ${config.port} (${mode})`);
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
