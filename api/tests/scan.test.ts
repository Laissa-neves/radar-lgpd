import { describe, expect, it } from 'vitest';
import { CsvError, decodeCsv, detectDelimiter, parseCsv, toCsv } from '../src/scan/csv';
import { hintFor, scanTable } from '../src/scan/table';
import { scanText } from '../src/scan/text';
import { CPF_LIKE_PHONE, CPF_MASKED } from './helpers';

describe('scanText', () => {
  it('informa linha e coluna de cada achado', () => {
    const text = `Olá,\nmeu CPF é ${CPF_MASKED}\ne o e-mail: ana@exemplo.com`;
    const findings = scanText(text);

    expect(findings).toHaveLength(2);
    expect(findings[0]).toMatchObject({ type: 'cpf', line: 2, column: 11 });
    expect(findings[1]).toMatchObject({ type: 'email', line: 3, column: 13 });
  });

  it('a coluna começa em 1', () => {
    expect(scanText('ana@exemplo.com')[0]).toMatchObject({ line: 1, column: 1 });
  });

  it('dois achados na mesma linha têm colunas diferentes', () => {
    const [first, second] = scanText('ana@exemplo.com bia@exemplo.com');
    expect([first.line, second.line]).toEqual([1, 1]);
    expect(second.column).toBe(17);
  });
});

describe('parseCsv', () => {
  it('lê CSV com vírgula e com ponto e vírgula', () => {
    expect(parseCsv('nome,email\nAna,ana@exemplo.com\n')).toMatchObject({
      header: ['nome', 'email'],
      rows: [['Ana', 'ana@exemplo.com']],
      delimiter: ',',
    });
    expect(parseCsv('nome;endereco\nAna;"Rua das Flores, 10"\n')).toMatchObject({
      rows: [['Ana', 'Rua das Flores, 10']],
      delimiter: ';',
    });
  });

  it('detecta o separador pela primeira linha', () => {
    expect(detectDelimiter('a;b;c\n1,5;2;3')).toBe(';');
    expect(detectDelimiter('a,b,c')).toBe(',');
  });

  it('recusa CSV vazio ou quebrado', () => {
    expect(() => parseCsv('')).toThrow(CsvError);
    expect(() => parseCsv('nome,obs\nAna,"aspas sem fechar\n')).toThrow(CsvError);
  });

  it('escreve de volta com o mesmo separador', () => {
    const table = parseCsv('nome;obs\nAna;"a;b"\n');
    expect(toCsv(table, table.delimiter)).toBe('nome;obs\nAna;"a;b"\n');
  });

  it('neutraliza fórmula de planilha nas células devolvidas', () => {
    const table = { header: ['nome', '=cabecalho'], rows: [['=HYPERLINK("http://exemplo.com")', '+1'], ['-2+3', '@SOMA(A1)'], ['\tx', 'Ana']] };
    const lines = toCsv(table, ',').split('\n');
    expect(lines[0]).toBe("nome,'=cabecalho");
    expect(lines[1]).toBe(`"'=HYPERLINK(""http://exemplo.com"")",'+1`);
    expect(lines[2]).toBe("'-2+3,'@SOMA(A1)");
    expect(lines[3]).toBe("'\tx,Ana");
  });

  it('ignora separador dentro de aspas no cabeçalho', () => {
    expect(detectDelimiter('"a,b,c";d\n1;2')).toBe(';');
    expect(parseCsv('"nome, completo";cpf\nAna;1\n').header).toEqual(['nome, completo', 'cpf']);
  });

  it('guarda a linha do arquivo em que cada registro começa', () => {
    const table = parseCsv('nome,obs\n\nAna,"linha 1\nlinha 2"\n\nBia,x\n');
    expect(table.lines).toEqual([3, 6]);
    expect(scanTable({ ...table, rows: [['ana@exemplo.com'], ['bia@exemplo.com']] }, 2).map((f) => f.line)).toEqual([3, 6]);
  });

  it('recusa arquivo que não está em UTF-8', () => {
    expect(decodeCsv(Buffer.from('nome\nJoão\n', 'utf8'))).toBe('nome\nJoão\n');
    expect(() => decodeCsv(Buffer.from('nome\nJoão\n', 'latin1'))).toThrow(/UTF-8/);
  });
});

describe('scanTable', () => {
  const table = parseCsv(
    ['nome,cpf,telefone,obs', `Marina,${CPF_MASKED},(11) 98765-4321,`, `Rafael,,${CPF_LIKE_PHONE},"mora na Rua das Flores, 10"`].join(
      '\n',
    ),
  );

  it('informa a linha do arquivo, o número e o nome da coluna', () => {
    const findings = scanTable(table, 2);
    expect(findings.map((f) => [f.type, f.line, f.column, f.columnName])).toEqual([
      ['cpf', 2, 2, 'cpf'],
      ['telefone', 2, 3, 'telefone'],
      ['telefone', 3, 3, 'telefone'],
      ['endereco', 3, 4, 'obs'],
    ]);
  });

  it('a posição dentro da célula vem em start e end', () => {
    const address = scanTable(table, 2).at(-1)!;
    expect('mora na Rua das Flores, 10'.slice(address.start, address.end)).toBe('Rua das Flores, 10');
  });

  it('o nome da coluna vira dica para o detector', () => {
    expect(hintFor('CPF do titular')).toBe('cpf');
    expect(hintFor('E-mail')).toBe('email');
    expect(hintFor('celular')).toBe('telefone');
    expect(hintFor('Endereço')).toBe('endereco');
    expect(hintFor('observacao')).toBeUndefined();
  });
});
