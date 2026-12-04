import { describe, expect, it } from 'vitest';
import { detectEmail } from '../src/detectors/email';

const excerpts = (text: string) => detectEmail(text).map((match) => match.excerpt);

describe('detectEmail', () => {
  it('encontra e-mails comuns', () => {
    expect(excerpts('Escreva para marina.duarte@exemplo.com ou suporte+lgpd@exemplo.com.br')).toEqual([
      'marina.duarte@exemplo.com',
      'suporte+lgpd@exemplo.com.br',
    ]);
  });

  it('informa a posição', () => {
    const text = 'contato: ana_2@exemplo.com';
    const [match] = detectEmail(text);
    expect(text.slice(match.start, match.end)).toBe('ana_2@exemplo.com');
    expect(match).toMatchObject({ type: 'email', confidence: 0.95 });
  });

  it('não leva a pontuação do fim da frase', () => {
    expect(excerpts('Meu e-mail é joao@exemplo.com.')).toEqual(['joao@exemplo.com']);
    expect(excerpts('(joao@exemplo.com), <ana@exemplo.com>')).toEqual(['joao@exemplo.com', 'ana@exemplo.com']);
  });

  it('aceita subdomínio e maiúsculas', () => {
    expect(excerpts('Joao.Silva@mail.exemplo.com')).toEqual(['Joao.Silva@mail.exemplo.com']);
  });

  it('ignora o que só parece e-mail', () => {
    expect(excerpts('usuário@ sem domínio')).toEqual([]);
    expect(excerpts('@fulano no perfil')).toEqual([]);
    expect(excerpts('a@b')).toEqual([]);
    expect(excerpts('preço: 10@unidade')).toEqual([]);
    expect(excerpts('joao@exemplo.c')).toEqual([]);
  });

  it('ignora parte local malformada', () => {
    expect(excerpts('x..y@exemplo.com')).toEqual([]);
    expect(excerpts('joao.@exemplo.com')).toEqual([]);
    expect(excerpts('joao@-exemplo.com')).toEqual([]);
  });

  it('aceita acento na parte local sem cortar o e-mail', () => {
    expect(excerpts('escreva para joão@exemplo.com ou ana.lúcia@exemplo.com')).toEqual([
      'joão@exemplo.com',
      'ana.lúcia@exemplo.com',
    ]);
  });
});
