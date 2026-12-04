import Link from "next/link";
import { RecentScans } from "@/components/recent-scans";

const AREAS = [
  {
    href: "/varredura",
    title: "Varredura",
    text: "Encontra CPF, e-mail, telefone e endereço em texto, CSV ou tabela do banco e classifica o risco.",
  },
  {
    href: "/anonimizacao",
    title: "Anonimização",
    text: "Devolve o texto ou o CSV com os dados mascarados, trocados por hash ou removidos.",
  },
  {
    href: "/pedidos",
    title: "Pedidos dos titulares",
    text: "Lista os pedidos de acesso e exclusão, com prazo de resposta e mudança de status.",
  },
  {
    href: "/auditoria",
    title: "Auditoria",
    text: "Mostra quem fez cada varredura, anonimização e mudança de status, e quando.",
  },
  {
    href: "/titular",
    title: "Portal do titular",
    text: "Formulário público para pedir acesso ou exclusão dos dados e acompanhar pelo protocolo.",
  },
];

export default function Home() {
  return (
    <>
      <div className="max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Radar LGPD</h1>
        <p className="mt-3 text-lg text-stone-600">
          Descubra onde há dados pessoais, meça o risco, anonimize o que não precisa ficar exposto e atenda os pedidos
          dos titulares.
        </p>
      </div>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {AREAS.map((area) => (
          <li key={area.href}>
            <Link
              href={area.href}
              className="block h-full rounded-lg border border-stone-200 bg-white p-5 transition-colors hover:border-accent"
            >
              <h2 className="font-semibold text-accent-strong">{area.title}</h2>
              <p className="mt-1.5 text-sm text-stone-600">{area.text}</p>
            </Link>
          </li>
        ))}
      </ul>

      <section className="mt-10">
        <h2 className="mb-3 text-lg font-semibold">Últimas varreduras</h2>
        <RecentScans />
      </section>
    </>
  );
}
