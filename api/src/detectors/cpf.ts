import { Detector, Match, NOT_AFTER_NUMBER, NOT_BEFORE_NUMBER, hasContextBefore, round } from './types';

// 11 dígitos puros, com pontos e hífen ou separados por espaço
const FORMAT = /^(?:\d{3}\.?\d{3}\.?\d{3}-?\d{2}|\d{3} \d{3} \d{3}[ -]\d{2})$/;

export function isValidCpf(value: string): boolean {
  const trimmed = value.trim();
  if (!FORMAT.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;

  const checkDigit = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += Number(digits[i]) * (length + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };

  return checkDigit(9) === Number(digits[9]) && checkDigit(10) === Number(digits[10]);
}

const CPF = new RegExp(
  `${NOT_AFTER_NUMBER}(?:\\d{3}\\.?\\d{3}\\.?\\d{3}-?\\d{2}|\\d{3} \\d{3} \\d{3}[ -]\\d{2})${NOT_BEFORE_NUMBER}`,
  'g',
);
const FULL_MASK = /^\d{3}\.\d{3}\.\d{3}-\d{2}$/;
const NO_MASK = /^\d{11}$/;
const CONTEXT = /cpf/i;

export const detectCpf: Detector = (text, options = {}) => {
  const matches: Match[] = [];

  for (const found of text.matchAll(CPF)) {
    const excerpt = found[0];
    // sem dígitos verificadores corretos não é CPF, é só um número parecido
    if (!isValidCpf(excerpt)) continue;

    const start = found.index;
    const masked = FULL_MASK.test(excerpt);
    const bare = NO_MASK.test(excerpt);

    // 11 dígitos soltos também podem ser um celular com DDD, por isso a confiança menor
    let confidence = masked ? 0.98 : bare ? 0.8 : 0.9;
    if (options.hint === 'cpf' || hasContextBefore(text, start, CONTEXT)) {
      confidence = Math.min(0.99, confidence + 0.15);
    } else if (bare && options.hint === 'telefone') {
      confidence = 0.5;
    }

    matches.push({
      type: 'cpf',
      kind: bare ? 'sem_mascara' : 'com_mascara',
      excerpt,
      start,
      end: start + excerpt.length,
      confidence: round(confidence),
    });
  }

  return matches;
};
