import { DataType, detectAll } from '../detectors';
import { Finding, Table } from './types';

const HINTS: [RegExp, DataType][] = [
  [/cpf/i, 'cpf'],
  [/mail/i, 'email'],
  [/tel|fone|cel|whats/i, 'telefone'],
  [/cep|endere|logradouro|rua/i, 'endereco'],
];

// o nome da coluna ajuda a decidir casos ambíguos, como 11 dígitos sem máscara
export function hintFor(columnName: string): DataType | undefined {
  return HINTS.find(([pattern]) => pattern.test(columnName))?.[1];
}

// firstLine é a linha do primeiro registro: 2 no CSV (a 1 é o cabeçalho), 1 na tabela do banco
export function scanTable({ header, rows, lines }: Table, firstLine: number): Finding[] {
  const hints = header.map(hintFor);
  const findings: Finding[] = [];

  rows.forEach((row, rowIndex) => {
    row.forEach((cell, columnIndex) => {
      if (!cell) return;
      for (const match of detectAll(cell, { hint: hints[columnIndex] })) {
        findings.push({
          ...match,
          line: lines?.[rowIndex] ?? firstLine + rowIndex,
          column: columnIndex + 1,
          columnName: header[columnIndex],
        });
      }
    });
  });

  return findings;
}
