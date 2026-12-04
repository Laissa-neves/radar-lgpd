import { DATA_TYPES, DataType } from './detectors';
import { Finding } from './scan/types';

export type RiskLevel = 'baixo' | 'medio' | 'alto';

export interface RiskResult {
  level: RiskLevel;
  // regras que levaram ao nível, em texto para a tela e para a auditoria
  reasons: string[];
  counts: Record<DataType, number>;
  total: number;
}

// os números da regra ficam aqui para aparecerem em um lugar só
export const RISK_RULES = {
  minConfidence: 0.6,
  high: { cpfCount: 10, total: 50 },
  medium: { total: 10, distinctTypes: 3 },
};

export function countByType(findings: Finding[]): Record<DataType, number> {
  const counts = Object.fromEntries(DATA_TYPES.map((type) => [type, 0])) as Record<DataType, number>;
  for (const finding of findings) counts[finding.type]++;
  return counts;
}

// perLine diz o que conta como um registro: no CSV e na tabela é cada linha (true);
// no texto livre, o texto inteiro é um registro só (false)
export function classifyRisk(findings: Finding[], perLine: boolean): RiskResult {
  const relevant = findings.filter((finding) => finding.confidence >= RISK_RULES.minConfidence);
  const counts = countByType(relevant);
  const total = relevant.length;
  const distinctTypes = DATA_TYPES.filter((type) => counts[type] > 0).length;

  const high: string[] = [];
  const cpfRecords = new Set(relevant.filter((f) => f.type === 'cpf').map((f) => (perLine ? f.line : 0)));
  const combined = relevant.some((f) => f.type === 'endereco' && cpfRecords.has(perLine ? f.line : 0));
  if (combined) high.push('CPF e endereço no mesmo registro');
  if (counts.cpf >= RISK_RULES.high.cpfCount) high.push(`${counts.cpf} CPFs (${RISK_RULES.high.cpfCount} ou mais)`);
  if (total >= RISK_RULES.high.total) high.push(`${total} dados pessoais (${RISK_RULES.high.total} ou mais)`);
  if (high.length > 0) return { level: 'alto', reasons: high, counts, total };

  const medium: string[] = [];
  if (counts.cpf > 0) medium.push('Contém CPF');
  if (total >= RISK_RULES.medium.total) medium.push(`${total} dados pessoais (${RISK_RULES.medium.total} ou mais)`);
  if (distinctTypes >= RISK_RULES.medium.distinctTypes) medium.push(`${distinctTypes} tipos de dado diferentes`);
  if (medium.length > 0) return { level: 'medio', reasons: medium, counts, total };

  const reason = total === 0 ? 'Nenhum dado pessoal encontrado' : 'Poucos dados de contato, sem CPF';
  return { level: 'baixo', reasons: [reason], counts, total };
}
