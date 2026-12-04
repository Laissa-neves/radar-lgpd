import { Detector, Match, NOT_AFTER_NUMBER, NOT_BEFORE_NUMBER, hasContextBefore, round } from './types';

// DDDs em uso no Brasil
const VALID_DDD = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38, 41, 42, 43, 44, 45, 46,
  47, 48, 49, 51, 53, 54, 55, 61, 62, 63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85,
  86, 87, 88, 89, 91, 92, 93, 94, 95, 96, 97, 98, 99,
]);

// celular: 9 dígitos começando em 9. fixo: 8 dígitos começando de 2 a 5
const PHONE = new RegExp(
  `${NOT_AFTER_NUMBER}(\\+?55[ -]?)?(?:\\(0?(\\d{2})\\)|0?(\\d{2}))[ -]?(9\\d{4}|[2-5]\\d{3})[ -]?(\\d{4})${NOT_BEFORE_NUMBER}`,
  'g',
);
const CONTEXT = /tel|fone|cel|whats|contato|ligar/i;
// número solto perto de palavra de valor é quantia, não telefone
const MONEY_BEFORE = /valor|total|saldo|pre[çc]o|r\$|reais/i;
const MONEY_AFTER = /^\s*(?:reais|r\$)/i;

export interface PhoneParts {
  ddd: string;
  number: string;
  mobile: boolean;
}

export function parsePhone(value: string): PhoneParts | null {
  PHONE.lastIndex = 0;
  const found = PHONE.exec(value);
  PHONE.lastIndex = 0;
  if (!found) return null;
  const ddd = found[2] ?? found[3];
  if (!VALID_DDD.has(Number(ddd))) return null;
  return { ddd, number: found[4] + found[5], mobile: found[4].length === 5 };
}

export const detectPhone: Detector = (text, options = {}) => {
  const matches: Match[] = [];

  for (const found of text.matchAll(PHONE)) {
    const excerpt = found[0];
    const ddd = found[2] ?? found[3];
    if (!VALID_DDD.has(Number(ddd))) continue;

    const start = found.index;
    const formatted = /\D/.test(excerpt);
    const bare = !formatted && !found[1] && options.hint !== 'telefone';
    const end = start + excerpt.length;
    if (bare && (hasContextBefore(text, start, MONEY_BEFORE) || MONEY_AFTER.test(text.slice(end, end + 10)))) continue;
    // só dígitos pode ser qualquer número de 10 ou 11 casas
    let confidence = found[1] ? 0.95 : formatted ? 0.9 : 0.6;
    if (options.hint === 'telefone' || hasContextBefore(text, start, CONTEXT)) {
      confidence = Math.min(0.99, confidence + 0.1);
    }

    matches.push({
      type: 'telefone',
      kind: found[4].length === 5 ? 'celular' : 'fixo',
      excerpt,
      start,
      end: start + excerpt.length,
      confidence: round(confidence),
    });
  }

  return matches;
};
