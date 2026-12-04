"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button, Card, Field, Notice, Tag, describedBy, inputClass } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { REQUEST_TYPE_LABELS, STATUS_LABELS, formatDate } from "@/lib/format";
import { submitProtocol } from "@/lib/protocol";
import { type ProtocolForm, protocolSchema } from "@/schemas/subject-request";

const STATUS_TONES = { aberto: "warn", em_analise: "neutral", concluido: "ok", recusado: "bad" } as const;

export function ProtocolLookup() {
  // a busca só roda depois que o formulário valida o protocolo
  const [protocol, setProtocol] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProtocolForm>({ resolver: zodResolver(protocolSchema), defaultValues: { protocol: "" } });

  const lookup = useQuery({
    queryKey: ["request", protocol],
    queryFn: () => api.findRequest(protocol),
    enabled: protocol !== "",
    retry: false,
    staleTime: 0,
  });

  const notFound = lookup.error instanceof ApiError && lookup.error.status === 404;

  return (
    <Card>
      <h2 className="text-lg font-semibold">Acompanhar um pedido</h2>
      <form onSubmit={handleSubmit((values) =>
          submitProtocol(values.protocol, protocol, { set: setProtocol, refetch: () => void lookup.refetch() }),
        )} noValidate className="mt-4 space-y-4">
        <Field id="protocolo" label="Protocolo" error={errors.protocol?.message}>
          <input
            type="text"
            placeholder="LGPD-2026-ABC123"
            autoCapitalize="characters"
            {...register("protocol")}
            {...describedBy("protocolo", { error: errors.protocol?.message })}
            className={`${inputClass} font-mono uppercase placeholder:normal-case`}
          />
        </Field>
        <Button type="submit" variant="secondary" busy={lookup.isFetching}>
          {lookup.isFetching ? "Consultando..." : "Consultar"}
        </Button>
      </form>

      <div aria-live="polite" className="mt-4">
        {lookup.isError && (
          <Notice tone="error">{notFound ? "Não encontramos pedido com este protocolo." : lookup.error.message}</Notice>
        )}
        {lookup.data && (
          <dl className="space-y-2 rounded-md bg-stone-50 p-4 text-sm">
            <div className="flex items-center gap-2">
              <dt className="font-medium">Status:</dt>
              <dd>
                <Tag tone={STATUS_TONES[lookup.data.status]}>{STATUS_LABELS[lookup.data.status]}</Tag>
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="font-medium">Tipo:</dt>
              <dd>{REQUEST_TYPE_LABELS[lookup.data.type]}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="font-medium">Aberto em:</dt>
              <dd>{formatDate(lookup.data.createdAt)}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="font-medium">Prazo de resposta:</dt>
              <dd>{formatDate(lookup.data.dueAt)}</dd>
            </div>
          </dl>
        )}
      </div>
    </Card>
  );
}
