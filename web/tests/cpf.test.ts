import { describe, expect, it } from "vitest";
import { formatCpf, isValidCpf } from "@/lib/cpf";

describe("isValidCpf", () => {
  it("aceita CPF válido com e sem máscara", () => {
    expect(isValidCpf("892.770.227-10")).toBe(true);
    expect(isValidCpf("89277022710")).toBe(true);
    expect(isValidCpf("192.163.524-00")).toBe(true);
  });

  it("recusa dígito verificador errado", () => {
    expect(isValidCpf("892.770.227-11")).toBe(false);
    expect(isValidCpf("123.456.789-00")).toBe(false);
  });

  it("recusa sequência de um dígito só", () => {
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("00000000000")).toBe(false);
  });

  it("recusa tamanho errado", () => {
    expect(isValidCpf("")).toBe(false);
    expect(isValidCpf("892.770.227-1")).toBe(false);
    expect(isValidCpf("892.770.227-100")).toBe(false);
  });

  it("recusa letras no meio dos números", () => {
    expect(isValidCpf("892 770 227 10")).toBe(true);
    expect(isValidCpf("abc892x770y227-10 zz")).toBe(false);
    expect(isValidCpf("8 9 2 7 7 0 2 2 7 1 0")).toBe(false);
  });
});

describe("formatCpf", () => {
  it("aplica a máscara aos poucos", () => {
    expect(formatCpf("892")).toBe("892");
    expect(formatCpf("8927")).toBe("892.7");
    expect(formatCpf("8927702")).toBe("892.770.2");
    expect(formatCpf("8927702271")).toBe("892.770.227-1");
    expect(formatCpf("89277022710")).toBe("892.770.227-10");
  });

  it("descarta letras e o que passar de 11 dígitos", () => {
    expect(formatCpf("892a770b227c10")).toBe("892.770.227-10");
    expect(formatCpf("892770227109999")).toBe("892.770.227-10");
    expect(formatCpf("")).toBe("");
  });
});
