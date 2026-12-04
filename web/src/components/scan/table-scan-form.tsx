"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { Button, Field, FieldError, Notice, describedBy, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { type TableScanForm as Values, tableScanSchema } from "@/schemas/scan";

interface Props {
  onSubmit: (table: string, columns: string[]) => void;
  busy: boolean;
}

export function TableScanForm({ onSubmit, busy }: Props) {
  const tables = useQuery({ queryKey: ["tables"], queryFn: api.tables, staleTime: Infinity });
  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(tableScanSchema), defaultValues: { table: "", columns: [] } });

  const selected = useWatch({ control, name: "table" });
  const columns = tables.data?.tables.find((table) => table.name === selected)?.columns ?? [];

  if (tables.isPending) return <p className="text-sm text-stone-600">Carregando tabelas...</p>;
  if (tables.isError) return <Notice tone="error">{tables.error.message}</Notice>;

  const tableField = register("table", {
    // ao trocar de tabela, todas as colunas dela começam marcadas
    onChange: (event) => {
      const table = tables.data.tables.find((candidate) => candidate.name === event.target.value);
      setValue("columns", table?.columns.map((column) => column.name) ?? [], { shouldValidate: Boolean(table) });
    },
  });

  return (
    <form onSubmit={handleSubmit((values) => onSubmit(values.table, values.columns))} noValidate className="space-y-4">
      <Field
        id="tabela"
        label="Tabela do banco de exemplo"
        error={errors.table?.message}
        hint={`São lidos até ${tables.data.maxRows} registros por varredura.`}
      >
        <select
          {...tableField}
          {...describedBy("tabela", { error: errors.table?.message, hint: true })}
          className={`${inputClass} sm:max-w-xs`}
        >
          <option value="">Escolha...</option>
          {tables.data.tables.map((table) => (
            <option key={table.name} value={table.name}>
              exemplo.{table.name}
            </option>
          ))}
        </select>
      </Field>

      {columns.length > 0 && (
        <fieldset aria-describedby={errors.columns ? "colunas-erro" : undefined}>
          <legend className="mb-1.5 text-sm font-medium">Colunas</legend>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
            {columns.map((column) => (
              <label key={column.name} className="flex items-center gap-2 text-sm">
                <input type="checkbox" value={column.name} {...register("columns")} className="size-4 accent-accent" />
                <span className="font-mono">{column.name}</span>
                <span className="text-xs text-stone-600">{column.type}</span>
              </label>
            ))}
          </div>
          <FieldError id="colunas-erro" message={errors.columns?.message} />
        </fieldset>
      )}

      <Button type="submit" busy={busy}>
        {busy ? "Varrendo..." : "Varrer tabela"}
      </Button>
    </form>
  );
}
