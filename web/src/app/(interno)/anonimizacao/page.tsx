import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { AnonymizePage } from "./anonymize-page";

export const metadata: Metadata = { title: "Anonimização" };

export default function Page() {
  return (
    <>
      <PageHeader title="Anonimização e mascaramento">
        Devolve o texto ou o CSV sem os dados pessoais. Para cada tipo de dado você escolhe se ele é mascarado, trocado
        por um hash, removido ou mantido.
      </PageHeader>
      <AnonymizePage />
    </>
  );
}
