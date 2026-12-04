# radar-lgpd

Ferramenta para achar dados pessoais onde eles não deveriam estar. Varre texto, CSV e tabelas de um banco atrás de CPF, e-mail, telefone e endereço, classifica o risco do que encontrou, devolve o conteúdo anonimizado e recebe os pedidos de acesso e exclusão dos titulares, com trilha de auditoria de tudo.

É um projeto de estudo sobre a LGPD. Todos os dados são fictícios.

## O que faz

- **Varredura** de texto livre, de arquivo CSV e de tabelas do banco de exemplo. Cada achado vem com tipo, trecho, linha, coluna e confiança.
- **CPF com validação.** Só conta como CPF o número que passa nos dois dígitos verificadores. Sequências como 111.111.111-11 ficam de fora.
- **Classificação de risco** em baixo, médio e alto, com o motivo do nível.
- **Anonimização** de texto e CSV, com estratégia por tipo de dado: mascarar, hash, remover ou manter.
- **Portal do titular.** Formulário público para pedir acesso ou exclusão dos dados. Gera protocolo e prazo de 15 dias, e o titular acompanha o andamento pelo protocolo.
- **Área interna** com a fila de pedidos em ordem de prazo e a mudança de status.
- **Trilha de auditoria.** Toda varredura, anonimização e mudança de pedido registra quem fez, quando e o quê. A trilha guarda contagens e rótulos, nunca o dado pessoal. A nota da mudança de status e o nome do arquivo enviado passam pela máscara antes de gravar.

## Stack

**API:** Node.js 22, TypeScript, Express 5, PostgreSQL (pg), Zod, Vitest e Supertest. Sem `DATABASE_URL`, usa PGlite, um PostgreSQL que roda em memória dentro do processo.

**Front:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, TanStack Query, React Hook Form e Zod.

Todos os formulários usam React Hook Form com schema Zod (`@hookform/resolvers`). Os schemas ficam em `web/src/schemas`, e os tipos saem deles com `z.infer`. Toda busca e envio de dados passa pelo TanStack Query.

## Como rodar

Precisa de Node.js 22. Não precisa instalar banco: sem `DATABASE_URL`, a API sobe com o banco em memória e os dados de exemplo.

API, na porta 3001:

```bash
cd api
npm install
cp .env.example .env
npm run dev
```

Front, na porta 3000, em outro terminal:

```bash
cd web
npm install
cp .env.example .env.local
npm run dev
```

Abra `http://localhost:3000`. A varredura tem um botão que preenche um texto de exemplo, e o arquivo `web/public/exemplo-clientes.csv` serve para testar o CSV.

### Com PostgreSQL

Preencha `DATABASE_URL` no `api/.env`. As tabelas e os dados de exemplo são criados quando a API sobe.

### Com Docker

```bash
cp .env.example .env
docker compose up --build
```

Sobe o front, a API e o PostgreSQL. Troque a senha e o sal no `.env` antes.

## API

| Método | Rota | O que faz |
|---|---|---|
| `POST` | `/scans/text` | Varre um texto (`{ "text": "..." }`, até 100 mil caracteres) |
| `POST` | `/scans/csv` | Varre um CSV enviado no campo `file` (até 2 MB, em UTF-8, vírgula ou ponto e vírgula) |
| `GET` | `/tables` | Tabelas e colunas do banco de exemplo |
| `POST` | `/scans/table` | Varre uma tabela (`{ "table": "clientes", "columns": ["cpf"] }`) |
| `GET` | `/scans` | Últimas 50 varreduras, sem os achados |
| `GET` | `/scans/:id` | Uma varredura com os achados mascarados |
| `GET` | `/risk-rules` | Números da regra de risco em vigor |
| `POST` | `/anonymize/text` | Devolve o texto anonimizado (`{ "text": "...", "strategies": { "cpf": "hash" } }`) |
| `POST` | `/anonymize/csv` | Devolve o CSV anonimizado (`file` e, opcional, `strategies` em JSON) |
| `POST` | `/requests` | Abre o pedido do titular e devolve o protocolo |
| `GET` | `/requests/protocol/:protocolo` | Andamento do pedido, sem dados pessoais |
| `GET` | `/requests` | Fila de pedidos da área interna (`?status=aberto`) |
| `PATCH` | `/requests/:id/status` | Muda o status (`{ "status": "em_analise", "note": "..." }`) |
| `GET` | `/audit` | Trilha de auditoria (`?action=pedido&limit=100`) |
| `GET` | `/health` | Situação do serviço e do banco |

