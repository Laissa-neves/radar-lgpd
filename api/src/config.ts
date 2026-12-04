import 'dotenv/config';
import { randomBytes } from 'node:crypto';

export const config = {
  port: Number(process.env.PORT ?? 3001),
  // vazio: sobe um PostgreSQL em memória (PGlite), sem instalar nada
  databaseUrl: process.env.DATABASE_URL ?? '',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
  // sem sal definido, cada execução usa um sal novo e os hashes não se repetem entre reinícios
  hashSalt: process.env.HASH_SALT || randomBytes(32).toString('hex'),
  // não há login: a área interna usa sempre este usuário
  demoUser: process.env.DEMO_USER ?? 'analista.demo@exemplo.com',
};
