import { Match } from '../detectors';

export interface Finding extends Match {
  // texto livre: linha e coluna do caractere. CSV e tabela: linha do registro e número da coluna
  line: number;
  column: number;
  columnName?: string;
}

export type ScanSource = 'texto' | 'csv' | 'tabela';

export interface Table {
  header: string[];
  rows: string[][];
  // linha do arquivo de cada registro, quando vem de CSV
  lines?: number[];
}
