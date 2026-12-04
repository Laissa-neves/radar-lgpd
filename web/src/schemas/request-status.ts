import { z } from "zod";
import { REQUEST_STATUSES } from "@/lib/types";

export const statusChangeSchema = z.object({
  status: z.enum(REQUEST_STATUSES, "Escolha o novo status."),
  note: z.string().trim().max(500, "A nota passa de 500 caracteres."),
});
export type StatusChangeForm = z.infer<typeof statusChangeSchema>;

// filtro da lista: vazio mostra todos
export const requestFilterSchema = z.object({
  status: z.enum(["", ...REQUEST_STATUSES]),
});
export type RequestFilterForm = z.infer<typeof requestFilterSchema>;