Erros de validação voltam com `400`, a mensagem em `error` e, quando o problema é de um campo, o mapa `fields`. As mensagens saem em português. Corpo JSON acima de 300 kb volta com `413`.

Exemplo de varredura:

```bash
curl -X POST http://localhost:3001/scans/text \
  -H 'Content-Type: application/json' \
  -d '{"text":"Cliente Marina, CPF 892.770.227-10, mora na Rua das Acácias, 120."}'
```

```json
{
  "id": 1,
  "source": "texto",
  "risk": {
    "level": "alto",
    "reasons": ["CPF e endereço no mesmo registro"],
    "counts": { "cpf": 1, "email": 0, "telefone": 0, "endereco": 1 },
    "total": 2
  },
  "findings": [
    { "type": "cpf", "kind": "com_mascara", "excerpt": "892.770.227-10", "line": 1, "column": 21, "confidence": 0.99 },
    { "type": "endereco", "kind": "logradouro", "excerpt": "Rua das Acácias, 120", "line": 1, "column": 45, "confidence": 0.85 }
  ]
}
```

A coleção do Postman está em `postman/radar-lgpd.postman_collection.json`, com as requisições na ordem de uso.

## Como funciona

### Detectores

Cada tipo tem um detector em `api/src/detectors`, que devolve o trecho, a posição e uma confiança de 0 a 1.

| Tipo | O que reconhece | O que muda a confiança |
|---|---|---|
| CPF | Com ou sem máscara, ou separado por espaços, sempre com os dígitos verificadores conferidos | Sem máscara vale menos. A palavra "CPF" por perto ou a coluna `cpf` aumentam |
| E-mail | Endereço com domínio, inclusive com acento na parte local | Fixa em 0,95 |
| Telefone | Fixo e celular com DDD válido, com ou sem +55 | Número sem formatação vale menos e fica de fora perto de "valor", "R$" ou "reais" |
| Endereço | Logradouro (Rua, Av., Travessa...) e CEP. Tudo em minúsculas só com número logo depois | Logradouro sem número vale menos. CEP sem hífen só entra com a palavra "CEP" antes |

Números que são pedaço de outro maior, como CNPJ, código de barras e protocolo, não entram. Quando dois detectores disputam o mesmo trecho, fica o de maior confiança. Se o perdedor é um logradouro, ele perde só o pedaço que encosta no outro achado, e os dois aparecem.

No CSV e nas tabelas, o nome da coluna serve de pista: 11 dígitos em uma coluna `cpf` valem mais do que soltos em um campo de observação. Campos de texto livre também são lidos, e é neles que costuma aparecer o dado esquecido.

### Risco

Só entram na conta os achados com confiança a partir de 0,6.

| Nível | Quando |
|---|---|
| Alto | CPF e endereço no mesmo registro, 10 CPFs ou mais, ou 50 dados pessoais ou mais |
| Médio | Algum CPF, 10 dados pessoais ou mais, ou 3 tipos diferentes |
| Baixo | O resto |

No CSV e na tabela, registro é a linha. No texto livre, é o texto inteiro. Os números ficam em um lugar só, `api/src/risk.ts`.

### Anonimização

| Estratégia | Resultado para `892.770.227-10` |
|---|---|
| `mascarar` (padrão) | `***.770.227-**` |
| `hash` | `cpf_` seguido de 16 caracteres hexadecimais: código fixo para o mesmo dado, calculado com HMAC-SHA256 e o sal `HASH_SALT`. O valor muda com o sal |
| `remover` | `[CPF removido]` |
| `manter` | Fica como está |

O hash normaliza o dado antes: o mesmo CPF com e sem máscara vira o mesmo código, o que permite cruzar bases sem expor o número.

