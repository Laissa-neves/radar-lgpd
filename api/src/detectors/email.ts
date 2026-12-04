import { Detector, Match } from './types';

// a parte local aceita letras com acento ("joão@..."); o domínio fica em ASCII
const EMAIL = /(?<![\p{L}\p{N}._%+-])[\p{L}\p{N}][\p{L}\p{N}._%+-]*@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/gu;

export const detectEmail: Detector = (text) => {
  const matches: Match[] = [];

  for (const found of text.matchAll(EMAIL)) {
    const excerpt = found[0];
    const [local, domain] = excerpt.split('@');
    if (local.includes('..') || local.endsWith('.')) continue;
    if (domain.split('.').some((part) => part.startsWith('-') || part.endsWith('-'))) continue;

    matches.push({
      type: 'email',
      kind: 'email',
      excerpt,
      start: found.index,
      end: found.index + excerpt.length,
      confidence: 0.95,
    });
  }

  return matches;
};
