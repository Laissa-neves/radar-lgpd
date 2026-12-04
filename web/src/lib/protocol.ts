// consultar o mesmo protocolo de novo não muda a chave da busca, então a busca é refeita na mão
export function submitProtocol(next: string, current: string, actions: { set: (value: string) => void; refetch: () => void }) {
  if (next === current) actions.refetch();
  else actions.set(next);
}
