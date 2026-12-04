"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { Field, Notice, TableWrap, describedBy, inputClass, tdClass, thClass } from "@/components/ui";
import { api } from "@/lib/api";
import { ACTION_LABELS, describeDetails, formatDateTime } from "@/lib/format";
import { AUDIT_GROUPS, type AuditFilterForm, auditFilterSchema } from "@/schemas/audit";

const GROUP_LABELS: Record<(typeof AUDIT_GROUPS)[number], string> = {
  varredura: "Varreduras",
  anonimizacao: "Anonimizações",
  pedido: "Pedidos dos titulares",
};

export function AuditPage() {
  const { register, control } = useForm<AuditFilterForm>({
    resolver: zodResolver(auditFilterSchema),
    defaultValues: { action: "" },
  });
  const action = useWatch({ control, name: "action" });

  const audit = useQuery({
    queryKey: ["audit", action],
    queryFn: () => api.audit(action || undefined),
    select: (data) => data.entries,
  });

  return (
    <div className="space-y-5">
      <form noValidate onSubmit={(event) => event.preventDefault()} className="max-w-xs">
        <Field id="filtro-acao" label="Filtrar por ação">
          <select {...register("action")} {...describedBy("filtro-acao", {})} className={inputClass}>
            <option value="">Todas</option>
            {AUDIT_GROUPS.map((group) => (
              <option key={group} value={group}>
                {GROUP_LABELS[group]}
              </option>
            ))}
          </select>
        </Field>
      </form>

      {audit.isPending && <p className="text-sm text-stone-600">Carregando registros...</p>}
      {audit.isError && <Notice tone="error">{audit.error.message}</Notice>}
      {audit.data?.length === 0 && <Notice tone="info">Nenhum registro ainda. Faça uma varredura para ver o primeiro.</Notice>}

      {audit.data && audit.data.length > 0 && (
        <TableWrap>
          <table className="w-full min-w-2xl border-collapse">
            <caption className="border-b border-stone-200 px-4 py-3 text-left text-sm font-semibold">
              Últimos registros ({audit.data.length})
            </caption>
            <thead className="border-b border-stone-200 bg-stone-50">
              <tr>
                <th scope="col" className={thClass}>Quando</th>
                <th scope="col" className={thClass}>Quem</th>
                <th scope="col" className={thClass}>O quê</th>
                <th scope="col" className={thClass}>Detalhes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {audit.data.map((entry) => (
                <tr key={entry.id}>
                  <td className={`${tdClass} whitespace-nowrap tabular-nums`}>{formatDateTime(entry.createdAt)}</td>
                  <td className={`${tdClass} break-all`}>{entry.actor}</td>
                  <td className={tdClass}>
                    <span className="font-medium">{ACTION_LABELS[entry.action] ?? entry.action}</span>
                    {entry.entityId && (
                      <span className="block text-xs text-stone-600">
                        {entry.entity === "scan" ? "varredura" : entry.entity} nº {entry.entityId}
                      </span>
                    )}
                  </td>
                  <td className={`${tdClass} text-stone-700`}>{describeDetails(entry.details)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </div>
  );
}
