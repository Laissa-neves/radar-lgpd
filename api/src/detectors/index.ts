import { detectAddress } from './address';
import { detectCpf } from './cpf';
import { detectEmail } from './email';
import { detectPhone } from './phone';
import { DetectOptions, Match } from './types';

export * from './types';
export { isValidCpf } from './cpf';

const DETECTORS = [detectCpf, detectEmail, detectPhone, detectAddress];

// roda todos os detectores e, quando dois disputam o mesmo trecho, fica o de maior confiança
export function detectAll(text: string, options: DetectOptions = {}): Match[] {
  const candidates = DETECTORS.flatMap((detect) => detect(text, options)).sort(
    (a, b) => b.confidence - a.confidence || b.end - b.start - (a.end - a.start),
  );

  const accepted: Match[] = [];
  for (const candidate of candidates) {
    const overlaps = accepted.some((match) => candidate.start < match.end && match.start < candidate.end);
    if (!overlaps) accepted.push(candidate);
  }

  return accepted.sort((a, b) => a.start - b.start);
}
