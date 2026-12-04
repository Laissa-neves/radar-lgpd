import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { ScanPage } from "./scan-page";

export const metadata: Metadata = { title: "Varredura" };

export default function Page() {
  return (
    <>
      <PageHeader title="Varredura de dados pessoais">
        Procura CPF, e-mail, telefone e endereço em um texto, em um arquivo CSV ou em uma tabela do banco de exemplo, e
        classifica o risco do que encontrou.
      </PageHeader>
      <ScanPage />
    </>
  );
}
