export const DATA_TYPES = ["cpf", "email", "telefone", "endereco"] as const;
export type DataType = (typeof DATA_TYPES)[number];

export const STRATEGIES = ["mascarar", "hash", "remover", "manter"] as const;
export type Strategy = (typeof STRATEGIES)[number];

export const REQUEST_TYPES = ["acesso", "exclusao"] as const;
export type RequestType = (typeof REQUEST_TYPES)[number];

export const REQUEST_STATUSES = ["aberto", "em_analise", "concluido", "recusado"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

// espelha a regra da API: concluído e recusado são finais
export const NEXT_STATUSES: Record<RequestStatus, RequestStatus[]> = {
  aberto: ["em_analise", "concluido", "recusado"],
  em_analise: ["concluido", "recusado"],
  concluido: [],
  recusado: [],
};

export type RiskLevel = "baixo" | "medio" | "alto";
export type ScanSource = "texto" | "csv" | "tabela";

export interface Finding {
  type: DataType;
  kind: string;
  excerpt: string;
  start: number;
  end: number;
  confidence: number;
  line: number;
  column: number;
  columnName?: string;
}

export interface Risk {
  level: RiskLevel;
  reasons: string[];
  counts: Record<DataType, number>;
  total: number;
}

export interface ScanSummary {
  id: number;
  source: ScanSource;
  label: string;
  risk: Risk;
  createdBy: string;
  createdAt: string;
}

export interface ScanResult extends ScanSummary {
  records: number;
  findings: Finding[];
}

export interface SampleTable {
  name: string;
  columns: { name: string; type: string }[];
}

export interface AnonymizeResult {
  result: string;
  replaced: Record<DataType, number>;
  strategies: Record<DataType, Strategy>;
  filename?: string;
}

export interface PublicRequest {
  protocol: string;
  type: RequestType;
  status: RequestStatus;
  createdAt: string;
  dueAt: string;
  updatedAt: string;
}

export interface InternalRequest extends PublicRequest {
  id: number;
  name: string;
  cpf: string;
  email: string;
  description: string;
}

export interface AuditEntry {
  id: number;
  actor: string;
  action: string;
  entity: string;
  entityId: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}
