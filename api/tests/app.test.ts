import { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Db } from '../src/db';
import { CPF_BARE, CPF_MASKED, DEMO_USER, createTestApp } from './helpers';

let app: Express;
let db: Db;

beforeAll(async () => {
  ({ app, db } = await createTestApp());
});

// o banco de exemplo é só leitura; entre um teste e outro basta limpar o que o sistema grava
beforeEach(async () => {
  await db.exec('TRUNCATE scans, subject_requests, audit_log RESTART IDENTITY');
});

const audit = async () => (await request(app).get('/audit')).body.entries;

const csv = (content: string, name = 'clientes.csv') => ({
  buffer: Buffer.from(content, 'utf8'),
  options: { filename: name, contentType: 'text/csv' },
});

const SAMPLE_CSV = [
  'nome,cpf,email,endereco',
  `Marina Duarte,${CPF_MASKED},marina.duarte@exemplo.com,"Rua das Acácias, 120"`,
  `Rafael Monteiro,${CPF_BARE},rafael.monteiro@exemplo.com,`,
].join('\n');

describe('serviço', () => {
  it('GET /health confere o banco', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('GET /me devolve o usuário de demonstração', async () => {
    const res = await request(app).get('/me');
    expect(res.body).toEqual({ user: DEMO_USER, demo: true });
  });

  it('rota desconhecida devolve 404 em JSON', async () => {
    const res = await request(app).get('/nao-existe');
    expect(res.status).toBe(404);
    expect(res.body.error).toBeDefined();
  });

  it('JSON quebrado devolve 400', async () => {
    const res = await request(app).post('/scans/text').set('Content-Type', 'application/json').send('{"text":');
    expect(res.status).toBe(400);
  });
});

describe('POST /scans/text', () => {
  it('devolve achados com posição, confiança e risco', async () => {
    const res = await request(app)
      .post('/scans/text')
      .send({ text: `Cliente Marina\nCPF ${CPF_MASKED}, mora na Rua das Acácias, 120.` });

    expect(res.status).toBe(201);
    expect(res.body.source).toBe('texto');
    expect(res.body.findings).toHaveLength(2);
    expect(res.body.findings[0]).toMatchObject({ type: 'cpf', excerpt: CPF_MASKED, line: 2, column: 5 });
    expect(res.body.findings[0].confidence).toBeGreaterThan(0.9);
    expect(res.body.risk).toMatchObject({ level: 'alto', total: 2, reasons: ['CPF e endereço no mesmo registro'] });
  });

  it('texto sem dado pessoal tem risco baixo', async () => {
    const res = await request(app).post('/scans/text').send({ text: 'Reunião confirmada para terça.' });
    expect(res.body.findings).toEqual([]);
    expect(res.body.risk.level).toBe('baixo');
  });

  it('valida a entrada', async () => {
    expect((await request(app).post('/scans/text').send({})).status).toBe(400);
    expect((await request(app).post('/scans/text').send({ text: '' })).status).toBe(400);
    const tooLong = await request(app)
      .post('/scans/text')
      .send({ text: 'a'.repeat(100_001) });
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.fields.text).toBeDefined();
  });

  it('registra na auditoria sem guardar o dado pessoal', async () => {
    await request(app)
      .post('/scans/text')
      .send({ text: `CPF ${CPF_MASKED}` });

    const [entry] = await audit();
    expect(entry).toMatchObject({ actor: DEMO_USER, action: 'varredura.texto', entity: 'scan' });
    expect(entry.details).toMatchObject({ achados: 1, risco: 'medio' });
    expect(JSON.stringify(entry)).not.toContain(CPF_MASKED);
  });
});

