import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { ProtocolLookup } from "./protocol-lookup";
import { RequestForm } from "./request-form";

export const metadata: Metadata = { title: "Portal do titular" };

export default function Page() {
  return (
    <>
      <PageHeader title="Portal do titular">
        Peça acesso aos seus dados pessoais ou a exclusão deles. Você recebe um protocolo na hora e a resposta em até
        15 dias.
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <RequestForm />
        <ProtocolLookup />
      </div>
    </>
  );
}
