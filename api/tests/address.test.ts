import { describe, expect, it } from 'vitest';
import { detectAddress } from '../src/detectors/address';

const excerpts = (text: string) => detectAddress(text).map((match) => match.excerpt);
const byKind = (text: string, kind: string) =>
  detectAddress(text)
    .filter((match) => match.kind === kind)
    .map((match) => match.excerpt);

describe('detectAddress: CEP', () => {
  it('encontra CEP com hífen', () => {
    const [match] = detectAddress('Entrega no 01310-100 amanhã');
    expect(match).toMatchObject({ type: 'endereco', kind: 'cep', excerpt: '01310-100', confidence: 0.9 });
  });

  it('encontra CEP no formato antigo com ponto', () => {
    expect(byKind('01.310-100', 'cep')).toEqual(['01.310-100']);
  });

  it('só aceita CEP sem hífen quando o contexto diz que é CEP', () => {
    expect(byKind('CEP: 01310100', 'cep')).toEqual(['01310100']);
    expect(byKind('matrícula 01310100', 'cep')).toEqual([]);
    expect(detectAddress('cep 01310100')[0].confidence).toBe(0.7);
  });

  it('aumenta a confiança com a palavra CEP antes', () => {
    expect(detectAddress('CEP 22021-001')[0].confidence).toBe(0.97);
  });

  it('ignora números parecidos', () => {
    expect(byKind('telefone 98765-4321', 'cep')).toEqual([]);
    expect(byKind('lote 123456-789', 'cep')).toEqual([]);
    expect(byKind('ref 01310-1000', 'cep')).toEqual([]);
    expect(byKind('CPF 892.770.227-10', 'cep')).toEqual([]);
  });
});

describe('detectAddress: logradouro', () => {
  it('encontra rua com número', () => {
    const [match] = detectAddress('Moro na Rua das Acácias, 120, Centro.');
    expect(match).toMatchObject({ kind: 'logradouro', excerpt: 'Rua das Acácias, 120', confidence: 0.85 });
  });

  it('encontra os tipos mais comuns, por extenso e abreviados', () => {
    expect(excerpts('Av. Paulista, 1000')).toEqual(['Av. Paulista, 1000']);
    expect(excerpts('Avenida Brasil 500')).toEqual(['Avenida Brasil 500']);
    expect(excerpts('Travessa do Mercado, 8')).toEqual(['Travessa do Mercado, 8']);
    expect(excerpts('Alameda Santos, nº 1200')).toEqual(['Alameda Santos, nº 1200']);
    expect(excerpts('Rodovia Admar Gonzaga, 1200')).toEqual(['Rodovia Admar Gonzaga, 1200']);
    expect(excerpts('R. Augusta, 300')).toEqual(['R. Augusta, 300']);
    expect(excerpts('Praça da Sé, 10')).toEqual(['Praça da Sé, 10']);
  });

  it('aceita número e título no nome', () => {
    expect(excerpts('Rua 7 de Setembro, 45')).toEqual(['Rua 7 de Setembro, 45']);
    expect(excerpts('Av. Dr. Arnaldo, 455')).toEqual(['Av. Dr. Arnaldo, 455']);
  });

  it('aceita tudo em maiúsculas ou tipo em minúsculas', () => {
    expect(excerpts('AVENIDA BRASIL, 500')).toEqual(['AVENIDA BRASIL, 500']);
    expect(excerpts('rua das Flores, 12')).toEqual(['rua das Flores, 12']);
  });

  it('sem número a confiança é menor', () => {
    const [match] = detectAddress('Fica na Avenida Atlântica');
    expect(match).toMatchObject({ excerpt: 'Avenida Atlântica', confidence: 0.6 });
  });

  it('para no fim da frase', () => {
    expect(excerpts('Moro na Rua das Flores. Amanhã eu volto.')).toEqual(['Rua das Flores']);
    expect(excerpts('Praça da Sé. Av Ipiranga')).toEqual(['Praça da Sé', 'Av Ipiranga']);
  });

  it('não atravessa quebra de linha', () => {
    expect(excerpts('Rua\nJoão')).toEqual([]);
    expect(excerpts('Rua das Flores\nMaria')).toEqual(['Rua das Flores']);
  });

  it('ignora a palavra usada em frase comum', () => {
    expect(excerpts('a rua estava vazia')).toEqual([]);
    expect(excerpts('Rua sem saída')).toEqual([]);
    expect(excerpts('O largo sorriso dela')).toEqual([]);
    expect(excerpts('Prefiro a estrada de terra')).toEqual([]);
  });

  it('ignora abreviação curta sem número, que pode ser inicial de nome', () => {
    expect(excerpts('R. Silva assinou o contrato')).toEqual([]);
    expect(excerpts('Al. Santos esteve aqui')).toEqual([]);
  });

  it('ignora o tipo dentro de outra palavra', () => {
    expect(excerpts('Ele Trava Tudo, 10')).toEqual([]);
    expect(excerpts('Larguras Variadas 20')).toEqual([]);
  });

  it('encontra logradouro e CEP no mesmo endereço', () => {
    const found = detectAddress('Av. Atlântica, 2040, apto 51, Rio de Janeiro - RJ, 22021-001');
    expect(found.map((match) => match.kind).sort()).toEqual(['cep', 'logradouro']);
  });

  it('o número do logradouro tem no máximo 5 dígitos e não engole CEP, CPF ou telefone', () => {
    expect(excerpts('Rua das Acácias 120 CEP 01310-100')).toEqual(['01310-100', 'Rua das Acácias 120']);
    expect(excerpts('Mora na Rua Augusta 120 CPF 89277022710')).toEqual(['Rua Augusta 120']);
    expect(excerpts('Av Paulista 1000 11987654321')).toEqual(['Av Paulista 1000']);
    expect(excerpts('Rua Augusta 120 Tel 11987654321')).toEqual(['Rua Augusta 120']);
  });

  it('o número com letra entra no achado', () => {
    expect(excerpts('Rua Augusta, 1200A')).toEqual(['Rua Augusta, 1200A']);
    expect(excerpts('Rua Augusta 15b, fundos')).toEqual(['Rua Augusta 15b']);
  });

  it('aceita o endereço todo em minúsculas quando vem com número', () => {
    const [match] = detectAddress('mora na rua das acácias, 120');
    expect(match).toMatchObject({ kind: 'logradouro', excerpt: 'rua das acácias, 120' });
    expect(excerpts('rua augusta 300')).toEqual(['rua augusta 300']);
    expect(excerpts('a rua estava vazia')).toEqual([]);
  });

  it('ignora nome de programa e expressão comum sem número', () => {
    expect(excerpts('A Praça É Nossa passa hoje.')).toEqual([]);
    expect(excerpts('Deu um Largo Sorriso.')).toEqual([]);
    expect(excerpts('Encontro no Largo do Arouche')).toEqual(['Largo do Arouche']);
  });
});