describe('POST /scans/csv', () => {
  it('lê o arquivo enviado e aponta linha e coluna', async () => {
    const file = csv(SAMPLE_CSV);
    const res = await request(app).post('/scans/csv').attach('file', file.buffer, file.options);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ source: 'csv', label: 'clientes.csv', records: 2 });
    expect(res.body.findings.map((f: { type: string; line: number; columnName: string }) => [f.type, f.line, f.columnName])).toEqual([
      ['cpf', 2, 'cpf'],
      ['email', 2, 'email'],
      ['endereco', 2, 'endereco'],
      ['cpf', 3, 'cpf'],
      ['email', 3, 'email'],
    ]);
    expect(res.body.risk.level).toBe('alto');
  });

  it('aceita ponto e vírgula como separador', async () => {
    const file = csv(`nome;telefone\nAna;(11) 98765-4321\n`);
    const res = await request(app).post('/scans/csv').attach('file', file.buffer, file.options);
    expect(res.body.findings).toHaveLength(1);
    expect(res.body.findings[0]).toMatchObject({ type: 'telefone', line: 2, column: 2 });
    expect(res.body.risk.level).toBe('baixo');
  });

  it('sem arquivo devolve 400', async () => {
    const res = await request(app).post('/scans/csv');
    expect(res.status).toBe(400);
  });

  it('CSV quebrado devolve 400', async () => {
    const file = csv('nome,obs\nAna,"aspas sem fechar\n');
    const res = await request(app).post('/scans/csv').attach('file', file.buffer, file.options);
    expect(res.status).toBe(400);
  });

  it('arquivo acima do limite devolve 413', async () => {
    const res = await request(app)
      .post('/scans/csv')
      .attach('file', Buffer.alloc(2 * 1024 * 1024 + 1, 'a'), 'grande.csv');
    expect(res.status).toBe(413);
  });
});

describe('varredura de tabelas do banco de exemplo', () => {
  it('GET /tables lista tabelas e colunas do schema de exemplo', async () => {
    const res = await request(app).get('/tables');
    const names = res.body.tables.map((table: { name: string }) => table.name);

    expect(names).toEqual(['clientes', 'pedidos', 'produtos']);
    const clients = res.body.tables[0];
    expect(clients.columns.map((column: { name: string }) => column.name)).toContain('cpf');
    // as tabelas do próprio sistema não aparecem
    expect(names).not.toContain('audit_log');
  });

  it('varre a tabela inteira', async () => {
    const res = await request(app).post('/scans/table').send({ table: 'clientes' });

    expect(res.status).toBe(201);
    expect(res.body.records).toBe(12);
    expect(res.body.risk.level).toBe('alto');
    expect(res.body.risk.counts.cpf).toBe(11);
    expect(res.body.findings[0]).toMatchObject({ type: 'cpf', line: 1, columnName: 'cpf' });
  });

  it('varre só as colunas escolhidas', async () => {
    const res = await request(app)
      .post('/scans/table')
      .send({ table: 'clientes', columns: ['email'] });

    expect(res.body.risk.counts).toEqual({ cpf: 0, email: 12, telefone: 0, endereco: 0 });
    expect(res.body.risk.level).toBe('medio');
  });

  it('acha dado pessoal escondido em campo de texto livre', async () => {
    const res = await request(app)
      .post('/scans/table')
      .send({ table: 'pedidos', columns: ['observacao'] });

    const types = res.body.findings.map((f: { type: string }) => f.type);
    // a linha segue a ordem do id: o último achado está no pedido 10
    expect(res.body.findings.at(-1)).toMatchObject({ type: 'telefone', line: 10 });
    expect(types).toContain('cpf');
    expect(types).toContain('email');
    expect(types).toContain('telefone');
    expect(types).toContain('endereco');
  });

  it('tabela sem dado pessoal tem risco baixo', async () => {
    const res = await request(app).post('/scans/table').send({ table: 'produtos' });
    expect(res.body.findings).toEqual([]);
    expect(res.body.risk.level).toBe('baixo');
  });

  it('recusa tabela fora do schema de exemplo e coluna inexistente', async () => {
    expect((await request(app).post('/scans/table').send({ table: 'audit_log' })).status).toBe(404);
    expect((await request(app).post('/scans/table').send({ table: 'subject_requests' })).status).toBe(404);
    const res = await request(app)
      .post('/scans/table')
      .send({ table: 'clientes', columns: ['senha'] });
    expect(res.status).toBe(400);
  });

  it('nome de tabela ou coluna com SQL não é executado', async () => {
    const table = await request(app).post('/scans/table').send({ table: 'clientes; DROP TABLE scans' });
    expect(table.status).toBe(404);

    const column = await request(app)
      .post('/scans/table')
      .send({ table: 'clientes', columns: ['cpf" FROM exemplo.clientes; DROP TABLE scans; --'] });
    expect(column.status).toBe(400);

    expect((await request(app).get('/scans')).status).toBe(200);
  });
});

