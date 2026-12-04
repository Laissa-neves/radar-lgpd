"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { Button, Card, Field, Notice, Tag, describedBy, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { REQUEST_TYPE_LABELS, STATUS_LABELS, daysUntil, formatDate, formatDateTime } from "@/lib/format";
import { NEXT_STATUSES, REQUEST_STATUSES, type InternalRequest, type RequestStatus } from "@/lib/types";
import {
  type RequestFilterForm,
  type StatusChangeForm,
  requestFilterSchema,
  statusChangeSchema,
} from "@/schemas/request-status";

const STATUS_TONES = { aberto: "warn", em_analise: "neutral", concluido: "ok", recusado: "bad" } as const;

type RequestWithDeadline = InternalRequest & { daysLeft: number };

export function RequestsPage() {
  const { register, control } = useForm<RequestFilterForm>({
    resolver: zodResolver(requestFilterSchema),
    defaultValues: { status: "" },
  });
  const status = useWatch({ control, name: "status" });

  const requests = useQuery({
    queryKey: ["requests", status],
    queryFn: () => api.requests(status || undefined),
    // o prazo restante é calculado quando os dados chegam, não a cada renderização
    select: (data): RequestWithDeadline[] => {
      const now = Date.now();
      return data.requests.map((request) => ({ ...request, daysLeft: daysUntil(request.dueAt, now) }));
    },
  });

  return (
    <div className="space-y-5">
      <form noValidate onSubmit={(event) => event.preventDefault()} className="max-w-xs">
        <Field id="filtro-status" label="Filtrar por status">
          <select {...register("status")} {...describedBy("filtro-status", {})} className={inputClass}>
            <option value="">Todos</option>
            {REQUEST_STATUSES.map((option) => (
              <option key={option} value={option}>
                {STATUS_LABELS[option]}
              </option>
            ))}
          </select>
        </Field>
      </form>

      {requests.isPending && <p className="text-sm text-stone-600">Carregando pedidos...</p>}
      {requests.isError && <Notice tone="error">{requests.error.message}</Notice>}
      {requests.data?.length === 0 && (
        <Notice tone="info">
          Nenhum pedido {status ? `com status "${STATUS_LABELS[status]}"` : "recebido"}. Os pedidos chegam pelo portal
          do titular.
        </Notice>
      )}

      <ul className="space-y-4">
        {requests.data?.map((request) => (
          <li key={request.id}>
            <RequestCard request={request} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function RequestCard({ request }: { request: RequestWithDeadline }) {
  const open = NEXT_STATUSES[request.status].length > 0;

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="font-mono text-base font-semibold">{request.protocol}</h2>
        <Tag tone={STATUS_TONES[request.status]}>{STATUS_LABELS[request.status]}</Tag>
        <Tag>{REQUEST_TYPE_LABELS[request.type]}</Tag>
        {open && request.daysLeft < 0 && <Tag tone="bad">Prazo vencido</Tag>}
      </div>

      <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <Info label="Titular">{request.name}</Info>
        <Info label="CPF">
          <span className="font-mono">{request.cpf}</span>
        </Info>
        <Info label="E-mail">
          <span className="break-all">{request.email}</span>
        </Info>
        <Info label="Prazo de resposta">
          {formatDate(request.dueAt)}
          {open && request.daysLeft >= 0 && (
            <span className="text-stone-600">
              {" "}
              ({request.daysLeft === 0 ? "vence hoje" : `faltam ${request.daysLeft} dias`})
            </span>
          )}
        </Info>
      </dl>

      <p className="mt-4 whitespace-pre-wrap rounded-md bg-stone-50 p-3 text-sm">{request.description}</p>
      <p className="mt-2 text-xs text-stone-600">
        Aberto em {formatDateTime(request.createdAt)}. Última atualização em {formatDateTime(request.updatedAt)}.
      </p>

      {open && <StatusForm key={request.status} request={request} />}
    </Card>
  );
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-stone-600">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

function StatusForm({ request }: { request: InternalRequest }) {
  const queryClient = useQueryClient();
  const options = NEXT_STATUSES[request.status];
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<StatusChangeForm>({
    resolver: zodResolver(statusChangeSchema),
    defaultValues: { status: options[0], note: "" },
  });

  const change = useMutation({
    mutationFn: (values: StatusChangeForm) => api.changeStatus(request.id, values.status as RequestStatus, values.note),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["requests"] });
      queryClient.invalidateQueries({ queryKey: ["audit"] });
    },
  });

  const statusId = `status-${request.id}`;
  const noteId = `nota-${request.id}`;

  return (
    <form
      onSubmit={handleSubmit((values) => change.mutate(values))}
      noValidate
      aria-label={`Mudar status do pedido ${request.protocol}`}
      className="mt-5 grid gap-4 border-t border-stone-200 pt-5 sm:grid-cols-[12rem_1fr_auto] sm:items-start"
    >
      <Field id={statusId} label="Novo status" error={errors.status?.message}>
        <select {...register("status")} {...describedBy(statusId, { error: errors.status?.message })} className={inputClass}>
          {options.map((option) => (
            <option key={option} value={option}>
              {STATUS_LABELS[option]}
            </option>
          ))}
        </select>
      </Field>
      <Field id={noteId} label="Nota para a auditoria (opcional)" error={errors.note?.message}>
        <input
          type="text"
          {...register("note")}
          {...describedBy(noteId, { error: errors.note?.message })}
          className={inputClass}
        />
      </Field>
      <Button type="submit" busy={change.isPending} className="sm:mt-[1.625rem]">
        {change.isPending ? "Salvando..." : "Salvar"}
      </Button>
      {change.isError && (
        <div className="sm:col-span-3">
          <Notice tone="error">{change.error.message}</Notice>
        </div>
      )}
    </form>
  );
}
