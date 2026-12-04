import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';
import { Table } from './types';

export class CsvError extends Error {}

// planilhas exportadas no Brasil costumam vir com ponto e vírgula. Separador entre aspas não conta
export function detectDelimiter(content: string): ',' | ';' {
  let quoted = false;
  let commas = 0;
  let semicolons = 0;
  for (const char of content) {
    if (char === '"') quoted = !quoted;
    else if (!quoted && (char === '\n' || char === '\r')) break;
    else if (!quoted && char === ',') commas++;
    else if (!quoted && char === ';') semicolons++;
  }
  return semicolons > commas ? ';' : ',';
}

// Latin-1 lido como UTF-8 viraria caractere trocado, por isso o arquivo é recusado
export function decodeCsv(buffer: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    throw new CsvError('O arquivo não está em UTF-8. Salve o arquivo em UTF-8 e envie de novo.');
  }
}

interface ParsedRecord {
  record: string[];
  info: { lines: number };
}

// lines: linha do arquivo em que cada registro começa, contando linhas em branco e campos com quebra de linha
export function parseCsv(content: string): Table & { delimiter: ',' | ';'; lines: number[] } {
  const delimiter = detectDelimiter(content);
  let records: ParsedRecord[];
  try {
    records = parse(content, {
      delimiter,
      bom: true,
      skip_empty_lines: true,
      relax_column_count: true,
      info: true,
    }) as unknown as ParsedRecord[];
  } catch {
    throw new CsvError('Não foi possível ler o CSV. Confira aspas e separadores.');
  }
  if (records.length === 0) throw new CsvError('O CSV está vazio.');

  // info.lines é a linha em que o registro termina
  const startLine = ({ record, info }: ParsedRecord) =>
    info.lines - record.reduce((sum, field) => sum + field.split('\n').length - 1, 0);

  const [header, ...rows] = records;
  return { header: header.record, rows: rows.map((row) => row.record), lines: rows.map(startLine), delimiter };
}

// célula que começa com = + - @ vira fórmula ao abrir na planilha; o apóstrofo impede
const FORMULA = /^[=+\-@\t\r]/;
const safeCell = (cell: string) => (FORMULA.test(cell) ? `'${cell}` : cell);

export function toCsv(table: Table, delimiter: ',' | ';'): string {
  return stringify([table.header, ...table.rows].map((row) => row.map(safeCell)), { delimiter });
}
