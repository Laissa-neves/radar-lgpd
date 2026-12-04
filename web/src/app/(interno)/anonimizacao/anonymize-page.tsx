"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Button, Card, Field, FieldError, Notice, describedBy, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { STRATEGY_LABELS, TYPE_LABELS } from "@/lib/format";
import { DATA_TYPES, STRATEGIES, type AnonymizeResult, type Strategy } from "@/lib/types";
import { type AnonymizeForm, anonymizeSchema } from "@/schemas/anonymize";

const SAMPLE = `Marina Duarte, CPF 892.770.227-10, mora na Rua das Acácias, 120, CEP 01310-100.
Contato: (11) 98765-4321 ou marina.duarte@exemplo.com.`;

const STRATEGY_HINTS: Record<Strategy, string> = {
  mascarar: "esconde parte do dado, como ***.770.227-**",
  hash: "troca por um identificador estável, como cpf_3fa9c1...",
  remover: "troca por um aviso, como [CPF removido]",
  manter: "deixa o dado como está",
};

export function AnonymizePage() {
  const queryClient = useQueryClient();
  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<AnonymizeForm>({
    resolver: zodResolver(anonymizeSchema),
    defaultValues: {
      source: "texto",
      text: "",
      file: undefined,
      strategies: { cpf: "mascarar", email: "mascarar", telefone: "mascarar", endereco: "mascarar" },
    },
  });
  const source = useWatch({ control, name: "source" });

  const anonymize = useMutation({
    mutationFn: (values: AnonymizeForm) =>
      values.source === "csv" && values.file
        ? api.anonymizeCsv(values.file, values.strategies)
        : api.anonymizeText(values.text, values.strategies),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["audit"] }),
  });

  return (
    <div className="space-y-6">
      <Card>
        <form onSubmit={handleSubmit((values) => anonymize.mutate(values))} noValidate className="space-y-6">
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Origem</legend>
            <div className="flex gap-5">
              {(["texto", "csv"] as const).map((option) => (
                <label key={option} className="flex items-center gap-2 text-sm">
                  <input type="radio" value={option} {...register("source")} className="size-4 accent-accent" />
                  {option === "texto" ? "Texto livre" : "Arquivo CSV"}
                </label>
              ))}
            </div>
          </fieldset>

          {source === "texto" ? (
            <Field id="texto" label="Texto" error={errors.text?.message}>
              <textarea
                {...register("text")}
                {...describedBy("texto", { error: errors.text?.message })}
                rows={6}
                className={`${inputClass} font-mono text-sm`}
              />
              <button
                type="button"
                onClick={() => setValue("text", SAMPLE, { shouldValidate: true })}
                className="mt-1.5 rounded text-sm font-medium text-accent underline"
              >
                Usar texto de exemplo
              </button>
            </Field>
          ) : (
            <Field
              id="arquivo"
              label="Arquivo CSV"
              error={errors.file?.message}
              hint="Até 2 MB. O cabeçalho é mantido e cada célula é tratada separadamente."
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
          )}

          <fieldset>
            <legend className="text-sm font-medium">Estratégia por tipo de dado</legend>
            <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {DATA_TYPES.map((type) => {
                const id = `estrategia-${type}`;
                const error = errors.strategies?.[type]?.message;
                return (
                  <div key={type}>
                    <label htmlFor={id} className="mb-1.5 block text-sm text-stone-700">
                      {TYPE_LABELS[type]}
                    </label>
                    <select {...register(`strategies.${type}`)} {...describedBy(id, { error })} className={inputClass}>
                      {STRATEGIES.map((strategy) => (
                        <option key={strategy} value={strategy}>
                          {STRATEGY_LABELS[strategy]}
                        </option>
                      ))}
                    </select>
                    <FieldError id={`${id}-erro`} message={error} />
                  </div>
                );
              })}
            </div>
            <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm text-stone-600 sm:grid-cols-2">
              {STRATEGIES.map((strategy) => (
                <div key={strategy} className="flex gap-1.5">
                  <dt className="font-medium text-stone-800">{STRATEGY_LABELS[strategy]}:</dt>
                  <dd>{STRATEGY_HINTS[strategy]}</dd>
                </div>
              ))}
            </dl>
          </fieldset>

          <Button type="submit" busy={anonymize.isPending}>
            {anonymize.isPending ? "Processando..." : "Anonimizar"}
          </Button>
        </form>
      </Card>

      {anonymize.isError && <Notice tone="error">{anonymize.error.message}</Notice>}
      {anonymize.data && <AnonymizeOutput output={anonymize.data} />}
    </div>
  );
}

function AnonymizeOutput({ output }: { output: AnonymizeResult }) {
  const total = DATA_TYPES.reduce((sum, type) => sum + output.replaced[type], 0);

  function download() {
    const url = URL.createObjectURL(new Blob([output.result], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = output.filename ?? "anonimizado.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Card>
      <div aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Resultado</h2>
          {output.filename ? (
            <Button variant="secondary" onClick={download}>
              Baixar {output.filename}
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => navigator.clipboard.writeText(output.result)}>
              Copiar texto
            </Button>
          )}
        </div>
        <p className="mt-1 text-sm text-stone-600">
          {total === 0
            ? "Nenhum dado foi alterado."
            : `${total} ${total === 1 ? "dado alterado" : "dados alterados"}: ${DATA_TYPES.filter(
                (type) => output.replaced[type] > 0,
              )
                .map((type) => `${output.replaced[type]} de ${type === "cpf" ? "CPF" : TYPE_LABELS[type].toLowerCase()}`)
                .join(", ")}.`}
        </p>
        <pre
          tabIndex={0}
          aria-label="Conteúdo anonimizado"
          className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-md bg-stone-50 p-3 font-mono text-sm"
        >
          {output.result}
        </pre>
      </div>
    </Card>
  );
}
