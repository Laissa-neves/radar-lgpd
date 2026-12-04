import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';
import { Table } from './types';

export class CsvError extends Error {}

// planilhas exportadas no Brasil costumam vir com ponto e vírgula
export function detectDelimiter(content: string): ',' | ';' {
  const firstLine = content.split(/\r?\n/, 1)[0] ?? '';
  const count = (char: string) => firstLine.split(char).length - 1;
  return count(';') > count(',') ? ';' : ',';
}

export function parseCsv(content: string): Table & { delimiter: ',' | ';' } {
  const delimiter = detectDelimiter(content);
  let records: string[][];
  try {
    records = parse(content, { delimiter, bom: true, skip_empty_lines: true, relax_column_count: true });
  } catch {
    throw new CsvError('Não foi possível ler o CSV. Confira aspas e separadores.');
  }
  if (records.length === 0) throw new CsvError('O CSV está vazio.');

  const [header, ...rows] = records;
  return { header, rows, delimiter };
}

export function toCsv(table: Table, delimiter: ',' | ';'): string {
  return stringify([table.header, ...table.rows], { delimiter });
}
