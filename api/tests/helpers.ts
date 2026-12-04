import { createApp } from '../src/app';
import { createMemoryDb } from '../src/db';
import { initDb } from '../src/db/schema';

export const DEMO_USER = 'analista.demo@exemplo.com';
export const SALT = 'sal-de-teste';

// CPFs fictícios com dígitos verificadores corretos
export const CPF_MASKED = '892.770.227-10';
export const CPF_BARE = '95849650938';
// válido como CPF e também com cara de celular de São Paulo
export const CPF_LIKE_PHONE = '11987654374';

// PostgreSQL em memória com as tabelas e o banco de exemplo, sem precisar de Docker
export async function createTestApp() {
  const db = await createMemoryDb();
  await initDb(db);
  const app = createApp({ db, demoUser: DEMO_USER, hashSalt: SALT });
  return { app, db };
}
