"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { CsvScanForm } from "@/components/scan/csv-scan-form";
import { ScanResultView } from "@/components/scan/scan-result";
import { TableScanForm } from "@/components/scan/table-scan-form";
import { TextScanForm } from "@/components/scan/text-scan-form";
import { Tabs } from "@/components/tabs";
import { Card, Notice } from "@/components/ui";
import { api } from "@/lib/api";
import type { ScanResult, ScanSource } from "@/lib/types";

const TABS: { id: ScanSource; label: string }[] = [
  { id: "texto", label: "Texto livre" },
  { id: "csv", label: "Arquivo CSV" },
  { id: "tabela", label: "Tabela do banco" },
];

type Input =
  | { source: "texto"; text: string }
  | { source: "csv"; file: File }
  | { source: "tabela"; table: string; columns: string[] };

export function ScanPage() {
  const [tab, setTab] = useState<ScanSource>("texto");
  // o texto enviado fica guardado para marcar os achados sobre ele
  const [output, setOutput] = useState<{ result: ScanResult; text?: string } | null>(null);
  const queryClient = useQueryClient();

  const scan = useMutation({
    mutationFn: (input: Input) => {
      if (input.source === "texto") return api.scanText(input.text);
      if (input.source === "csv") return api.scanCsv(input.file);
      return api.scanTable(input.table, input.columns);
    },
    onSuccess: (result, input) => {
      setOutput({ result, text: input.source === "texto" ? input.text : undefined });
      queryClient.invalidateQueries({ queryKey: ["scans"] });
      queryClient.invalidateQueries({ queryKey: ["audit"] });
    },
  });

  function changeTab(next: ScanSource) {
    setTab(next);
    setOutput(null);
    scan.reset();
  }

  return (
    <div className="space-y-6">
      <Card>
        <Tabs label="Origem dos dados" tabs={TABS} current={tab} onChange={changeTab}>
          {tab === "texto" && (
            <TextScanForm busy={scan.isPending} onSubmit={(text) => scan.mutate({ source: "texto", text })} />
          )}
          {tab === "csv" && <CsvScanForm busy={scan.isPending} onSubmit={(file) => scan.mutate({ source: "csv", file })} />}
          {tab === "tabela" && (
            <TableScanForm
              busy={scan.isPending}
              onSubmit={(table, columns) => scan.mutate({ source: "tabela", table, columns })}
            />
          )}
        </Tabs>
      </Card>

      {scan.isError && <Notice tone="error">{scan.error.message}</Notice>}
      {output && <ScanResultView result={output.result} text={output.text} />}
    </div>
  );
}
