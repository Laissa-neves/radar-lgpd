import { z } from "zod";
import { csvFileSchema } from "./file";

export const MAX_TEXT_LENGTH = 100_000;

export const textScanSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Cole ou digite um texto.")
    .max(MAX_TEXT_LENGTH, "O texto passa do limite de 100 mil caracteres."),
});
export type TextScanForm = z.infer<typeof textScanSchema>;

export const csvScanSchema = z.object({
  file: csvFileSchema,
});
export type CsvScanForm = z.infer<typeof csvScanSchema>;

export const tableScanSchema = z.object({
  table: z.string().min(1, "Escolha uma tabela."),
  columns: z.array(z.string()).min(1, "Marque pelo menos uma coluna."),
});
export type TableScanForm = z.infer<typeof tableScanSchema>;
