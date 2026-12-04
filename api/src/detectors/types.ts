export const DATA_TYPES = ['cpf', 'email', 'telefone', 'endereco'] as const;
export type DataType = (typeof DATA_TYPES)[number];

export interface Match {
  type: DataType;
  // detalhe do tipo: com_mascara, celular, cep, logradouro...
  kind: string;
  excerpt: string;
  start: number;
  end: number;
  // de 0 a 1
  confidence: number;
}

export interface DetectOptions {
  // tipo esperado, quando o texto vem de uma coluna com nome conhecido (cpf, telefone...)
  hint?: DataType;
}

export type Detector = (text: string, options?: DetectOptions) => Match[];

// evita casar um número que é pedaço de outro maior (CNPJ, código de barras, protocolo)
export const NOT_AFTER_NUMBER = '(?<!\\d)(?<!\\d[.\\-/])';
export const NOT_BEFORE_NUMBER = '(?!\\d)(?![.\\-/]\\d)';

// procura uma palavra de contexto logo antes do achado, como "CPF:" ou "tel."
export function hasContextBefore(text: string, start: number, words: RegExp, reach = 20): boolean {
  return words.test(text.slice(Math.max(0, start - reach), start));
}

export const round = (value: number) => Math.round(value * 100) / 100;
