import { z } from "zod";
import { isValidCpf } from "@/lib/cpf";
import { REQUEST_TYPES } from "@/lib/types";

export const subjectRequestSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Informe o nome completo.")
    .min(3, "O nome precisa ter pelo menos 3 letras.")
    .max(120, "O nome passa de 120 caracteres."),
  // aceita com ou sem máscara; os dígitos verificadores precisam conferir
  cpf: z.string().trim().min(1, "Informe o CPF.").refine(isValidCpf, "CPF inválido. Confira os números."),
  email: z
    .string()
    .trim()
    .min(1, "Informe o e-mail.")
    .max(160, "O e-mail passa de 160 caracteres.")
    .refine((value) => z.email().safeParse(value).success, "E-mail inválido."),
  type: z.enum(REQUEST_TYPES, "Escolha o tipo do pedido."),
  description: z
    .string()
    .trim()
    .min(1, "Descreva o pedido.")
    .min(10, "Descreva o pedido com pelo menos 10 caracteres.")
    .max(2000, "A descrição passa de 2000 caracteres."),
});
export type SubjectRequestForm = z.infer<typeof subjectRequestSchema>;

export const protocolSchema = z.object({
  protocol: z
    .string()
    .trim()
    .toUpperCase()
    .min(1, "Informe o protocolo.")
    .regex(/^LGPD-\d{4}-[A-Z0-9]{6}$/, "Use o formato LGPD-2026-ABC123."),
});
export type ProtocolForm = z.infer<typeof protocolSchema>;