### Pedidos do titular

O pedido nasce `aberto` e pode ir para `em_analise`, `concluido` ou `recusado`. Os dois últimos são finais. Quem consulta pelo protocolo vê só tipo, status e datas. Na área interna, o CPF aparece mascarado.

## Como está organizado

```
api/
  src/
    detectors/   um arquivo por tipo de dado
    scan/        leitura de texto, CSV e tabela, e o histórico
    routes/      rotas por assunto
    db/          conexão (pg ou PGlite), schema e dados de exemplo
    risk.ts      regra de risco
    masking.ts   estratégias de anonimização
    requests.ts  pedidos do titular
    audit.ts     trilha de auditoria
  tests/
web/
  src/
    app/         páginas: área interna e portal do titular
    components/  formulários de varredura e peças de interface
    schemas/     schemas Zod dos formulários
    lib/         cliente da API, CPF e formatação
  tests/
```

## Decisões e limites

- **Dados fictícios.** Nomes, endereços e e-mails são inventados, com domínio `exemplo.com`. Os CPFs foram gerados ao acaso com dígitos verificadores corretos. Não foi conferido se algum pertence a uma pessoa.
- **Sem login.** A área interna usa um usuário fixo de demonstração (`DEMO_USER`), que assina os registros da auditoria. Em uso real, as rotas internas precisam de autenticação e perfis.
- **A varredura de tabelas olha só o banco de exemplo.** A API lê o schema `exemplo` do próprio banco, até 1000 linhas por tabela. Apontar para um banco de terceiros pede credenciais por conexão e leitura paginada, que ficaram de fora.
- **Nome de tabela e de coluna nunca vem direto da requisição para o SQL.** Só passam nomes que existem no catálogo do schema de exemplo.
- **O histórico guarda o achado mascarado.** O trecho original aparece só na resposta da varredura. No banco e na auditoria, não.
- **O arquivo enviado não é gravado.** Fica em memória durante a requisição. O CSV precisa estar em UTF-8; em outra codificação a API recusa com `400` e pede para salvar em UTF-8.
- **CSV anonimizado sem fórmula.** Célula que começa com `=`, `+`, `-`, `@`, tabulação ou retorno de carro ganha um apóstrofo na frente, para a planilha não executar como fórmula.
- **Detecção por regra.** Não acha nome de pessoa, RG, data de nascimento nem dado sensível, como saúde e religião. Endereço escrito fora do padrão "tipo, nome, número" passa. Confiança alta não é certeza: o resultado pede revisão humana.
- **A regra de risco é uma régua simples.** Serve para ordenar o que olhar primeiro. Não substitui o relatório de impacto previsto na lei.
- **O pedido de exclusão não apaga nada sozinho.** O sistema registra, dá prazo e acompanha. Localizar e apagar os dados nos sistemas da empresa é um passo manual de quem atende.
- **Não confirma a identidade do titular.** O CPF é validado só nos dígitos. Em uso real, o pedido precisa de confirmação por e-mail ou outro fator.
- **Auditoria sem proteção contra alteração.** É uma tabela comum. Quem tem acesso ao banco consegue editar.
- **Testado com PGlite.** Os testes e o modo sem `DATABASE_URL` usam o PostgreSQL em memória. A conexão com um servidor PostgreSQL e o `docker compose` não foram executados neste projeto, só a validação do arquivo do compose no CI.

## Testes

```bash
cd api && npm test
cd web && npm test
```

Na API são 164 testes: cada detector com casos que devem e que não devem casar (CPF com dígito errado, CNPJ, telefone com DDD inexistente, CEP dentro de número maior), a regra de risco, as estratégias de anonimização, a leitura de CSV e tabela (separador entre aspas, linha real com campo de várias linhas, fórmula neutralizada), e as rotas com o banco em memória, incluindo tentativa de SQL no nome da tabela, erros `4xx` com o status certo e a conferência de que a auditoria e o histórico não guardam dado pessoal.

No front são 32 testes dos schemas dos formulários, da validação de CPF, da nova consulta do mesmo protocolo e do tipo do pedido enviado à API.
