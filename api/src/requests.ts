import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { Db } from './db';
import { isValidCpf } from './detectors';
import { maskValue } from './masking';

export const REQUEST_TYPES = ['acesso', 'exclusao'] as const;
export const REQUEST_STATUSES = ['aberto', 'em_analise', 'concluido', 'recusado'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

// prazo de resposta ao titular, em dias corridos
export const RESPONSE_DAYS = 15;

// concluído e recusado são finais
export const TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  aberto: ['em_analise', 'concluido', 'recusado'],
  em_analise: ['concluido', 'recusado'],
  concluido: [],
  recusado: [],
};

// o PostgreSQL não aceita o caractere nulo em texto
const NO_NULL: [(value: string) => boolean, string] = [(value) => !value.includes('\u0000'), 'Texto com caractere inválido.'];

export const createRequestSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'Informe o nome completo.')
    .max(120, 'O nome passa de 120 caracteres.')
    .refine(...NO_NULL),
  cpf: z
    .string()
    .trim()
    .refine(isValidCpf, 'CPF inválido.')
    .transform((value) => value.replace(/\D/g, '')),
  email: z.string().trim().toLowerCase().pipe(z.email('E-mail inválido.')).pipe(z.string().max(160)),
  type: z.enum(REQUEST_TYPES, 'Tipo de pedido inválido.'),
  description: z
    .string()
    .trim()
    .min(10, 'Descreva o pedido com pelo menos 10 caracteres.')
    .max(2000, 'A descrição passa de 2000 caracteres.')
    .refine(...NO_NULL),
});
export type CreateRequestInput = z.infer<typeof createRequestSchema>;

export const updateStatusSchema = z.object({
  status: z.enum(REQUEST_STATUSES, 'Status inválido.'),
  note: z.string().trim().max(500, 'A nota passa de 500 caracteres.').refine(...NO_NULL).optional(),
});

interface RequestRow {
  id: number;
  protocol: string;
  name: string;
  cpf: string;
  email: string;
  type: string;
  description: string;
  status: RequestStatus;
  created_at: Date;
  due_at: Date;
  updated_at: Date;
}

// sem 0, O, 1 e I, que se confundem ao ditar o protocolo
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function newProtocol(now = new Date()): string {
  let code = '';
  for (let i = 0; i < 6; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return `LGPD-${now.getFullYear()}-${code}`;
}

export function dueDate(createdAt: Date): Date {
  return new Date(createdAt.getTime() + RESPONSE_DAYS * 24 * 60 * 60 * 1000);
}

// o que o titular vê ao consultar o protocolo: nada de dado pessoal
const toPublic = (row: RequestRow) => ({
  protocol: row.protocol,
  type: row.type,
  status: row.status,
  createdAt: row.created_at,
  dueAt: row.due_at,
  updatedAt: row.updated_at,
});

// o que a área interna vê: o CPF aparece mascarado
const toInternal = (row: RequestRow) => ({
  id: row.id,
  ...toPublic(row),
  name: row.name,
  cpf: maskValue({ type: 'cpf', kind: 'sem_mascara', excerpt: row.cpf }),
  email: row.email,
  description: row.description,
});

export async function createRequest(db: Db, input: CreateRequestInput, now = new Date()) {
  const { rows } = await db.query<RequestRow>(
    `INSERT INTO subject_requests (protocol, name, cpf, email, type, description, created_at, due_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $7)
     RETURNING *`,
    [newProtocol(now), input.name, input.cpf, input.email, input.type, input.description, now, dueDate(now)],
  );
  return { id: rows[0].id, ...toPublic(rows[0]) };
}

export async function findByProtocol(db: Db, protocol: string) {
  const { rows } = await db.query<RequestRow>('SELECT * FROM subject_requests WHERE protocol = $1', [protocol]);
  return rows[0] ? toPublic(rows[0]) : null;
}

export async function listRequests(db: Db, status?: RequestStatus) {
  const { rows } = await db.query<RequestRow>(
    'SELECT * FROM subject_requests WHERE ($1::text IS NULL OR status = $1) ORDER BY due_at, id',
    [status ?? null],
  );
  return rows.map(toInternal);
}

export type StatusChange =
  | { ok: true; request: ReturnType<typeof toInternal>; from: RequestStatus }
  | { ok: false; reason: 'not_found' }
  | { ok: false; reason: 'invalid_transition'; from: RequestStatus };

export async function changeStatus(db: Db, id: number, status: RequestStatus): Promise<StatusChange> {
  const current = await db.query<RequestRow>('SELECT * FROM subject_requests WHERE id = $1', [id]);
  const row = current.rows[0];
  if (!row) return { ok: false, reason: 'not_found' };
  if (!TRANSITIONS[row.status].includes(status)) return { ok: false, reason: 'invalid_transition', from: row.status };

  // o status anterior entra no WHERE para duas mudanças simultâneas não passarem as duas
  const updated = await db.query<RequestRow>(
    'UPDATE subject_requests SET status = $1, updated_at = now() WHERE id = $2 AND status = $3 RETURNING *',
    [status, id, row.status],
  );
  if (!updated.rows[0]) return { ok: false, reason: 'invalid_transition', from: row.status };
  return { ok: true, request: toInternal(updated.rows[0]), from: row.status };
}
