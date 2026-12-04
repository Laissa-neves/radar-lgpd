import { describe, expect, it, vi } from "vitest";
import { submitProtocol } from "@/lib/protocol";

describe("submitProtocol", () => {
  it("protocolo novo troca a chave da busca", () => {
    const set = vi.fn();
    const refetch = vi.fn();
    submitProtocol("LGPD-2026-ABC234", "", { set, refetch });
    expect(set).toHaveBeenCalledWith("LGPD-2026-ABC234");
    expect(refetch).not.toHaveBeenCalled();
  });

  it("o mesmo protocolo de novo refaz a busca", () => {
    const set = vi.fn();
    const refetch = vi.fn();
    submitProtocol("LGPD-2026-ABC234", "LGPD-2026-ABC234", { set, refetch });
    expect(refetch).toHaveBeenCalledOnce();
    expect(set).not.toHaveBeenCalled();
  });
});
