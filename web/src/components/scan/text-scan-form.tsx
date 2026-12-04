"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button, Field, describedBy, inputClass } from "@/components/ui";
import { type TextScanForm as Values, textScanSchema } from "@/schemas/scan";

const SAMPLE = `Atendimento de 03/12/2026, pedido 2026001234.
A cliente Marina Duarte, CPF 892.770.227-10, pediu a troca do endereço de entrega
para Rua das Acácias, 120, CEP 01310-100. Contato: (11) 98765-4321 ou marina.duarte@exemplo.com.
O irmão dela informou o documento 95849650938 por telefone.`;

export function TextScanForm({ onSubmit, busy }: { onSubmit: (text: string) => void; busy: boolean }) {
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(textScanSchema), defaultValues: { text: "" } });

  return (
    <form onSubmit={handleSubmit(({ text }) => onSubmit(text))} noValidate className="space-y-4">
      <Field id="texto" label="Texto" error={errors.text?.message} hint="Até 100 mil caracteres.">
        <textarea
          {...register("text")}
          {...describedBy("texto", { error: errors.text?.message, hint: true })}
          rows={8}
          className={`${inputClass} font-mono text-sm`}
          placeholder="Cole aqui um e-mail, uma anotação de atendimento, um log..."
        />
      </Field>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" busy={busy}>
          {busy ? "Varrendo..." : "Varrer texto"}
        </Button>
        <Button type="button" variant="secondary" onClick={() => setValue("text", SAMPLE, { shouldValidate: true })}>
          Usar texto de exemplo
        </Button>
      </div>
    </form>
  );
}
