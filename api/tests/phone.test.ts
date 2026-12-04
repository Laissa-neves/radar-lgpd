import { describe, expect, it } from 'vitest';
import { detectPhone, parsePhone } from '../src/detectors/phone';

const excerpts = (text: string) => detectPhone(text).map((match) => match.excerpt);

describe('detectPhone', () => {
  it('encontra celular com DDD nos formatos mais usados', () => {
    for (const phone of ['(11) 98765-4321', '11 98765-4321', '(11)98765-4321', '11 987654321', '(011) 98765-4321']) {
      const found = detectPhone(`ligar para ${phone} hoje`);
      expect(found, phone).toHaveLength(1);
      expect(found[0]).toMatchObject({ type: 'telefone', kind: 'celular', excerpt: phone });
    }
  });

  it('encontra fixo com DDD', () => {
    for (const phone of ['(31) 3456-7890', '31 3456-7890', '(31) 34567890']) {
      const found = detectPhone(phone);
      expect(found, phone).toHaveLength(1);
      expect(found[0].kind).toBe('fixo');
    }
  });

  it('encontra número com código do país', () => {
    const [match] = detectPhone('WhatsApp +55 21 99876-5432');
    expect(match).toMatchObject({ kind: 'celular', excerpt: '+55 21 99876-5432', confidence: 0.99 });
    expect(excerpts('5521998765432')).toEqual(['5521998765432']);
  });

  it('encontra número só com dígitos, com confiança baixa', () => {
    const [mobile] = detectPhone('21987650012');
    const [landline] = detectPhone('1134567890');
    expect(mobile).toMatchObject({ kind: 'celular', confidence: 0.6 });
    expect(landline).toMatchObject({ kind: 'fixo', confidence: 0.6 });
  });

  it('aumenta a confiança com contexto ou com a dica da coluna', () => {
    expect(detectPhone('21987650012', { hint: 'telefone' })[0].confidence).toBe(0.7);
    expect(detectPhone('Telefone: 21987650012')[0].confidence).toBe(0.7);
    expect(detectPhone('(21) 98765-0012')[0].confidence).toBe(0.9);
  });

  it('ignora DDD que não existe', () => {
    expect(excerpts('(00) 91234-5678')).toEqual([]);
    expect(excerpts('(20) 98765-4321')).toEqual([]);
    expect(excerpts('2026001234')).toEqual([]);
  });

  it('ignora número sem DDD', () => {
    expect(excerpts('98765-4321')).toEqual([]);
    expect(excerpts('3456-7890')).toEqual([]);
  });

  it('ignora celular sem o nono dígito e fixo com início inválido', () => {
    expect(excerpts('(11) 8765-4321')).toEqual([]);
    expect(excerpts('(11) 0456-7890')).toEqual([]);
  });

  it('ignora datas, valores, CEP e CNPJ', () => {
    expect(excerpts('Em 03/12/2026 pagou R$ 1.234,56')).toEqual([]);
    expect(excerpts('2026-12-03 10:45:00')).toEqual([]);
    expect(excerpts('CEP 01310-100')).toEqual([]);
    expect(excerpts('CNPJ 12.345.678/0001-90')).toEqual([]);
  });

  it('ignora telefone que é pedaço de um número maior', () => {
    expect(excerpts('boleto 34191119876543210000')).toEqual([]);
    expect(excerpts('ref 11987654321-9')).toEqual([]);
  });

  it('informa a posição', () => {
    const text = 'Tel.: (48) 3222-0099 (comercial)';
    const [match] = detectPhone(text);
    expect(text.slice(match.start, match.end)).toBe('(48) 3222-0099');
  });

  it('ignora número só com dígitos quando o contexto é de valor', () => {
    expect(excerpts('valor 1132345678 reais')).toEqual([]);
    expect(excerpts('total de R$ 1132345678')).toEqual([]);
    expect(excerpts('tel 1132345678')).toEqual(['1132345678']);
  });
});

describe('parsePhone', () => {
  it('separa DDD e número', () => {
    expect(parsePhone('+55 (11) 98765-4321')).toEqual({ ddd: '11', number: '987654321', mobile: true });
    expect(parsePhone('31 3456-7890')).toEqual({ ddd: '31', number: '34567890', mobile: false });
    expect(parsePhone('abc')).toBeNull();
  });
});
