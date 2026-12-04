import { Router } from 'express';
import { z } from 'zod';
import { recordAudit } from '../audit';
import { DATA_TYPES } from '../detectors';
import { HttpError } from '../http';
import { DEFAULT_STRATEGIES, STRATEGIES, StrategyMap, anonymizeTable, anonymizeText, maskPersonalData } from '../masking';
import { decodeCsv, parseCsv, toCsv } from '../scan/csv';
import { Context, MAX_TEXT_LENGTH, upload, uploadedName } from './context';

// tipo sem estratégia informada é mascarado
const strategiesSchema = z
  .object(Object.fromEntries(DATA_TYPES.map((type) => [type, z.enum(STRATEGIES, 'Estratégia inválida.').optional()])))
  .strict()
  .optional()
  .transform((value) => ({ ...DEFAULT_STRATEGIES, ...value }) as StrategyMap);

const textSchema = z.object({
  text: z.string().min(1, 'Informe o texto.').max(MAX_TEXT_LENGTH, 'Texto acima do limite de 100 mil caracteres.'),
  strategies: strategiesSchema,
});

export function anonymizeRoutes({ db, demoUser, hashSalt }: Context) {
  const router = Router();

  router.post('/anonymize/text', async (req, res) => {
    const { text, strategies } = textSchema.parse(req.body);
    const { result, replaced } = anonymizeText(text, strategies, hashSalt);

    await recordAudit(db, {
      actor: demoUser,
      action: 'anonimizacao.texto',
      entity: 'texto',
      details: { estrategias: strategies, substituidos: replaced },
    });
    res.json({ result, replaced, strategies });
  });

  router.post('/anonymize/csv', upload.single('file'), async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Envie o arquivo CSV no campo "file".');

    // em multipart as estratégias chegam como texto JSON
    let raw: unknown;
    try {
      raw = req.body.strategies ? JSON.parse(req.body.strategies) : undefined;
    } catch {
      throw new HttpError(400, 'O campo "strategies" precisa ser um JSON.');
    }
    const strategies = strategiesSchema.parse(raw);

    const parsed = parseCsv(decodeCsv(req.file.buffer));
    const { table, replaced } = anonymizeTable(parsed, strategies, hashSalt);
    const filename = uploadedName(req.file);

    await recordAudit(db, {
      actor: demoUser,
      action: 'anonimizacao.csv',
      entity: 'csv',
      details: { arquivo: maskPersonalData(filename), registros: parsed.rows.length, estrategias: strategies, substituidos: replaced },
    });
    res.json({
      result: toCsv(table, parsed.delimiter),
      replaced,
      strategies,
      filename: filename.replace(/(\.csv)?$/i, '-anonimizado.csv'),
    });
  });

  return router;
}
