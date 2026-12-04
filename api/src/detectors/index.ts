import { detectAddress } from './address';
import { detectCpf } from './cpf';
import { detectEmail } from './email';
import { detectPhone } from './phone';
import { DetectOptions, Match } from './types';

export * from './types';
export { isValidCpf } from './cpf';

const DETECTORS = [detectCpf, detectEmail, detectPhone, detectAddress];

const overlaps = (a: Match, b: Match) => a.start < b.end && b.start < a.end;

// logradouro que encosta em outro achado perde só o pedaço final, desde que sobre tipo e nome
function trimStreet(candidate: Match, accepted: Match[]): Match | null {
  const clashes = accepted.filter((match) => overlaps(candidate, match));
  if (clashes.length === 0) return candidate;
  const cut = Math.min(...clashes.map((match) => match.start));
  if (candidate.kind !== 'logradouro' || cut <= candidate.start) return null;

  const excerpt = candidate.excerpt.slice(0, cut - candidate.start).replace(/[\s,;:-]+$/u, '');
  if (!/[ \t]\S{2,}/.test(excerpt)) return null;
  return { ...candidate, excerpt, end: candidate.start + excerpt.length };
}

// roda todos os detectores e, quando dois disputam o mesmo trecho, fica o de maior confiança
export function detectAll(text: string, options: DetectOptions = {}): Match[] {
  const candidates = DETECTORS.flatMap((detect) => detect(text, options)).sort(
    (a, b) => b.confidence - a.confidence || b.end - b.start - (a.end - a.start),
  );

  const accepted: Match[] = [];
  for (const candidate of candidates) {
    const fitted = trimStreet(candidate, accepted);
    if (fitted) accepted.push(fitted);
  }

  return accepted.sort((a, b) => a.start - b.start);
}
