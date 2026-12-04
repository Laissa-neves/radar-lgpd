import { Db } from './db';

export type AuditAction =
  | 'varredura.texto'
  | 'varredura.csv'
  | 'varredura.tabela'
  | 'anonimizacao.texto'
  | 'anonimizacao.csv'
  | 'pedido.criado'
  | 'pedido.status';

export interface AuditEntry {
  actor: string;
  action: AuditAction;
  entity: string;
  entityId?: string | number;
  // só números e rótulos: o dado pessoal em si nunca entra na trilha
  details?: Record<string, unknown>;
}

interface AuditRow {
  id: number;
  actor: string;
  action: string;
  entity: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: Date;
}

export async function recordAudit(db: Db, entry: AuditEntry): Promise<void> {
  await db.query(
    'INSERT INTO audit_log (actor, action, entity, entity_id, details) VALUES ($1, $2, $3, $4, $5::jsonb)',
    [entry.actor, entry.action, entry.entity, entry.entityId?.toString() ?? null, JSON.stringify(entry.details ?? {})],
  );
}

export async function listAudit(db: Db, filter: { action?: string; limit: number }) {
  const { rows } = await db.query<AuditRow>(
    `SELECT id, actor, action, entity, entity_id, details, created_at
       FROM audit_log
      WHERE ($1::text IS NULL OR action LIKE $1 || '%')
      ORDER BY id DESC
      LIMIT $2`,
    [filter.action ?? null, filter.limit],
  );
  return rows.map((row) => ({
    id: row.id,
    actor: row.actor,
    action: row.action,
    entity: row.entity,
    entityId: row.entity_id,
    details: row.details,
    createdAt: row.created_at,
  }));
}
