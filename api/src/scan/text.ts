import { detectAll } from '../detectors';
import { Finding } from './types';

export function scanText(text: string): Finding[] {
  // início de cada linha, para converter a posição no texto em linha e coluna
  const lineStarts = [0];
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\n') lineStarts.push(i + 1);
  }

  let line = 0;
  return detectAll(text).map((match) => {
    while (line + 1 < lineStarts.length && lineStarts[line + 1] <= match.start) line++;
    return { ...match, line: line + 1, column: match.start - lineStarts[line] + 1 };
  });
}
