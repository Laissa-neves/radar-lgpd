import { Detector, Match, NOT_AFTER_NUMBER, NOT_BEFORE_NUMBER, hasContextBefore, round } from './types';

const CEP = new RegExp(`${NOT_AFTER_NUMBER}\\d{2}\\.?\\d{3}-\\d{3}${NOT_BEFORE_NUMBER}`, 'g');
const CEP_NO_MASK = new RegExp(`${NOT_AFTER_NUMBER}\\d{8}${NOT_BEFORE_NUMBER}`, 'g');
const CEP_CONTEXT = /cep/i;

// formas por extenso valem sozinhas; abreviações curtas ("R.", "Al.") só com número
const FULL_TYPES = ['Rua', 'Avenida', 'Av.', 'Av', 'Travessa', 'Alameda', 'Rodovia', 'Estrada', 'Praça', 'Largo'];
const SHORT_TYPES = ['R.', 'Al.', 'Tv.', 'Rod.', 'Pça.', 'Pç.'];

const variants = (word: string) => [word, word.toLowerCase(), word.toUpperCase()];
const escape = (word: string) => word.replace(/\./g, '\\.');
const alternatives = (words: string[]) =>
  [...new Set(words.flatMap(variants))]
    .sort((a, b) => b.length - a.length)
    .map(escape)
    .join('|');

// palavras que encerram o nome do logradouro: o que vem depois é outro dado
const STOP = `(?!(?:${alternatives(['Telefone', 'Celular', 'WhatsApp', 'E-mail', 'Email', 'Fone', 'CEP', 'CPF', 'Tel'])})(?!\\p{L}))`;

// número da casa: até 5 dígitos, com letra opcional ("1200A"), e nunca pedaço de CEP ou telefone
const HOUSE = `\\d{1,5}[A-Za-z]?(?![.\\-/]?\\d)`;

// nome do logradouro: palavras com inicial maiúscula, números ou títulos ("Dr."), com "de", "da", "dos" no meio
const TITLES = 'Dr|Dra|Pe|Sta|Sto|Cel|Gal|Gen|Mal|Cap|Ten|Maj|Alm|Brig|Prof|Eng|Des|Pres|Gov|Sen|Dep|Vis|Cons';
const WORD = `${STOP}(?:(?:${TITLES})\\.|\\p{Lu}[\\p{L}']*|\\d{1,5}(?![.\\-/]?\\d))`;
const LINK = '(?:(?:de|da|do|das|dos|e)[ \\t]+)?';
const NAME = `${LINK}${WORD}(?:[ \\t]+${LINK}${WORD}){0,5}`;
const NUMBER = `(?:,?[ \\t]*(?:n[ºo°]?\\.?[ \\t]*)?${HOUSE})?`;

const STREET = new RegExp(
  `(?<![\\p{L}\\d])(${alternatives([...FULL_TYPES, ...SHORT_TYPES])})[ \\t]+(${NAME})(${NUMBER})(?![\\p{L}\\d])`,
  'gu',
);
const SHORT = new Set(SHORT_TYPES.flatMap(variants));

// tudo em minúsculas ("rua das acácias, 120") só vale com o tipo por extenso e o número logo depois
const LOWER_WORD = `${STOP}\\p{L}[\\p{L}']*`;
const STREET_LOWER = new RegExp(
  `(?<![\\p{L}\\d])(?:${alternatives(FULL_TYPES)})[ \\t]+${LOWER_WORD}(?:[ \\t]+${LOWER_WORD}){0,4}(?:,[ \\t]*|[ \\t]+)(?:n[ºo°]?\\.?[ \\t]*)?${HOUSE}(?![\\p{L}\\d])`,
  'gu',
);

// sem número, "Largo" costuma ser adjetivo ("Largo Sorriso"); só vale com "do", "da"...
const STARTS_WITH_LINK = /^(?:de|da|do|das|dos)[ \t]/;
const firstWord = (name: string) => name.replace(STARTS_WITH_LINK, '').split(/[ \t]/, 1)[0];

export const detectAddress: Detector = (text, options = {}) => {
  const matches: Match[] = [];
  const push = (kind: string, excerpt: string, start: number, confidence: number) =>
    matches.push({ type: 'endereco', kind, excerpt, start, end: start + excerpt.length, confidence: round(confidence) });

  for (const found of text.matchAll(CEP)) {
    const context = options.hint === 'endereco' || hasContextBefore(text, found.index, CEP_CONTEXT, 12);
    push('cep', found[0], found.index, context ? 0.97 : 0.9);
  }

  // oito dígitos sem hífen só contam como CEP quando o contexto diz que é
  for (const found of text.matchAll(CEP_NO_MASK)) {
    if (hasContextBefore(text, found.index, CEP_CONTEXT, 12)) push('cep', found[0], found.index, 0.7);
  }

  for (const found of text.matchAll(STREET)) {
    const [excerpt, type, name, number] = found;
    // o nome pode ter engolido o número ("Rua Augusta 1200")
    const hasNumber = number !== '' || /[ \t]\d{1,5}$/.test(name);
    if (SHORT.has(type) && !hasNumber) continue;
    // sem número, nome de uma letra ("A Praça É Nossa") ou "Largo" sem ligação é frase comum
    if (!hasNumber && ([...firstWord(name)].length < 2 || (/^largo$/i.test(type) && !STARTS_WITH_LINK.test(name)))) continue;
    push('logradouro', excerpt, found.index, hasNumber ? 0.85 : 0.6);
  }

  const streets = matches.filter((match) => match.kind === 'logradouro');
  for (const found of text.matchAll(STREET_LOWER)) {
    const end = found.index + found[0].length;
    if (streets.some((match) => found.index < match.end && match.start < end)) continue;
    push('logradouro', found[0], found.index, 0.8);
  }

  return matches;
};
