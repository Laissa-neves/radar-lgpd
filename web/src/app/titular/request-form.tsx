"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Button, Card, Field, FieldError, Notice, describedBy, inputClass } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { formatCpf } from "@/lib/cpf";
import { REQUEST_TYPE_LABELS, formatDate } from "@/lib/format";
import { REQUEST_TYPES } from "@/lib/types";
import { type SubjectRequestForm, subjectRequestSchema } from "@/schemas/subject-request";

const TYPE_HINTS = {
  acesso: "Receber uma cópia dos dados que guardamos sobre você.",
  exclusao: "Apagar os dados que não precisamos manter por obrigação legal.",
} as const;

export function RequestForm() {
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    reset,
    formState: { errors },
  } = useForm<SubjectRequestForm>({
    resolver: zodResolver(subjectRequestSchema),
    defaultValues: { name: "", cpf: "", email: "", type: "acesso", description: "" },
  });

  const create = useMutation({
    mutationFn: api.createRequest,
    onSuccess: () => reset(),
    onError: (error) => {
      // se a API recusar algum campo, o erro aparece junto do campo
      if (error instanceof ApiError && error.fields) {
        for (const [field, message] of Object.entries(error.fields)) {
          if (field in subjectRequestSchema.shape) setError(field as keyof SubjectRequestForm, { message });
        }
      }
    },
  });

  if (create.isSuccess) {
    return (
      <Card>
        <div role="status">
          <h2 className="text-lg font-semibold">Pedido registrado</h2>
          <p className="mt-2 text-sm text-stone-700">Guarde o número do protocolo para acompanhar o andamento.</p>
          <p className="mt-4 inline-block rounded-md bg-accent-soft px-4 py-3 font-mono text-xl font-semibold tracking-wide text-accent-strong">
            {create.data.protocol}
          </p>
          <p className="mt-4 text-sm text-stone-700">
            Tipo: {REQUEST_TYPE_LABELS[create.data.type]}. Você recebe a resposta até{" "}
            <strong>{formatDate(create.data.dueAt)}</strong> (15 dias).
          </p>
        </div>
        <Button variant="secondary" className="mt-5" onClick={() => create.reset()}>
          Fazer outro pedido
        </Button>
      </Card>
    );
  }

  return (
    <Card>
      <h2 className="text-lg font-semibold">Novo pedido</h2>
      <form onSubmit={handleSubmit((values) => create.mutate(values))} noValidate className="mt-4 space-y-5">
        <Field id="nome" label="Nome completo" error={errors.name?.message}>
          <input
            type="text"
            autoComplete="name"
            {...register("name")}
            {...describedBy("nome", { error: errors.name?.message })}
            className={inputClass}
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="cpf" label="CPF" error={errors.cpf?.message} hint="Usado só para localizar seus dados.">
            <input
              type="text"
              inputMode="numeric"
              placeholder="000.000.000-00"
              {...register("cpf", {
                onChange: (event) => setValue("cpf", formatCpf(event.target.value)),
              })}
              {...describedBy("cpf", { error: errors.cpf?.message, hint: true })}
              className={inputClass}
            />
          </Field>
          <Field id="email" label="E-mail" error={errors.email?.message} hint="A resposta é enviada para este endereço.">
            <input
              type="email"
              autoComplete="email"
              {...register("email")}
              {...describedBy("email", { error: errors.email?.message, hint: true })}
              className={inputClass}
            />
          </Field>
        </div>

        <fieldset aria-describedby={errors.type ? "tipo-erro" : undefined}>
          <legend className="mb-1.5 text-sm font-medium">Tipo do pedido</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {REQUEST_TYPES.map((type) => (
              <label
                key={type}
                className="flex cursor-pointer gap-3 rounded-md border border-stone-300 bg-white p-3 has-checked:border-accent has-checked:bg-accent-soft"
              >
                <input type="radio" value={type} {...register("type")} className="mt-0.5 size-4 accent-accent" />
                <span>
                  <span className="block text-sm font-semibold">{REQUEST_TYPE_LABELS[type]}</span>
                  <span className="block text-sm text-stone-600">{TYPE_HINTS[type]}</span>
                </span>
              </label>
            ))}
          </div>
          <FieldError id="tipo-erro" message={errors.type?.message} />
        </fieldset>

        <Field
          id="descricao"
          label="Descrição do pedido"
          error={errors.description?.message}
          hint="Conte o que você precisa. Não inclua senhas nem números de cartão."
        >
          <textarea
            rows={4}
            {...register("description")}
            {...describedBy("descricao", { error: errors.description?.message, hint: true })}
            className={inputClass}
          />
        </Field>

        {create.isError && <Notice tone="error">{create.error.message}</Notice>}

        <Button type="submit" busy={create.isPending}>
          {create.isPending ? "Enviando..." : "Enviar pedido"}
        </Button>
      </form>
    </Card>
  );
}
