import { describe, expect, it } from 'vitest';
import { detectAll } from '../src/detectors';
import { CPF_BARE, CPF_LIKE_PHONE, CPF_MASKED } from './helpers';

describe('detectAll', () => {
  it('encontra os quatro tipos em um texto e devolve na ordem em que aparecem', () => {
    const text = `Marina, CPF ${CPF_MASKED}, e-mail marina.duarte@exemplo.com, tel (11) 98765-4321, Rua das Acácias, 120, CEP 01310-100.`;
    const found = detectAll(text);

    expect(found.map((match) => match.type)).toEqual(['cpf', 'email', 'telefone', 'endereco', 'endereco']);
    expect(found.map((match) => match.start)).toEqual([...found.map((match) => match.start)].sort((a, b) => a - b));
    for (const match of found) {
      expect(text.slice(match.start, match.end)).toBe(match.excerpt);
      expect(match.confidence).toBeGreaterThan(0);
      expect(match.confidence).toBeLessThanOrEqual(1);
    }
  });

  it('não devolve dois achados para o mesmo trecho', () => {
    const found = detectAll(`${CPF_LIKE_PHONE} ${CPF_MASKED} (11) 98765-4321`);
    for (const a of found) {
      for (const b of found) {
        if (a !== b) expect(a.end <= b.start || b.end <= a.start).toBe(true);
      }
    }
  });

  it('11 dígitos que valem como CPF e como celular ficam como CPF', () => {
    const found = detectAll(`cadastro ${CPF_LIKE_PHONE}`);
    expect(found).toHaveLength(1);
    expect(found[0].type).toBe('cpf');
  });

  it('a dica da coluna inverte a decisão', () => {
    expect(detectAll(CPF_LIKE_PHONE, { hint: 'telefone' })[0].type).toBe('telefone');
    expect(detectAll(CPF_LIKE_PHONE, { hint: 'cpf' })[0].type).toBe('cpf');
  });

  it('11 dígitos que não fecham como CPF ficam como telefone', () => {
    const found = detectAll('21987650012');
    expect(found).toHaveLength(1);
    expect(found[0].type).toBe('telefone');
  });

  it('texto sem dado pessoal não gera achado', () => {
    const text = 'Pedido 2026001234 de 03/12/2026, total R$ 1.234,56, nota 000.123.456, CNPJ 12.345.678/0001-90.';
    expect(detectAll(text)).toEqual([]);
    expect(detectAll('')).toEqual([]);
  });

  it('CPF sem máscara não é confundido com CEP nem telefone', () => {
    const found = detectAll(`doc ${CPF_BARE}`);
    expect(found.map((match) => match.type)).toEqual(['cpf']);
  });

  it('CPF e endereço juntos aparecem os dois', () => {
    const found = detectAll('Mora na Rua Augusta 120 CPF 89277022710');
    expect(found.map((match) => [match.type, match.excerpt])).toEqual([
      ['endereco', 'Rua Augusta 120'],
      ['cpf', '89277022710'],
    ]);
  });

  it('na sobreposição o logradouro é aparado em vez de sumir', () => {
    const found = detectAll('Rua Augusta 11 98765-4321');
    expect(found.map((match) => [match.type, match.excerpt])).toEqual([
      ['endereco', 'Rua Augusta'],
      ['telefone', '11 98765-4321'],
    ]);
    for (const match of found) expect(match.end).toBe(match.start + match.excerpt.length);
  });
});
