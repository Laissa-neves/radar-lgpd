import { Router } from 'express';
import { z } from 'zod';
import { recordAudit } from '../audit';
import { HttpError, parseId } from '../http';
import { maskPersonalData } from '../masking';
import { classifyRisk } from '../risk';
import { decodeCsv, parseCsv } from '../scan/csv';
import { MAX_TABLE_ROWS, UnknownColumnError, listSampleTables, readSampleTable } from '../scan/sample';
import { getScan, listScans, saveScan } from '../scan/store';
import { scanTable } from '../scan/table';
import { scanText } from '../scan/text';
import { Finding, ScanSource } from '../scan/types';
import { Context, MAX_TEXT_LENGTH, upload, uploadedName } from './context';

const textSchema = z.object({
  text: z.string().min(1, 'Informe o texto.').max(MAX_TEXT_LENGTH, 'Texto acima do limite de 100 mil caracteres.'),
});

const tableSchema = z.object({
  table: z.string().min(1, 'Informe a tabela.'),
  columns: z.array(z.string().min(1)).max(50).optional(),
});

export function scanRoutes({ db, demoUser }: Context) {
  const router = Router();

  // guarda a varredura, registra na auditoria e devolve os achados com o trecho original
  async function finish(source: ScanSource, label: string, findings: Finding[], records: number) {
    const risk = classifyRisk(findings, source !== 'texto');
    const scan = await saveScan(db, { source, label, risk, findings, actor: demoUser });
    await recordAudit(db, {
      actor: demoUser,
      action: `varredura.${source}`,
      entity: 'scan',
      entityId: scan.id,
      details: { origem: label, registros: records, achados: risk.total, risco: risk.level, por_tipo: risk.counts },
    });
    return { ...scan, records, findings };
  }

  router.post('/scans/text', async (req, res) => {
    const { text } = textSchema.parse(req.body);
    const records = text.split('\n').length;
    res.status(201).json(await finish('texto', 'Texto livre', scanText(text), records));
  });

  router.post('/scans/csv', upload.single('file'), async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Envie o arquivo CSV no campo "file".');
    const table = parseCsv(decodeCsv(req.file.buffer));
    // o nome do arquivo fica no histórico e na auditoria, então sai mascarado
    const label = maskPersonalData(uploadedName(req.file));
    res.status(201).json(await finish('csv', label, scanTable(table, 2), table.rows.length));
  });

  router.get('/tables', async (_req, res) => {
    res.json({ tables: await listSampleTables(db), maxRows: MAX_TABLE_ROWS });
  });

  router.post('/scans/table', async (req, res) => {
    const { table: tableName, columns } = tableSchema.parse(req.body);
    let table;
    try {
      table = await readSampleTable(db, tableName, columns);
    } catch (error) {
      if (error instanceof UnknownColumnError) throw new HttpError(400, error.message);
      throw error;
    }
    if (!table) throw new HttpError(404, 'Tabela não encontrada no banco de exemplo.');

    const label = `exemplo.${tableName} (${table.header.join(', ')})`;
    res.status(201).json(await finish('tabela', label, scanTable(table, 1), table.rows.length));
  });

  router.get('/scans', async (_req, res) => {
    res.json({ scans: await listScans(db, 50) });
  });

  router.get('/scans/:id', async (req, res) => {
    const id = parseId(req.params.id);
    const scan = id ? await getScan(db, id) : null;
    if (!scan) throw new HttpError(404, 'Varredura não encontrada.');
    res.json(scan);
  });

  return router;
}
