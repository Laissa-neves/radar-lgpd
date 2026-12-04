import { z } from "zod";
import { STRATEGIES } from "@/lib/types";
import { csvFileSchema } from "./file";
import { MAX_TEXT_LENGTH } from "./scan";

const strategy = z.enum(STRATEGIES, "Escolha uma estratégia.");

export const strategiesSchema = z.object({
  cpf: strategy,
  email: strategy,
  telefone: strategy,
  endereco: strategy,
});

// um formulário só para texto e CSV: o campo exigido depende da origem escolhida
export const anonymizeSchema = z
  .object({
    source: z.enum(["texto", "csv"]),
    text: z.string().max(MAX_TEXT_LENGTH, "O texto passa do limite de 100 mil caracteres."),
    file: z.custom<File>().optional(),
    strategies: strategiesSchema,
  })
  .superRefine((value, context) => {
    if (value.source === "texto") {
      if (value.text.trim() === "") {
        context.addIssue({ code: "custom", path: ["text"], message: "Cole ou digite um texto." });
      }
      return;
    }
    const file = csvFileSchema.safeParse(value.file);
    if (!file.success) {
      context.addIssue({ code: "custom", path: ["file"], message: file.error.issues[0].message });
    }
  });
export type AnonymizeForm = z.infer<typeof anonymizeSchema>;
