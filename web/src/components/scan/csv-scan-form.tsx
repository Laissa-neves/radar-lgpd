"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { Button, Field, describedBy, inputClass } from "@/components/ui";
import { type CsvScanForm as Values, csvScanSchema } from "@/schemas/scan";

export function CsvScanForm({ onSubmit, busy }: { onSubmit: (file: File) => void; busy: boolean }) {
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(csvScanSchema) });

  return (
    <form onSubmit={handleSubmit(({ file }) => onSubmit(file))} noValidate className="space-y-4">
      <Field
        id="arquivo"
        label="Arquivo CSV"
        error={errors.file?.message}
        hint="Até 2 MB, separado por vírgula ou ponto e vírgula. A primeira linha é o cabeçalho."
      >
        <Controller
          control={control}
          name="file"
          render={({ field }) => (
            <input
              {...describedBy("arquivo", { error: errors.file?.message, hint: true })}
              type="file"
              accept=".csv,text/csv"
              name={field.name}
              ref={field.ref}
              onBlur={field.onBlur}
              onChange={(event) => field.onChange(event.target.files?.[0])}
              className={`${inputClass} file:mr-3 file:rounded file:border-0 file:bg-stone-100 file:px-3 file:py-1 file:text-sm file:font-medium`}
            />
          )}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" busy={busy}>
          {busy ? "Varrendo..." : "Varrer arquivo"}
        </Button>
        <a href="/exemplo-clientes.csv" download className="rounded text-sm font-medium text-accent underline">
          Baixar CSV de exemplo
        </a>
      </div>
    </form>
  );
}
