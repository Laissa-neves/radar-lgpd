import { Db } from './index';

// dados fictícios. Os CPFs têm dígitos verificadores corretos, mas foram gerados ao acaso
const CLIENTS = [
  ['Marina Duarte', '892.770.227-10', 'marina.duarte@exemplo.com', '(11) 98765-4321', 'Rua das Acácias, 120, Centro, São Paulo - SP', '01310-100'],
  ['Rafael Monteiro', '95849650938', 'rafael.monteiro@exemplo.com', '21987650012', 'Av. Atlântica, 2040, apto 51, Rio de Janeiro - RJ', '22021-001'],
  ['Beatriz Lacerda', '563.677.974-75', 'bia.lacerda@exemplo.com', '(31) 3456-7890', 'Rua Sete de Setembro, 45, Belo Horizonte - MG', '30130-010'],
  ['Thiago Nogueira', '571.173.864-01', 'thiago.nogueira@exemplo.com', '41 99876-1020', 'Travessa do Mercado, 8, Curitiba - PR', '80020-300'],
  ['Camila Prates', '30067760899', 'camila.prates@exemplo.com', '+55 51 99123-4567', 'Avenida Ipiranga, 1500, Porto Alegre - RS', '90160-093'],
  ['Eduardo Sampaio', '804.359.255-12', 'eduardo.sampaio@exemplo.com', '(71) 3322-1100', 'Alameda das Mangueiras, 300, Salvador - BA', '40140-110'],
  ['Larissa Figueiredo', '713.977.458-78', 'larissa.f@exemplo.com', '85999001122', 'Rua Padre Anchieta, 77, Fortaleza - CE', '60115-282'],
  ['Gustavo Pimentel', '994.140.770-30', 'gustavo.pimentel@exemplo.com', '(62) 98111-2233', 'Av. Goiás, 910, Goiânia - GO', '74005-010'],
  ['Helena Vasconcelos', '660.822.294-79', 'helena.v@exemplo.com', '(81) 3030-4040', 'Rua da Aurora, 295, Recife - PE', '50050-000'],
  ['Otávio Brandão', '192.163.524-00', 'otavio.brandao@exemplo.com', '(48) 99655-7788', 'Rodovia Admar Gonzaga, 1200, Florianópolis - SC', '88034-000'],
  ['Priscila Arantes', '109.655.949-80', 'priscila.arantes@exemplo.com', '(92) 98444-5566', 'Rua dos Andradas, 18, Manaus - AM', '69005-020'],
  ['Vinícius Teles', null, 'vinicius.teles@exemplo.com', null, null, null],
];

const ORDERS: [number, string, number, string | null][] = [
  [1, 'Plano Mensal', 89.9, 'Cliente pediu nota fiscal no CPF 892.770.227-10.'],
  [2, 'Plano Anual', 899.0, null],
  [3, 'Roteador', 249.9, 'Entregar na Rua Sete de Setembro, 45. Ligar antes: (31) 3456-7890.'],
  [4, 'Plano Mensal', 89.9, 'Pagamento confirmado.'],
  [5, 'Instalação', 150.0, 'Avisar a irmã pelo e-mail ana.prates@exemplo.com se não houver ninguém.'],
  [6, 'Plano Anual', 899.0, 'Sem observações.'],
  [7, 'Roteador', 249.9, 'Trocar titularidade para o CPF 17694254203, novo endereço CEP 60115-282.'],
  [8, 'Plano Mensal', 89.9, null],
  [9, 'Suporte Técnico', 60.0, 'Protocolo 2026001234. Retornar em horário comercial.'],
  [10, 'Plano Mensal', 89.9, 'Contato alternativo: 48 3222-0099.'],
];

const PRODUCTS: [string, string, number][] = [
  ['Plano Mensal', 'Assinatura', 89.9],
  ['Plano Anual', 'Assinatura', 899.0],
  ['Roteador', 'Equipamento', 249.9],
  ['Instalação', 'Serviço', 150.0],
  ['Suporte Técnico', 'Serviço', 60.0],
  ['Cabo de Rede 10 m', 'Equipamento', 39.9],
];

export async function seedSampleData(db: Db): Promise<void> {
  const { rows } = await db.query<{ total: number }>('SELECT COUNT(*)::int AS total FROM exemplo.clientes');
  if (rows[0].total > 0) return;

  for (const client of CLIENTS) {
    await db.query(
      'INSERT INTO exemplo.clientes (nome, cpf, email, telefone, endereco, cep) VALUES ($1, $2, $3, $4, $5, $6)',
      client,
    );
  }
  for (const order of ORDERS) {
    await db.query('INSERT INTO exemplo.pedidos (cliente_id, produto, valor, observacao) VALUES ($1, $2, $3, $4)', order);
  }
  for (const product of PRODUCTS) {
    await db.query('INSERT INTO exemplo.produtos (nome, categoria, preco) VALUES ($1, $2, $3)', product);
  }
}
