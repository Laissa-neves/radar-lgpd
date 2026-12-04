import { describe, expect, it } from 'vitest';
import { detectAll } from '../src/detectors';
import { DEFAULT_STRATEGIES, StrategyMap, anonymizeTable, anonymizeText, hashValue, maskValue } from '../src/masking';
import { CPF_BARE, CPF_MASKED, SALT } from './helpers';

const mask = (text: string) => maskValue(detectAll(text)[0]);
const all = (strategy: StrategyMap['cpf']): StrategyMap => ({
  cpf: strategy,
  email: strategy,
  telefone: strategy,
  endereco: strategy,
});

describe('maskValue', () => {
  it('CPF mantém só os seis dígitos do meio, com ou sem máscara na origem', () => {
    expect(mask(CPF_MASKED)).toBe('***.770.227-**');
    expect(mask(CPF_BARE)).toBe('***.496.509-**');
  });

  it('e-mail mantém a primeira letra e o domínio', () => {
    expect(mask('marina.duarte@exemplo.com')).toBe('m***@exemplo.com');
    expect(mask('joão@exemplo.com')).toBe('j***@exemplo.com');
  });

  it('e-mail com parte local de uma letra esconde a parte local inteira', () => {
    expect(mask('a@exemplo.com')).toBe('***@exemplo.com');
  });

  it('telefone mantém o DDD e os quatro últimos dígitos', () => {
    expect(mask('(11) 98765-4321')).toBe('(11) *****-4321');
    expect(mask('+55 21 99876-5432')).toBe('(21) *****-5432');
    expect(mask('(31) 3456-7890')).toBe('(31) ****-7890');
    expect(mask('21987650012')).toBe('(21) *****-0012');
  });

  it('CEP mantém os cinco primeiros dígitos', () => {
    expect(mask('01310-100')).toBe('01310-***');
  });

  it('logradouro mantém só o tipo', () => {
    expect(mask('Rua das Acácias, 120')).toBe('Rua ***');
    expect(mask('Av. Paulista, 1000')).toBe('Av. ***');
  });

  it('logradouro com número e letra não deixa sobra', () => {
    expect(anonymizeText('Rua Augusta, 1200A', DEFAULT_STRATEGIES, SALT).result).toBe('Rua ***');
  });
});

describe('hashValue', () => {
  const cpf = { type: 'cpf', kind: 'com_mascara', excerpt: CPF_MASKED } as const;

  it('é estável para o mesmo valor e o mesmo sal', () => {
    expect(hashValue(cpf, SALT)).toBe(hashValue(cpf, SALT));
    expect(hashValue(cpf, SALT)).toMatch(/^cpf_[0-9a-f]{16}$/);
  });

  it('muda quando o sal muda', () => {
    expect(hashValue(cpf, SALT)).not.toBe(hashValue(cpf, 'outro-sal'));
  });

  it('o mesmo dado escrito de outro jeito gera o mesmo hash', () => {
    const bare = { type: 'cpf', kind: 'sem_mascara', excerpt: '89277022710' } as const;
    expect(hashValue(bare, SALT)).toBe(hashValue(cpf, SALT));

    const phoneA = { type: 'telefone', kind: 'celular', excerpt: '(11) 98765-4321' } as const;
    const phoneB = { type: 'telefone', kind: 'celular', excerpt: '+55 11 987654321' } as const;
    expect(hashValue(phoneA, SALT)).toBe(hashValue(phoneB, SALT));

    const mailA = { type: 'email', kind: 'email', excerpt: 'Marina@Exemplo.com' } as const;
    const mailB = { type: 'email', kind: 'email', excerpt: 'marina@exemplo.com' } as const;
    expect(hashValue(mailA, SALT)).toBe(hashValue(mailB, SALT));
  });

  it('valores diferentes geram hashes diferentes', () => {
    const other = { type: 'cpf', kind: 'sem_mascara', excerpt: CPF_BARE } as const;
    expect(hashValue(other, SALT)).not.toBe(hashValue(cpf, SALT));
  });
});

describe('anonymizeText', () => {
  const text = `Marina, CPF ${CPF_MASKED}, marina.duarte@exemplo.com, (11) 98765-4321, Rua das Acácias, 120, CEP 01310-100.`;

  it('mascara tudo por padrão e preserva o resto do texto', () => {
    const { result, replaced } = anonymizeText(text, DEFAULT_STRATEGIES, SALT);
    expect(result).toBe('Marina, CPF ***.770.227-**, m***@exemplo.com, (11) *****-4321, Rua ***, CEP 01310-***.');
    expect(replaced).toEqual({ cpf: 1, email: 1, telefone: 1, endereco: 2 });
  });

  it('aplica uma estratégia diferente por tipo', () => {
    const { result, replaced } = anonymizeText(
      text,
      { cpf: 'hash', email: 'remover', telefone: 'manter', endereco: 'mascarar' },
      SALT,
    );
    expect(result).toMatch(/CPF cpf_[0-9a-f]{16}, \[e-mail removido\], \(11\) 98765-4321, Rua \*\*\*, CEP 01310-\*\*\*\.$/);
    expect(replaced).toEqual({ cpf: 1, email: 1, telefone: 0, endereco: 2 });
  });

  it('remover não deixa nada do dado original', () => {
    const { result } = anonymizeText(text, all('remover'), SALT);
    expect(result).toBe(
      'Marina, CPF [CPF removido], [e-mail removido], [telefone removido], [endereço removido], CEP [endereço removido].',
    );
    expect(detectAll(result)).toEqual([]);
  });

  it('o resultado mascarado ou com hash não tem mais dado detectável', () => {
    expect(detectAll(anonymizeText(text, all('mascarar'), SALT).result)).toEqual([]);
    expect(detectAll(anonymizeText(text, all('hash'), SALT).result)).toEqual([]);
  });

  it('manter em tudo devolve o texto igual', () => {
    const { result, replaced } = anonymizeText(text, all('manter'), SALT);
    expect(result).toBe(text);
    expect(replaced).toEqual({ cpf: 0, email: 0, telefone: 0, endereco: 0 });
  });

  it('texto sem dado pessoal volta igual', () => {
    expect(anonymizeText('Pedido 2026001234 confirmado.', DEFAULT_STRATEGIES, SALT).result).toBe(
      'Pedido 2026001234 confirmado.',
    );
  });

  it('o mesmo CPF repetido recebe o mesmo hash', () => {
    const { result } = anonymizeText(`${CPF_MASKED} e 89277022710`, all('hash'), SALT);
    const [first, second] = result.split(' e ');
    expect(first).toBe(second);
  });
});

describe('anonymizeTable', () => {
  it('mascara célula por célula e mantém o cabeçalho', () => {
    const table = {
      header: ['nome', 'cpf', 'telefone'],
      rows: [
        ['Marina', CPF_MASKED, '(11) 98765-4321'],
        ['Rafael', CPF_BARE, ''],
      ],
    };
    const { table: result, replaced } = anonymizeTable(table, DEFAULT_STRATEGIES, SALT);

    expect(result.header).toEqual(table.header);
    expect(result.rows).toEqual([
      ['Marina', '***.770.227-**', '(11) *****-4321'],
      ['Rafael', '***.496.509-**', ''],
    ]);
    expect(replaced).toEqual({ cpf: 2, email: 0, telefone: 1, endereco: 0 });
  });
});
