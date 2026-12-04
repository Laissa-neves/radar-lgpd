import { createHmac } from 'node:crypto';
import { DATA_TYPES, DataType, Match, detectAll } from './detectors';
import { parsePhone } from './detectors/phone';
import { hintFor } from './scan/table';
import { Table } from './scan/types';

export const STRATEGIES = ['mascarar', 'hash', 'remover', 'manter'] as const;
export type Strategy = (typeof STRATEGIES)[number];
export type StrategyMap = Record<DataType, Strategy>;

export const DEFAULT_STRATEGIES: StrategyMap = {
  cpf: 'mascarar',
  email: 'mascarar',
  telefone: 'mascarar',
  endereco: 'mascarar',
};

const LABELS: Record<DataType, string> = {
  cpf: 'CPF',
  email: 'e-mail',
  telefone: 'telefone',
  endereco: 'endereço',
};

const digits = (value: string) => value.replace(/\D/g, '');

// mascarar: esconde parte do dado e deixa o suficiente para conferência
export function maskValue(match: Pick<Match, 'type' | 'kind' | 'excerpt'>): string {
  const { type, kind, excerpt } = match;

  if (type === 'cpf') {
    const d = digits(excerpt);
    return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
  }

  if (type === 'email') {
    const [local, domain] = excerpt.split('@');
    // com uma letra só, mostrar a primeira seria mostrar tudo
    const chars = [...local];
    return `${chars.length > 1 ? chars[0] : ''}***@${domain}`;
  }

  if (type === 'telefone') {
    const phone = parsePhone(excerpt);
    if (!phone) return '(**) ****-****';
    return `(${phone.ddd}) ${phone.mobile ? '*****' : '****'}-${phone.number.slice(-4)}`;
  }

  if (kind === 'cep') return `${digits(excerpt).slice(0, 5)}-***`;

  // logradouro: fica só o tipo ("Rua", "Av.")
  return `${excerpt.split(/[ \t]/, 1)[0]} ***`;
}

// o mesmo dado escrito de formas diferentes precisa gerar o mesmo hash
function normalize(match: Pick<Match, 'type' | 'kind' | 'excerpt'>): string {
  if (match.type === 'cpf' || match.kind === 'cep') return digits(match.excerpt);
  if (match.type === 'telefone') {
    const phone = parsePhone(match.excerpt);
    return phone ? phone.ddd + phone.number : digits(match.excerpt);
  }
  return match.excerpt.trim().toLowerCase();
}

// hash: troca o dado por um identificador estável. Sem o sal não dá para testar valores conhecidos
export function hashValue(match: Pick<Match, 'type' | 'kind' | 'excerpt'>, salt: string): string {
  const hash = createHmac('sha256', salt).update(`${match.type}:${normalize(match)}`).digest('hex');
  return `${match.type}_${hash.slice(0, 16)}`;
}

// remover: nada do dado original sobra
export function redactValue(type: DataType): string {
  return `[${LABELS[type]} removido]`;
}

export type ReplacedCounts = Record<DataType, number>;

const emptyCounts = () => Object.fromEntries(DATA_TYPES.map((type) => [type, 0])) as ReplacedCounts;

function replaceMatches(text: string, matches: Match[], strategies: StrategyMap, salt: string, counts: ReplacedCounts) {
  let result = '';
  let cursor = 0;

  for (const match of matches) {
    const strategy = strategies[match.type];
    if (strategy === 'manter') continue;

    const replacement =
      strategy === 'hash' ? hashValue(match, salt) : strategy === 'remover' ? redactValue(match.type) : maskValue(match);
    result += text.slice(cursor, match.start) + replacement;
    cursor = match.end;
    counts[match.type]++;
  }

  return result + text.slice(cursor);
}

export function anonymizeText(text: string, strategies: StrategyMap, salt: string) {
  const replaced = emptyCounts();
  const result = replaceMatches(text, detectAll(text), strategies, salt, replaced);
  return { result, replaced };
}

// para gravar texto livre (nota, nome de arquivo) sem o dado pessoal que vier nele
export function maskPersonalData(text: string): string {
  return anonymizeText(text, DEFAULT_STRATEGIES, '').result;
}

export function anonymizeTable(table: Table, strategies: StrategyMap, salt: string) {
  const replaced = emptyCounts();
  const hints = table.header.map(hintFor);
  const rows = table.rows.map((row) =>
    row.map((cell, index) =>
      cell ? replaceMatches(cell, detectAll(cell, { hint: hints[index] }), strategies, salt, replaced) : cell,
    ),
  );
  return { table: { header: table.header, rows }, replaced };
}