describe('histórico de varreduras', () => {
  it('GET /scans lista da mais recente para a mais antiga, sem os achados', async () => {
    await request(app).post('/scans/text').send({ text: 'ana@exemplo.com' });
    await request(app).post('/scans/table').send({ table: 'produtos' });

    const res = await request(app).get('/scans');
    expect(res.body.scans.map((scan: { source: string }) => scan.source)).toEqual(['tabela', 'texto']);
    expect(res.body.scans[0].findings).toBeUndefined();
    expect(res.body.scans[1].risk.total).toBe(1);
  });

  it('GET /scans/:id devolve os achados com o trecho mascarado', async () => {
    const created = await request(app)
      .post('/scans/text')
      .send({ text: `CPF ${CPF_MASKED}` });
    const res = await request(app).get(`/scans/${created.body.id}`);

    expect(res.status).toBe(200);
    expect(res.body.findings[0]).toMatchObject({ type: 'cpf', excerpt: '***.770.227-**', line: 1 });
  });

  it('o banco não guarda o trecho original', async () => {
    await request(app)
      .post('/scans/text')
      .send({ text: `CPF ${CPF_MASKED}` });
    const { rows } = await db.query<{ findings: unknown }>('SELECT findings FROM scans');
    expect(JSON.stringify(rows)).not.toContain(CPF_MASKED);
  });

  it('id inexistente ou inválido devolve 404', async () => {
    expect((await request(app).get('/scans/999')).status).toBe(404);
    expect((await request(app).get('/scans/abc')).status).toBe(404);
  });
});

describe('POST /anonymize/text', () => {
  const text = `CPF ${CPF_MASKED}, e-mail marina.duarte@exemplo.com`;

  it('mascara por padrão', async () => {
    const res = await request(app).post('/anonymize/text').send({ text });
    expect(res.status).toBe(200);
    expect(res.body.result).toBe('CPF ***.770.227-**, e-mail m***@exemplo.com');
    expect(res.body.replaced).toEqual({ cpf: 1, email: 1, telefone: 0, endereco: 0 });
  });

  it('aplica a estratégia escolhida por tipo', async () => {
    const res = await request(app)
      .post('/anonymize/text')
      .send({ text, strategies: { cpf: 'hash', email: 'remover' } });

    expect(res.body.result).toMatch(/^CPF cpf_[0-9a-f]{16}, e-mail \[e-mail removido\]$/);
    expect(res.body.strategies).toEqual({ cpf: 'hash', email: 'remover', telefone: 'mascarar', endereco: 'mascarar' });
  });

  it('recusa estratégia ou tipo desconhecido', async () => {
    const strategy = await request(app)
      .post('/anonymize/text')
      .send({ text, strategies: { cpf: 'criptografar' } });
    expect(strategy.status).toBe(400);

    const type = await request(app)
      .post('/anonymize/text')
      .send({ text, strategies: { rg: 'mascarar' } });
    expect(type.status).toBe(400);
  });

  it('registra na auditoria só as contagens', async () => {
    await request(app).post('/anonymize/text').send({ text });
    const [entry] = await audit();

    expect(entry).toMatchObject({ actor: DEMO_USER, action: 'anonimizacao.texto' });
    expect(entry.details.substituidos).toEqual({ cpf: 1, email: 1, telefone: 0, endereco: 0 });
    expect(JSON.stringify(entry)).not.toContain('marina');
  });
});

