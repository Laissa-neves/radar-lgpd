"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Notice, RiskBadge, TableWrap, tdClass, thClass } from "@/components/ui";
import { api } from "@/lib/api";
import { SOURCE_LABELS, formatDateTime } from "@/lib/format";

export function RecentScans() {
  const scans = useQuery({ queryKey: ["scans"], queryFn: api.scans, select: (data) => data.scans.slice(0, 10) });

  if (scans.isPending) return <p className="text-sm text-stone-600">Carregando varreduras...</p>;
  if (scans.isError) return <Notice tone="error">{scans.error.message}</Notice>;
  if (scans.data.length === 0) {
    return (
      <Notice tone="info">
        Nenhuma varredura ainda.{" "}
        <Link href="/varredura" className="font-semibold text-accent underline">
          Fazer a primeira
        </Link>
        .
      </Notice>
    );
  }

  return (
    <TableWrap>
      <table className="w-full min-w-xl border-collapse">
        <caption className="sr-only">Últimas varreduras</caption>
        <thead className="border-b border-stone-200 bg-stone-50">
          <tr>
            <th scope="col" className={thClass}>Nº</th>
            <th scope="col" className={thClass}>Origem</th>
            <th scope="col" className={thClass}>Achados</th>
            <th scope="col" className={thClass}>Risco</th>
            <th scope="col" className={thClass}>Quando</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {scans.data.map((scan) => (
            <tr key={scan.id}>
              <td className={`${tdClass} tabular-nums`}>{scan.id}</td>
              <td className={tdClass}>
                <span className="font-medium">{SOURCE_LABELS[scan.source]}</span>
                <span className="block break-all text-xs text-stone-600">{scan.label}</span>
              </td>
              <td className={`${tdClass} tabular-nums`}>{scan.risk.total}</td>
              <td className={tdClass}>
                <RiskBadge level={scan.risk.level} />
              </td>
              <td className={`${tdClass} whitespace-nowrap tabular-nums`}>{formatDateTime(scan.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}
