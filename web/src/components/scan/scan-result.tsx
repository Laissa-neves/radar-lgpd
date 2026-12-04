import { Card, RiskBadge, TableWrap, tdClass, thClass } from "@/components/ui";
import { KIND_LABELS, SOURCE_LABELS, TYPE_LABELS, formatPercent } from "@/lib/format";
import { DATA_TYPES, type Finding, type ScanResult } from "@/lib/types";

const MAX_ROWS = 200;

export function ScanResultView({ result, text }: { result: ScanResult; text?: string }) {
  const { risk, findings } = result;
  const visible = findings.slice(0, MAX_ROWS);
  const tabular = result.source !== "texto";

  return (
    <div className="space-y-5" aria-live="polite">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Resultado da varredura nº {result.id}</h2>
          <RiskBadge level={risk.level} />
        </div>
        <p className="mt-1 text-sm text-stone-600">
          {SOURCE_LABELS[result.source]}: {result.label}. {result.records}{" "}
          {tabular ? "registros lidos" : "linhas lidas"}, {risk.total} dados pessoais contados para o risco.
        </p>

        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {DATA_TYPES.map((type) => (
            <div key={type} className="rounded-md bg-stone-50 px-3 py-2">
              <dt className="text-xs font-medium uppercase tracking-wide text-stone-600">{TYPE_LABELS[type]}</dt>
              <dd className="text-xl font-semibold tabular-nums">{risk.counts[type]}</dd>
            </div>
          ))}
        </dl>

        <h3 className="mt-4 text-sm font-semibold">Por que este nível</h3>
        <ul className="mt-1 list-inside list-disc text-sm text-stone-700">
          {risk.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      </Card>

      {text && findings.length > 0 && (
        <Card>
          <h2 className="text-lg font-semibold">Texto com os achados marcados</h2>
          <p className="mt-3 max-h-80 overflow-y-auto whitespace-pre-wrap break-words rounded-md bg-stone-50 p-3 font-mono text-sm">
            <Highlighted text={text} findings={findings} />
          </p>
        </Card>
      )}

      {findings.length > 0 && (
        <TableWrap>
          <table className="w-full min-w-xl border-collapse">
            <caption className="border-b border-stone-200 px-4 py-3 text-left text-sm font-semibold">
              Achados ({findings.length})
              {findings.length > MAX_ROWS && (
                <span className="font-normal text-stone-600">, mostrando os {MAX_ROWS} primeiros</span>
              )}
            </caption>
            <thead className="border-b border-stone-200 bg-stone-50">
              <tr>
                <th scope="col" className={thClass}>Tipo</th>
                <th scope="col" className={thClass}>Trecho</th>
                <th scope="col" className={thClass}>Linha</th>
                <th scope="col" className={thClass}>Coluna</th>
                <th scope="col" className={thClass}>Confiança</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {visible.map((finding, index) => (
                <tr key={`${finding.line}-${finding.column}-${finding.start}-${index}`}>
                  <td className={tdClass}>
                    <span className="font-medium">{TYPE_LABELS[finding.type]}</span>
                    {finding.kind !== finding.type && (
                      <span className="block text-xs text-stone-600">{KIND_LABELS[finding.kind] ?? finding.kind}</span>
                    )}
                  </td>
                  <td className={`${tdClass} break-all font-mono`}>{finding.excerpt}</td>
                  <td className={`${tdClass} tabular-nums`}>{finding.line}</td>
                  <td className={`${tdClass} tabular-nums`}>
                    {finding.columnName ? `${finding.columnName} (${finding.column})` : finding.column}
                  </td>
                  <td className={`${tdClass} tabular-nums`}>{formatPercent(finding.confidence)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </div>
  );
}

// monta o texto original com cada achado dentro de <mark>
function Highlighted({ text, findings }: { text: string; findings: Finding[] }) {
  const parts: React.ReactNode[] = [];
  let cursor = 0;

  findings.forEach((finding, index) => {
    if (finding.start < cursor) return;
    parts.push(text.slice(cursor, finding.start));
    parts.push(
      <mark key={index} title={TYPE_LABELS[finding.type]}>
        {text.slice(finding.start, finding.end)}
      </mark>,
    );
    cursor = finding.end;
  });
  parts.push(text.slice(cursor));

  return <>{parts}</>;
}
