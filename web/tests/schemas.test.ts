import { describe, expect, it } from "vitest";
import { anonymizeSchema } from "@/schemas/anonymize";
import { csvScanSchema, tableScanSchema, textScanSchema } from "@/schemas/scan";
import { statusChangeSchema } from "@/schemas/request-status";

const strategies = { cpf: "mascarar", email: "hash", telefone: "remover", endereco: "manter" };
const csv = (name = "clientes.csv", content = "nome\nAna") => new File([content], name, { type: "text/csv" });

const firstError = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues[0].message;

describe("schemas de varredura", () => {
  it("texto não pode ser vazio nem só espaços", () => {
    expect(textScanSchema.safeParse({ text: "ana@exemplo.com" }).success).toBe(true);
    expect(firstError(textScanSchema.safeParse({ text: "   " }))).toBe("Cole ou digite um texto.");
  });

  it("arquivo precisa ser um CSV não vazio de até 2 MB", () => {
    expect(csvScanSchema.safeParse({ file: csv() }).success).toBe(true);
    expect(firstError(csvScanSchema.safeParse({ file: undefined }))).toBe("Escolha um arquivo CSV.");
    expect(firstError(csvScanSchema.safeParse({ file: csv("clientes.xlsx") }))).toBe(
      "O arquivo precisa ter a extensão .csv.",
    );
    expect(firstError(csvScanSchema.safeParse({ file: csv("vazio.csv", "") }))).toBe("O arquivo está vazio.");
    expect(firstError(csvScanSchema.safeParse({ file: csv("grande.csv", "a".repeat(2 * 1024 * 1024 + 1)) }))).toBe(
      "O arquivo passa do limite de 2 MB.",
    );
  });

  it("tabela exige ao menos uma coluna", () => {
    expect(tableScanSchema.safeParse({ table: "clientes", columns: ["cpf"] }).success).toBe(true);
    expect(firstError(tableScanSchema.safeParse({ table: "", columns: ["cpf"] }))).toBe("Escolha uma tabela.");
    expect(firstError(tableScanSchema.safeParse({ table: "clientes", columns: [] }))).toBe(
      "Marque pelo menos uma coluna.",
    );
  });
});

describe("anonymizeSchema", () => {
  it("com origem texto exige o texto", () => {
    expect(anonymizeSchema.safeParse({ source: "texto", text: "ana@exemplo.com", strategies }).success).toBe(true);
    const empty = anonymizeSchema.safeParse({ source: "texto", text: " ", strategies });
    expect(empty.error?.issues[0]).toMatchObject({ path: ["text"], message: "Cole ou digite um texto." });
  });

  it("com origem CSV exige o arquivo e ignora o texto", () => {
    expect(anonymizeSchema.safeParse({ source: "csv", text: "", file: csv(), strategies }).success).toBe(true);
    const missing = anonymizeSchema.safeParse({ source: "csv", text: "", strategies });
    expect(missing.error?.issues[0]).toMatchObject({ path: ["file"], message: "Escolha um arquivo CSV." });
  });

  it("recusa estratégia desconhecida", () => {
    const result = anonymizeSchema.safeParse({
      source: "texto",
      text: "ana@exemplo.com",
      strategies: { ...strategies, cpf: "criptografar" },
    });
    expect(result.error?.issues[0]).toMatchObject({ path: ["strategies", "cpf"] });
  });
});

describe("statusChangeSchema", () => {
  it("aceita status conhecido com nota opcional", () => {
    expect(statusChangeSchema.parse({ status: "concluido", note: " Dados enviados. " })).toEqual({
      status: "concluido",
      note: "Dados enviados.",
    });
    expect(statusChangeSchema.safeParse({ status: "arquivado", note: "" }).success).toBe(false);
    expect(statusChangeSchema.safeParse({ status: "recusado", note: "a".repeat(501) }).success).toBe(false);
  });
});
