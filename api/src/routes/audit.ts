import { Router } from 'express';
import { z } from 'zod';
import { listAudit } from '../audit';
import { Context } from './context';

const querySchema = z.object({
  // prefixo da ação: "varredura", "anonimizacao", "pedido" ou a ação completa
  action: z
    .string()
    .regex(/^[a-z_.]+$/, 'Filtro inválido.')
    .max(40)
    .optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});

export function auditRoutes({ db }: Context) {
  const router = Router();

  router.get('/audit', async (req, res) => {
    const filter = querySchema.parse(req.query);
    res.json({ entries: await listAudit(db, filter) });
  });

  return router;
}
