import { NextFunction, Request, Response } from 'express';
import { MulterError } from 'multer';
import { ZodError, z } from 'zod';
import { CsvError } from './scan/csv';

// mensagens padrão do Zod em português, para o que não tem mensagem própria no schema
z.config(z.locales.ptBR());

// ids das tabelas são serial (int4); fora da faixa não existe registro
const idSchema = z.coerce.number().int().min(1).max(2_147_483_647);
export const parseId = (value: string) => idSchema.safeParse(value).data ?? null;

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof ZodError) {
    const fields = Object.fromEntries(error.issues.map((issue) => [issue.path.join('.') || 'body', issue.message]));
    res.status(400).json({ error: 'Dados inválidos.', fields });
    return;
  }
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  if (error instanceof CsvError) {
    res.status(400).json({ error: error.message });
    return;
  }
  if (error instanceof MulterError) {
    const tooBig = error.code === 'LIMIT_FILE_SIZE';
    res.status(tooBig ? 413 : 400).json({ error: tooBig ? 'Arquivo maior que o limite de 2 MB.' : 'Envio de arquivo inválido.' });
    return;
  }
  if (error instanceof SyntaxError && 'body' in error) {
    res.status(400).json({ error: 'JSON inválido.' });
    return;
  }
  // erros do próprio Express (corpo grande demais, URL mal codificada) já trazem o status 4xx
  const status = (error as { status?: unknown })?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    const message =
      status === 413 ? 'Corpo da requisição acima do limite de 300 kb.' : status === 400 ? 'Requisição inválida.' : 'Requisição recusada.';
    res.status(status).json({ error: message });
    return;
  }

  console.error(error);
  res.status(500).json({ error: 'Erro interno.' });
}
