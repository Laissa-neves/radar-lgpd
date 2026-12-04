import { describe, expect, it } from "vitest";
import { protocolSchema, subjectRequestSchema } from "@/schemas/subject-request";

const valid = {
  name: "Marina Duarte",
  cpf: "892.770.227-10",
  email: "marina.duarte@exemplo.com",
  type: "acesso",
  description: "Quero saber quais dados meus vocês guardam.",
};

// primeira mensagem de erro de cada campo, que é a que o formulário mostra
function errorsOf(input: unknown): Record<string, string> {
  const result = subjectRequestSchema.safeParse(input);
  if (result.success) return {};
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0]);
    errors[field] ??= issue.message;
  }
  return errors;
}

describe("subjectRequestSchema", () => {
  it("aceita um pedido válido", () => {
    const result = subjectRequestSchema.safeParse(valid);
    expect(result.success).toBe(true);
    expect(result.data).toEqual(valid);
  });

  it("aceita os dois tipos de pedido", () => {
    expect(errorsOf({ ...valid, type: "acesso" })).toEqual({});
    expect(errorsOf({ ...valid, type: "exclusao" })).toEqual({});
  });

  it("tira os espaços das pontas", () => {
    const result = subjectRequestSchema.parse({ ...valid, name: "  Marina Duarte ", email: " marina.duarte@exemplo.com " });
    expect(result.name).toBe("Marina Duarte");
    expect(result.email).toBe("marina.duarte@exemplo.com");
  });

  describe("CPF", () => {
    it("aceita com e sem máscara", () => {
      expect(errorsOf({ ...valid, cpf: "892.770.227-10" })).toEqual({});
      expect(errorsOf({ ...valid, cpf: "89277022710" })).toEqual({});
    });

    it("recusa dígitos verificadores errados", () => {
      expect(errorsOf({ ...valid, cpf: "892.770.227-11" })).toEqual({ cpf: "CPF inválido. Confira os números." });
      expect(errorsOf({ ...valid, cpf: "123.456.789-00" }).cpf).toBeDefined();
    });

    it("recusa sequência de um dígito só", () => {
      expect(errorsOf({ ...valid, cpf: "111.111.111-11" }).cpf).toBeDefined();
    });

    it("recusa CPF incompleto ou com letras", () => {
      expect(errorsOf({ ...valid, cpf: "892.770.227" }).cpf).toBeDefined();
      expect(errorsOf({ ...valid, cpf: "abc.def.ghi-jk" }).cpf).toBeDefined();
    });

    it("pede o CPF quando vem vazio", () => {
      expect(errorsOf({ ...valid, cpf: "" }).cpf).toBe("Informe o CPF.");
      expect(errorsOf({ ...valid, cpf: "   " }).cpf).toBe("Informe o CPF.");
    });
  });

  describe("demais campos", () => {
    it("exige nome com pelo menos 3 letras", () => {
      expect(errorsOf({ ...valid, name: "" }).name).toBe("Informe o nome completo.");
      expect(errorsOf({ ...valid, name: "Jo" }).name).toBe("O nome precisa ter pelo menos 3 letras.");
      expect(errorsOf({ ...valid, name: "a".repeat(121) }).name).toBeDefined();
    });

    it("valida o e-mail", () => {
      expect(errorsOf({ ...valid, email: "" }).email).toBe("Informe o e-mail.");
      expect(errorsOf({ ...valid, email: "marina@" }).email).toBe("E-mail inválido.");
      expect(errorsOf({ ...valid, email: "marina.exemplo.com" }).email).toBe("E-mail inválido.");
    });

    it("recusa tipo de pedido desconhecido", () => {
      expect(errorsOf({ ...valid, type: "portabilidade" }).type).toBe("Escolha o tipo do pedido.");
      expect(errorsOf({ ...valid, type: undefined }).type).toBe("Escolha o tipo do pedido.");
    });

    it("exige descrição entre 10 e 2000 caracteres", () => {
      expect(errorsOf({ ...valid, description: "" }).description).toBe("Descreva o pedido.");
      expect(errorsOf({ ...valid, description: "curto" }).description).toBeDefined();
      expect(errorsOf({ ...valid, description: "a".repeat(2001) }).description).toBeDefined();
      expect(errorsOf({ ...valid, description: "a".repeat(2000) })).toEqual({});
    });

    it("aponta todos os campos errados de uma vez", () => {
      const errors = errorsOf({ name: "", cpf: "", email: "", type: "", description: "" });
      expect(Object.keys(errors).sort()).toEqual(["cpf", "description", "email", "name", "type"]);
    });
  });
});

describe("protocolSchema", () => {
  it("aceita o formato do protocolo e passa para maiúsculas", () => {
    expect(protocolSchema.parse({ protocol: " lgpd-2026-abc234 " })).toEqual({ protocol: "LGPD-2026-ABC234" });
  });

  it("recusa formato diferente", () => {
    expect(protocolSchema.safeParse({ protocol: "" }).success).toBe(false);
    expect(protocolSchema.safeParse({ protocol: "2026-ABC234" }).success).toBe(false);
    expect(protocolSchema.safeParse({ protocol: "LGPD-2026-ABC" }).success).toBe(false);
  });
});
