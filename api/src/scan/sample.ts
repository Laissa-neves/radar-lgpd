import { Db } from '../db';
import { Table } from './types';

export const SAMPLE_SCHEMA = 'exemplo';
export const MAX_TABLE_ROWS = 1000;

export interface SampleTable {
  name: string;
  columns: { name: string; type: string }[];
}

export async function listSampleTables(db: Db): Promise<SampleTable[]> {
  const { rows } = await db.query<{ table_name: string; column_name: string; data_type: string }>(
    `SELECT table_name, column_name, data_type
       FROM information_schema.columns
      WHERE table_schema = $1
      ORDER BY table_name, ordinal_position`,
    [SAMPLE_SCHEMA],
  );

  const tables = new Map<string, SampleTable>();
  for (const row of rows) {
    const table = tables.get(row.table_name) ?? { name: row.table_name, columns: [] };
    table.columns.push({ name: row.column_name, type: row.data_type });
    tables.set(row.table_name, table);
  }
  return [...tables.values()];
}

const quote = (identifier: string) => `"${identifier.replace(/"/g, '""')}"`;

// tabela e colunas viram parte do SQL, então só passam nomes que existem no catálogo do schema de exemplo
export async function readSampleTable(db: Db, tableName: string, columns?: string[]): Promise<Table | null> {
  const table = (await listSampleTables(db)).find((candidate) => candidate.name === tableName);
  if (!table) return null;

  const known = table.columns.map((column) => column.name);
  const selected = columns?.length ? columns : known;
  const unknown = selected.filter((column) => !known.includes(column));
  if (unknown.length > 0) throw new UnknownColumnError(unknown);

  // a linha do achado é a posição do registro nesta ordem, pela primeira coluna da tabela (o id)
  const select = selected.map((column) => `t.${quote(column)}::text AS ${quote(column)}`).join(', ');
  const { rows } = await db.query<Record<string, string | null>>(
    `SELECT ${select} FROM ${quote(SAMPLE_SCHEMA)}.${quote(table.name)} t ORDER BY t.${quote(known[0])} LIMIT ${MAX_TABLE_ROWS}`,
  );

  return { header: selected, rows: rows.map((row) => selected.map((column) => row[column] ?? '')) };
}

export class UnknownColumnError extends Error {
  constructor(public columns: string[]) {
    super(`Coluna inexistente: ${columns.join(', ')}`);
  }
}
