import { describe, expect, it } from 'vitest';
import { detectCpf, isValidCpf } from '../src/detectors/cpf';
import { CPF_BARE, CPF_LIKE_PHONE, CPF_MASKED } from './helpers';

describe('isValidCpf', () => {
  it('aceita CPF válido com e sem máscara', () => {
    expect(isValidCpf(CPF_MASKED)).toBe(true);
    expect(isValidCpf('89277022710')).toBe(true);
    expect(isValidCpf(CPF_BARE)).toBe(true);
  });

  it('aceita CPF cujo dígito verificador calculado é 10 e vira 0', () => {
    expect(isValidCpf('192.163.524-00')).toBe(true);
  });

  it('recusa dígito verificador errado', () => {
    expect(isValidCpf('892.770.227-11')).toBe(false);
    expect(isValidCpf('892.770.227-20')).toBe(false);
    expect(isValidCpf('123.456.789-00')).toBe(false);
  });

  it('recusa sequências de um dígito só, que passam na conta mas não existem', () => {
    for (const digit of '0123456789') {
      expect(isValidCpf(digit.repeat(11))).toBe(false);
    }
  });

  it('recusa tamanho errado e texto', () => {
    expect(isValidCpf('')).toBe(false);
    expect(isValidCpf('8927702271')).toBe(false);
    expect(isValidCpf('892770227100')).toBe(false);
    expect(isValidCpf('abc')).toBe(false);
  });

  it('exige o formato de CPF, sem letras no meio', () => {
    expect(isValidCpf('892 770 227 10')).toBe(true);
    expect(isValidCpf(' 892.770.227-10 ')).toBe(true);
    expect(isValidCpf('abc892x770y227-10 zz')).toBe(false);
    expect(isValidCpf('8 9 2 7 7 0 2 2 7 1 0')).toBe(false);
    expect(isValidCpf('892-770-227-10')).toBe(false);
  });
});

describe('detectCpf', () => {
  it('encontra CPF com máscara e informa a posição', () => {
    const text = `Titular ${CPF_MASKED} cadastrado`;
    const [match, ...rest] = detectCpf(text);

    expect(rest).toHaveLength(0);
    expect(match).toMatchObject({ type: 'cpf', kind: 'com_mascara', excerpt: CPF_MASKED, start: 8, end: 22 });
    expect(text.slice(match.start, match.end)).toBe(CPF_MASKED);
  });

  it('encontra CPF sem máscara, com confiança menor', () => {
    const [masked] = detectCpf(`doc ${CPF_MASKED}`);
    const [bare] = detectCpf(`doc ${CPF_BARE}`);

    expect(bare).toMatchObject({ kind: 'sem_mascara', excerpt: CPF_BARE });
    expect(bare.confidence).toBeLessThan(masked.confidence);
  });

  it('encontra CPF com máscara parcial', () => {
    expect(detectCpf('892770227-10')).toHaveLength(1);
    expect(detectCpf('892.770.22710')).toHaveLength(1);
  });

  it('encontra vários CPFs no mesmo texto', () => {
    const found = detectCpf(`${CPF_MASKED}; ${CPF_BARE}, 563.677.974-75.`);
    expect(found.map((match) => match.excerpt)).toEqual([CPF_MASKED, CPF_BARE, '563.677.974-75']);
  });

  it('ignora número no formato de CPF com dígitos verificadores errados', () => {
    expect(detectCpf('CPF 123.456.789-00 e 89277022711')).toHaveLength(0);
    expect(detectCpf('000.000.000-00 e 11111111111')).toHaveLength(0);
  });

  it('ignora CPF válido que é pedaço de um número maior', () => {
    expect(detectCpf(`pedido ${CPF_BARE}123`)).toHaveLength(0);
    expect(detectCpf(`código 77${CPF_BARE}`)).toHaveLength(0);
    expect(detectCpf(`lote 12.${CPF_MASKED}`)).toHaveLength(0);
    expect(detectCpf(`${CPF_MASKED}/0001`)).toHaveLength(0);
  });

  it('ignora CNPJ', () => {
    expect(detectCpf('CNPJ 12.345.678/0001-90 e 12345678000190')).toHaveLength(0);
  });

  it('aumenta a confiança quando a palavra CPF vem antes', () => {
    const [plain] = detectCpf(`número ${CPF_BARE}`);
    const [labeled] = detectCpf(`CPF: ${CPF_BARE}`);
    expect(labeled.confidence).toBeGreaterThan(plain.confidence);
  });

  it('usa o nome da coluna como dica', () => {
    const [asCpf] = detectCpf(CPF_LIKE_PHONE, { hint: 'cpf' });
    const [asPhone] = detectCpf(CPF_LIKE_PHONE, { hint: 'telefone' });
    expect(asCpf.confidence).toBe(0.95);
    expect(asPhone.confidence).toBe(0.5);
  });

  it('aceita pontuação logo depois do CPF', () => {
    expect(detectCpf(`O CPF é ${CPF_MASKED}.`)).toHaveLength(1);
    expect(detectCpf(`(${CPF_MASKED})`)).toHaveLength(1);
  });

  it('encontra CPF separado por espaços', () => {
    expect(detectCpf('CPF 892 770 227 10')).toMatchObject([{ excerpt: '892 770 227 10' }]);
  });
});
