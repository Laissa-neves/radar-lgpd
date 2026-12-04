import { Db } from '../db';
import { maskValue } from '../masking';
import { RiskResult } from '../risk';
import { Finding, ScanSource } from './types';

// teto de achados guardados por varredura; o resumo e o risco consideram todos
export const MAX_STORED_FINDINGS = 500;

interface ScanRow {
  id: number;
  source: ScanSource;
  label: string;
  risk_level: string;
  risk_reasons: string[];
  counts: Record<string, number>;
  total: number;
  findings?: Finding[];
  created_by: string;
  created_at: Date;
}

const toScan = (row: ScanRow) => ({
  id: row.id,
  source: row.source,
  label: row.label,
  risk: { level: row.risk_level, reasons: row.risk_reasons, counts: row.counts, total: row.total },
  createdBy: row.created_by,
  createdAt: row.created_at,
  ...(row.findings ? { findings: row.findings } : {}),
});

export async function saveScan(
  db: Db,
  scan: { source: ScanSource; label: string; risk: RiskResult; findings: Finding[]; actor: string },
) {
  // o histórico guarda o trecho já mascarado, para a varredura não virar mais uma cópia do dado
  const stored = scan.findings
    .slice(0, MAX_STORED_FINDINGS)
    .map((finding) => ({ ...finding, excerpt: maskValue(finding) }));

  const { rows } = await db.query<ScanRow>(
    `INSERT INTO scans (source, label, risk_level, risk_reasons, counts, total, findings, created_by)
     VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7::jsonb, $8)
     RETURNING id, source, label, risk_level, risk_reasons, counts, total, created_by, created_at`,
    [
      scan.source,
      scan.label,
      scan.risk.level,
      JSON.stringify(scan.risk.reasons),
      JSON.stringify(scan.risk.counts),
      scan.findings.length,
      JSON.stringify(stored),
      scan.actor,
    ],
  );
  return toScan(rows[0]);
}

export async function listScans(db: Db, limit: number) {
  const { rows } = await db.query<ScanRow>(
    `SELECT id, source, label, risk_level, risk_reasons, counts, total, created_by, created_at
       FROM scans ORDER BY id DESC LIMIT $1`,
    [limit],
  );
  return rows.map(toScan);
}

export async function getScan(db: Db, id: number) {
  const { rows } = await db.query<ScanRow>('SELECT * FROM scans WHERE id = $1', [id]);
  return rows[0] ? toScan(rows[0]) : null;
}
