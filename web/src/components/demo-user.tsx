"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

// não há login: a API informa o usuário fixo que assina as ações da área interna
export function DemoUser() {
  const me = useQuery({ queryKey: ["me"], queryFn: api.me, staleTime: Infinity });

  return (
    <p className="mb-6 rounded-md border border-stone-200 bg-white px-4 py-2 text-sm text-stone-700">
      <span className="font-semibold">Área interna.</span> Usuário de demonstração
      {me.data && (
        <>
          : <span className="font-mono">{me.data.user}</span>
        </>
      )}
      , sem login. As ações desta área ficam registradas na auditoria com este usuário.
    </p>
  );
}
