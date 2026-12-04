import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { AuditPage } from "./audit-page";

export const metadata: Metadata = { title: "Auditoria" };

export default function Page() {
  return (
    <>
      <PageHeader title="Trilha de auditoria">
        Quem fez, quando e o quê. Toda varredura, anonimização e mudança de status de pedido gera um registro. Os
        registros guardam contagens e rótulos, nunca o dado pessoal.
      </PageHeader>
      <AuditPage />
    </>
  );
}
