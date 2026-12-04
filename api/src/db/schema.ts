import { Db } from './index';
import { seedSampleData } from './seed';

// as tabelas do sistema ficam no schema public; o banco de exemplo, alvo das varreduras, no schema "exemplo"
const SCHEMA = `
CREATE TABLE IF NOT EXISTS scans (
  id SERIAL PRIMARY KEY,
  source TEXT NOT NULL,
  label TEXT NOT NULL,
  risk_level TEXT NOT NULL,
  risk_reasons JSONB NOT NULL,
  counts JSONB NOT NULL,
  total INTEGER NOT NULL,
  findings JSONB NOT NULL,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS subject_requests (
  id SERIAL PRIMARY KEY,
  protocol TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  cpf TEXT NOT NULL,
  email TEXT NOT NULL,
  type TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'aberto',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  due_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id SERIAL PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT,
  details JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_log_created_at ON audit_log (created_at DESC);

CREATE SCHEMA IF NOT EXISTS exemplo;

CREATE TABLE IF NOT EXISTS exemplo.clientes (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  cpf TEXT,
  email TEXT,
  telefone TEXT,
  endereco TEXT,
  cep TEXT
);

CREATE TABLE IF NOT EXISTS exemplo.pedidos (
  id SERIAL PRIMARY KEY,
  cliente_id INTEGER NOT NULL,
  produto TEXT NOT NULL,
  valor NUMERIC(10, 2) NOT NULL,
  observacao TEXT
);

CREATE TABLE IF NOT EXISTS exemplo.produtos (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  categoria TEXT NOT NULL,
  preco NUMERIC(10, 2) NOT NULL
);
`;

export async function initDb(db: Db): Promise<void> {
  await db.exec(SCHEMA);
  await seedSampleData(db);
}
