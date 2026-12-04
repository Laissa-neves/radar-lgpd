import cors from 'cors';
import express from 'express';
import { errorHandler } from './http';
import { RISK_RULES } from './risk';
import { anonymizeRoutes } from './routes/anonymize';
import { auditRoutes } from './routes/audit';
import { Context } from './routes/context';
import { requestRoutes } from './routes/requests';
import { scanRoutes } from './routes/scans';

interface AppOptions extends Context {
  corsOrigin?: string;
}

export function createApp({ corsOrigin, ...context }: AppOptions) {
  const app = express();

  app.use(cors({ origin: corsOrigin ?? false }));
  app.use(express.json({ limit: '300kb' }));

  app.get('/health', async (_req, res) => {
    await context.db.query('SELECT 1');
    res.json({ status: 'ok' });
  });

  // usuário fixo de demonstração e a regra de risco em vigor, para a tela mostrar
  app.get('/me', (_req, res) => {
    res.json({ user: context.demoUser, demo: true });
  });
  app.get('/risk-rules', (_req, res) => {
    res.json(RISK_RULES);
  });

  app.use(scanRoutes(context));
  app.use(anonymizeRoutes(context));
  app.use(requestRoutes(context));
  app.use(auditRoutes(context));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Rota não encontrada.' });
  });
  app.use(errorHandler);

  return app;
}