describe('POST /anonymize/csv', () => {
  it('devolve o CSV com os dados mascarados', async () => {
    const file = csv(SAMPLE_CSV);
    const res = await request(app).post('/anonymize/csv').attach('file', file.buffer, file.options);

    expect(res.status).toBe(200);
    expect(res.body.filename).toBe('clientes-anonimizado.csv');
    expect(res.body.result).toBe(
      [
        'nome,cpf,email,endereco',
        'Marina Duarte,***.770.227-**,m***@exemplo.com,Rua ***',
        'Rafael Monteiro,***.496.509-**,r***@exemplo.com,',
        '',
      ].join('\n'),
    );
    expect(res.body.replaced).toEqual({ cpf: 2, email: 2, telefone: 0, endereco: 1 });
  });

  it('aceita as estratégias em JSON no formulário', async () => {
    const file = csv(SAMPLE_CSV);
    const res = await request(app)
      .post('/anonymize/csv')
      .field('strategies', JSON.stringify({ cpf: 'remover', email: 'manter', endereco: 'manter' }))
      .attach('file', file.buffer, file.options);

    expect(res.body.result).toContain('Marina Duarte,[CPF removido],marina.duarte@exemplo.com,"Rua das Acácias, 120"');
  });

  it('recusa estratégias que não são JSON', async () => {
    const file = csv(SAMPLE_CSV);
    const res = await request(app).post('/anonymize/csv').field('strategies', 'cpf=hash').attach('file', file.buffer, file.options);
    expect(res.status).toBe(400);
  });

  it('registra na auditoria', async () => {
    const file = csv(SAMPLE_CSV);
    await request(app).post('/anonymize/csv').attach('file', file.buffer, file.options);
    const [entry] = await audit();
    expect(entry).toMatchObject({ action: 'anonimizacao.csv', details: { arquivo: 'clientes.csv', registros: 2 } });
  });
});

