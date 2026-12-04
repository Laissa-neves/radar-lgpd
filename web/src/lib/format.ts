import type { DataType, RequestStatus, RequestType, RiskLevel, ScanSource, Strategy } from "./types";

export const TYPE_LABELS: Record<DataType, string> = {
  cpf: "CPF",
  email: "E-mail",
  telefone: "Telefone",
  endereco: "Endereço",
};

export const KIND_LABELS: Record<string, string> = {
  com_mascara: "com máscara",
  sem_mascara: "sem máscara",
  celular: "celular",
  fixo: "fixo",
  cep: "CEP",
  logradouro: "logradouro",
};

export const RISK_LABELS: Record<RiskLevel, string> = { baixo: "Baixo", medio: "Médio", alto: "Alto" };

export const SOURCE_LABELS: Record<ScanSource, string> = { texto: "Texto", csv: "CSV", tabela: "Tabela" };

export const STRATEGY_LABELS: Record<Strategy, string> = {
  mascarar: "Mascarar",
  hash: "Hash com sal",
  remover: "Remover",
  manter: "Manter",
};

export const REQUEST_TYPE_LABELS: Record<RequestType, string> = {
  acesso: "Acesso aos dados",
  exclusao: "Exclusão dos dados",
};

export const STATUS_LABELS: Record<RequestStatus, string> = {
  aberto: "Aberto",
  em_analise: "Em análise",
  concluido: "Concluído",
  recusado: "Recusado",
};

export const ACTION_LABELS: Record<string, string> = {
  "varredura.texto": "Varredura de texto",
  "varredura.csv": "Varredura de CSV",
  "varredura.tabela": "Varredura de tabela",
  "anonimizacao.texto": "Anonimização de texto",
  "anonimizacao.csv": "Anonimização de CSV",
  "pedido.criado": "Pedido criado",
  "pedido.status": "Mudança de status",
};

const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const dateOnly = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" });

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
export const formatDate = (iso: string) => dateOnly.format(new Date(iso));
export const formatPercent = (value: number) => `${Math.round(value * 100)}%`;

const DAY = 24 * 60 * 60 * 1000;

// dias inteiros até o prazo; negativo quando já passou
export function daysUntil(iso: string, now: number): number {
  return Math.ceil((new Date(iso).getTime() - now) / DAY);
}

// transforma os detalhes da auditoria em uma frase curta para a tabela
export function describeDetails(details: Record<string, unknown>): string {
  return Object.entries(details)
    .map(([key, value]) => `${key.replace(/_/g, " ")}: ${describeValue(value)}`)
    .join(" · ");
}

function describeValue(value: unknown): string {
  if (value !== null && typeof value === "object") {
    return Object.entries(value)
      .map(([key, inner]) => `${key} ${String(inner)}`)
      .join(", ");
  }
  return String(value);
}
