import { z } from "zod";

export const AUDIT_GROUPS = ["varredura", "anonimizacao", "pedido"] as const;

// filtro da trilha: vazio mostra tudo
export const auditFilterSchema = z.object({
  action: z.enum(["", ...AUDIT_GROUPS]),
});
export type AuditFilterForm = z.infer<typeof auditFilterSchema>;
