import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { RequestsPage } from "./requests-page";

export const metadata: Metadata = { title: "Pedidos dos titulares" };

export default function Page() {
  return (
    <>
      <PageHeader title="Pedidos dos titulares">
        Pedidos de acesso e de exclusão recebidos pelo portal, em ordem de prazo. Cada mudança de status fica na trilha
        de auditoria.
      </PageHeader>
      <RequestsPage />
    </>
  );
}
