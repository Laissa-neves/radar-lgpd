import type { SubjectRequestForm } from "@/schemas/subject-request";
import type {
  AnonymizeResult,
  AuditEntry,
  DataType,
  InternalRequest,
  PublicRequest,
  RequestStatus,
  SampleTable,
  ScanResult,
  ScanSummary,
  Strategy,
} from "./types";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    // erros por campo devolvidos pela validação da API
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, init);
  } catch {
    throw new ApiError(0, "Não foi possível falar com a API. Confira se ela está rodando.");
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, body?.error ?? "Erro inesperado.", body?.fields);
  }
  return body as T;
}

const json = (method: string, data: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});

function upload(file: File, extra: Record<string, string> = {}): RequestInit {
  const form = new FormData();
  form.append("file", file);
  for (const [key, value] of Object.entries(extra)) form.append(key, value);
  return { method: "POST", body: form };
}

type Strategies = Record<DataType, Strategy>;

export const api = {
  me: () => request<{ user: string; demo: boolean }>("/me"),

  tables: () => request<{ tables: SampleTable[]; maxRows: number }>("/tables"),
  scans: () => request<{ scans: ScanSummary[] }>("/scans"),
  scanText: (text: string) => request<ScanResult>("/scans/text", json("POST", { text })),
  scanCsv: (file: File) => request<ScanResult>("/scans/csv", upload(file)),
  scanTable: (table: string, columns: string[]) =>
    request<ScanResult>("/scans/table", json("POST", { table, columns })),

  anonymizeText: (text: string, strategies: Strategies) =>
    request<AnonymizeResult>("/anonymize/text", json("POST", { text, strategies })),
  anonymizeCsv: (file: File, strategies: Strategies) =>
    request<AnonymizeResult>("/anonymize/csv", upload(file, { strategies: JSON.stringify(strategies) })),

  createRequest: (data: SubjectRequestForm) =>
    request<PublicRequest>("/requests", json("POST", data)),
  findRequest: (protocol: string) => request<PublicRequest>(`/requests/protocol/${encodeURIComponent(protocol)}`),
  requests: (status?: RequestStatus) =>
    request<{ requests: InternalRequest[] }>(`/requests${status ? `?status=${status}` : ""}`),
  changeStatus: (id: number, status: RequestStatus, note?: string) =>
    request<InternalRequest>(`/requests/${id}/status`, json("PATCH", { status, ...(note ? { note } : {}) })),

  audit: (action?: string) =>
    request<{ entries: AuditEntry[] }>(`/audit${action ? `?action=${encodeURIComponent(action)}` : ""}`),
};