describe('pedidos do titular', () => {
  const valid = {
    name: 'Marina Duarte',
    cpf: CPF_MASKED,
    email: 'Marina.Duarte@exemplo.com',
    type: 'acesso',
    description: 'Quero saber quais dados meus vocês guardam.',
  };

  const create = async (overrides = {}) => (await request(app).post('/requests').send({ ...valid, ...overrides })).body;
  const list = async () => (await request(app).get('/requests')).body.requests;

  it('POST /requests gera protocolo e prazo de 15 dias', async () => {
    const res = await request(app).post('/requests').send(valid);

    expect(res.status).toBe(201);
    expect(res.body.protocol).toMatch(/^LGPD-\d{4}-[2-9A-HJ-NP-Z]{6}$/);
    expect(res.body).toMatchObject({ type: 'acesso', status: 'aberto' });
    const days = (Date.parse(res.body.dueAt) - Date.parse(res.body.createdAt)) / 86_400_000;
    expect(days).toBe(15);
    // a resposta pública não repete os dados pessoais
    expect(res.body.cpf).toBeUndefined();
    expect(res.body.name).toBeUndefined();
  });

  it('valida os campos e diz qual está errado', async () => {
    const res = await request(app)
      .post('/requests')
      .send({ ...valid, cpf: '123.456.789-00', email: 'sem-arroba', type: 'portabilidade', description: 'curto' });

    expect(res.status).toBe(400);
    expect(Object.keys(res.body.fields).sort()).toEqual(['cpf', 'description', 'email', 'type']);
    expect(res.body.fields.cpf).toBe('CPF inválido.');
  });

  it('aceita CPF sem máscara e guarda só os dígitos', async () => {
    await create({ cpf: '89277022710' });
    const { rows } = await db.query<{ cpf: string; email: string }>('SELECT cpf, email FROM subject_requests');
    expect(rows[0]).toEqual({ cpf: '89277022710', email: 'marina.duarte@exemplo.com' });
  });

  it('GET /requests/protocol/:protocol mostra o andamento sem dados pessoais', async () => {
    const created = await create();
    const res = await request(app).get(`/requests/protocol/${created.protocol.toLowerCase()}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ protocol: created.protocol, status: 'aberto', type: 'acesso' });
    expect(Object.keys(res.body).sort()).toEqual(['createdAt', 'dueAt', 'protocol', 'status', 'type', 'updatedAt']);

    expect((await request(app).get('/requests/protocol/LGPD-2026-XXXXXX')).status).toBe(404);
  });

  it('GET /requests lista para a área interna com o CPF mascarado', async () => {
    await create();
    await create({ type: 'exclusao', name: 'Rafael Monteiro', cpf: CPF_BARE });

    const requests = await list();
    expect(requests).toHaveLength(2);
    expect(requests[0]).toMatchObject({ name: 'Marina Duarte', cpf: '***.770.227-**', type: 'acesso' });
    expect(requests[1]).toMatchObject({ cpf: '***.496.509-**', type: 'exclusao' });
  });

  it('GET /requests filtra por status', async () => {
    await create();
    const [first] = await list();
    await create();
    await request(app).patch(`/requests/${first.id}/status`).send({ status: 'em_analise' });

    const res = await request(app).get('/requests').query({ status: 'em_analise' });
    expect(res.body.requests).toHaveLength(1);
    expect((await request(app).get('/requests').query({ status: 'outro' })).status).toBe(400);
  });

  it('PATCH /requests/:id/status muda o status e registra quem mudou', async () => {
    await create();
    const [created] = await list();

    const res = await request(app)
      .patch(`/requests/${created.id}/status`)
      .send({ status: 'em_analise', note: 'Encaminhado ao encarregado.' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('em_analise');

    const [entry, creation] = await audit();
    expect(entry).toMatchObject({
      actor: DEMO_USER,
      action: 'pedido.status',
      entityId: String(created.id),
      details: { protocolo: created.protocol, de: 'aberto', para: 'em_analise', nota: 'Encaminhado ao encarregado.' },
    });
    expect(creation).toMatchObject({ actor: 'titular', action: 'pedido.criado' });
  });

  it('pedido concluído ou recusado não muda mais', async () => {
    await create();
    const [created] = await list();
    await request(app).patch(`/requests/${created.id}/status`).send({ status: 'concluido' });

    const res = await request(app).patch(`/requests/${created.id}/status`).send({ status: 'em_analise' });
    expect(res.status).toBe(409);
    expect((await list())[0].status).toBe('concluido');
  });

  it('não volta de em análise para aberto', async () => {
    await create();
    const [created] = await list();
    await request(app).patch(`/requests/${created.id}/status`).send({ status: 'em_analise' });
    const res = await request(app).patch(`/requests/${created.id}/status`).send({ status: 'aberto' });
    expect(res.status).toBe(409);
  });

  it('recusa status desconhecido e pedido inexistente', async () => {
    expect((await request(app).patch('/requests/1/status').send({ status: 'arquivado' })).status).toBe(400);
    expect((await request(app).patch('/requests/999/status').send({ status: 'concluido' })).status).toBe(404);
    expect((await request(app).patch('/requests/abc/status').send({ status: 'concluido' })).status).toBe(404);
  });
});

describe('GET /audit', () => {
  it('lista do mais recente para o mais antigo e filtra por ação', async () => {
    await request(app).post('/scans/text').send({ text: 'ana@exemplo.com' });
    await request(app).post('/anonymize/text').send({ text: 'ana@exemplo.com' });
    await request(app).post('/scans/table').send({ table: 'produtos' });

    const all = await audit();
    expect(all.map((entry: { action: string }) => entry.action)).toEqual([
      'varredura.tabela',
      'anonimizacao.texto',
      'varredura.texto',
    ]);
    expect(Date.parse(all[0].createdAt)).not.toBeNaN();

    const scans = await request(app).get('/audit').query({ action: 'varredura' });
    expect(scans.body.entries).toHaveLength(2);

    const limited = await request(app).get('/audit').query({ limit: 1 });
    expect(limited.body.entries).toHaveLength(1);
  });

  it('valida os filtros', async () => {
    expect((await request(app).get('/audit').query({ limit: 0 })).status).toBe(400);
    expect((await request(app).get('/audit').query({ action: "x' OR 1=1" })).status).toBe(400);
  });
});

describe('dado pessoal fora da auditoria e do histórico', () => {
  it('a nota da mudança de status é mascarada antes de gravar', async () => {
    const created = (await request(app).post('/requests').send({
      name: 'Marina Duarte',
      cpf: CPF_MASKED,
      email: 'marina.duarte@exemplo.com',
      type: 'acesso',
      description: 'Quero saber quais dados meus vocês guardam.',
    })).body;
    const [internal] = (await request(app).get('/requests')).body.requests;

    await request(app)
      .patch(`/requests/${internal.id}/status`)
      .send({ status: 'em_analise', note: `Titular ligou do (11) 98765-4321, CPF ${CPF_MASKED}` });

    const [entry] = await audit();
    expect(entry.details).toMatchObject({
      protocolo: created.protocol,
      nota: 'Titular ligou do (11) *****-4321, CPF ***.770.227-**',
    });
    expect(JSON.stringify(entry)).not.toContain(CPF_MASKED);
  });

  it('o nome do arquivo é mascarado no histórico e na auditoria, sem perder o acento', async () => {
    const file = csv(SAMPLE_CSV, `joão-${CPF_MASKED}.csv`);
    const scan = await request(app).post('/scans/csv').attach('file', file.buffer, file.options);
    expect(scan.body.label).toBe('joão-***.770.227-**.csv');
    expect((await request(app).get(`/scans/${scan.body.id}`)).body.label).toBe('joão-***.770.227-**.csv');

    await request(app).post('/anonymize/csv').attach('file', file.buffer, file.options);
    const entries = await audit();
    expect(entries[0].details.arquivo).toBe('joão-***.770.227-**.csv');
    expect(entries[1].details.origem).toBe('joão-***.770.227-**.csv');
    expect(JSON.stringify(entries)).not.toContain(CPF_MASKED);
  });
});

describe('erros do cliente', () => {
  it('corpo acima de 300 kb devolve 413', async () => {
    const res = await request(app).post('/scans/text').send({ text: 'a'.repeat(400_000) });
    expect(res.status).toBe(413);
    expect(res.body.error).not.toBe('Erro interno.');
  });

  it('id fora da faixa do banco devolve 404', async () => {
    expect((await request(app).get('/scans/99999999999')).status).toBe(404);
    expect((await request(app).get('/scans/0')).status).toBe(404);
    expect((await request(app).patch('/requests/99999999999/status').send({ status: 'concluido' })).status).toBe(404);
  });

  it('protocolo com URL mal codificada devolve 400', async () => {
    expect((await request(app).get('/requests/protocol/%E0%A4%A')).status).toBe(400);
  });

  it('caractere nulo e CPF com letras no pedido devolvem 400', async () => {
    const valid = {
      name: 'Marina Duarte',
      cpf: CPF_MASKED,
      email: 'marina.duarte@exemplo.com',
      type: 'acesso',
      description: 'Quero saber quais dados meus vocês guardam.',
    };
    const nul = await request(app).post('/requests').send({ ...valid, description: 'Quero meus dados \u0000 por favor' });
    expect(nul.status).toBe(400);
    expect(Object.keys(nul.body.fields)).toEqual(['description']);

    const garbage = await request(app).post('/requests').send({ ...valid, cpf: 'abc892x770y227-10 zz' });
    expect(garbage.status).toBe(400);
  });

  it('mensagens de validação saem em português', async () => {
    const res = await request(app).post('/scans/text').send({ text: 123 });
    expect(res.status).toBe(400);
    expect(res.body.fields.text).toMatch(/esperava/i);
    expect(res.body.fields.text).not.toMatch(/expected/i);
  });

  it('CSV fora de UTF-8 devolve 400 pedindo para salvar em UTF-8', async () => {
    const res = await request(app)
      .post('/anonymize/csv')
      .attach('file', Buffer.from('nome;endereco\nJoão;Rua das Acácias, 120\n', 'latin1'), 'clientes.csv');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/UTF-8/);
  });

  it('o CSV anonimizado não leva fórmula para a planilha', async () => {
    const file = csv('nome,obs\nAna,=1+1\n');
    const res = await request(app).post('/anonymize/csv').attach('file', file.buffer, file.options);
    expect(res.body.result).toBe("nome,obs\nAna,'=1+1\n");
  });
});
