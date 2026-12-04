import { Router } from 'express';
import { z } from 'zod';
import { recordAudit } from '../audit';
import { HttpError, parseId } from '../http';
import { maskPersonalData } from '../masking';
import {
  REQUEST_STATUSES,
  changeStatus,
  createRequest,
  createRequestSchema,
  findByProtocol,
  listRequests,
  updateStatusSchema,
} from '../requests';
import { Context } from './context';

const listSchema = z.object({ status: z.enum(REQUEST_STATUSES, 'Status inválido.').optional() });

export function requestRoutes({ db, demoUser }: Context) {
  const router = Router();

  // público: é o formulário do titular
  router.post('/requests', async (req, res) => {
    const input = createRequestSchema.parse(req.body);
    const { id, ...created } = await createRequest(db, input);

    await recordAudit(db, {
      actor: 'titular',
      action: 'pedido.criado',
      entity: 'pedido',
      entityId: id,
      details: { protocolo: created.protocol, tipo: created.type },
    });
    res.status(201).json(created);
  });

  // público: o titular acompanha pelo protocolo
  router.get('/requests/protocol/:protocol', async (req, res) => {
    const request = await findByProtocol(db, req.params.protocol.trim().toUpperCase());
    if (!request) throw new HttpError(404, 'Protocolo não encontrado.');
    res.json(request);
  });

  router.get('/requests', async (req, res) => {
    const { status } = listSchema.parse(req.query);
    res.json({ requests: await listRequests(db, status) });
  });

  router.patch('/requests/:id/status', async (req, res) => {
    const id = parseId(req.params.id);
    const { status, note } = updateStatusSchema.parse(req.body);

    if (!id) throw new HttpError(404, 'Pedido não encontrado.');

    const change = await changeStatus(db, id, status);
    if (!change.ok) {
      if (change.reason === 'not_found') throw new HttpError(404, 'Pedido não encontrado.');
      throw new HttpError(409, `Um pedido com status "${change.from}" não pode ir para "${status}".`);
    }

    await recordAudit(db, {
      actor: demoUser,
      action: 'pedido.status',
      entity: 'pedido',
      entityId: id,
      details: { protocolo: change.request.protocol, de: change.from, para: status, ...(note ? { nota: maskPersonalData(note) } : {}) },
    });
    res.json(change.request);
  });

  return router;
}
