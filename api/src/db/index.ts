import { Pool } from 'pg';

// o mínimo que a aplicação precisa do banco; sem DATABASE_URL e nos testes quem implementa é o PGlite
export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  exec(sql: string): Promise<unknown>;
  close(): Promise<void>;
}

export function createPostgresDb(connectionString: string): Db {
  const pool = new Pool({ connectionString });
  return {
    query: (sql, params) => pool.query(sql, params) as never,
    exec: (sql) => pool.query(sql),
    close: () => pool.end(),
  };
}

// PostgreSQL de verdade rodando dentro do processo, em memória
export async function createMemoryDb(): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  const pg = new PGlite();
  return {
    query: (sql, params) => pg.query(sql, params) as never,
    exec: (sql) => pg.exec(sql),
    close: () => pg.close(),
  };
}
