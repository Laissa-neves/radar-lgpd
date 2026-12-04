import { describe, expect, it } from 'vitest';
import { DataType } from '../src/detectors';
import { RISK_RULES, classifyRisk } from '../src/risk';
import { Finding } from '../src/scan/types';

const finding = (type: DataType, line = 1, confidence = 0.9): Finding => ({
  type,
  kind: type,
  excerpt: 'x',
  start: 0,
  end: 1,
  confidence,
  line,
  column: 1,
});

const many = (type: DataType, count: number) => Array.from({ length: count }, (_, i) => finding(type, i + 1));

describe('classifyRisk', () => {
  it('sem achados o risco é baixo', () => {
    const risk = classifyRisk([], true);
    expect(risk).toMatchObject({ level: 'baixo', total: 0, reasons: ['Nenhum dado pessoal encontrado'] });
  });

  it('poucos dados de contato, sem CPF, é baixo', () => {
    const risk = classifyRisk([finding('email'), finding('telefone', 2)], true);
    expect(risk.level).toBe('baixo');
    expect(risk.counts).toEqual({ cpf: 0, email: 1, telefone: 1, endereco: 0 });
  });

  it('um CPF já sobe para médio', () => {
    const risk = classifyRisk([finding('cpf')], true);
    expect(risk.level).toBe('medio');
    expect(risk.reasons).toContain('Contém CPF');
  });

  it('volume de dados de contato sobe para médio', () => {
    expect(classifyRisk(many('email', RISK_RULES.medium.total - 1), true).level).toBe('baixo');
    expect(classifyRisk(many('email', RISK_RULES.medium.total), true).level).toBe('medio');
  });

  it('três tipos diferentes sobem para médio', () => {
    const risk = classifyRisk([finding('email'), finding('telefone'), finding('endereco')], true);
    expect(risk.level).toBe('medio');
    expect(risk.reasons).toEqual(['3 tipos de dado diferentes']);
  });

  it('CPF e endereço no mesmo registro é alto', () => {
    const risk = classifyRisk([finding('cpf', 4), finding('endereco', 4)], true);
    expect(risk.level).toBe('alto');
    expect(risk.reasons).toEqual(['CPF e endereço no mesmo registro']);
  });

  it('CPF e endereço em registros diferentes não combinam', () => {
    const risk = classifyRisk([finding('cpf', 1), finding('endereco', 2)], true);
    expect(risk.level).toBe('medio');
  });

  it('no texto livre o texto inteiro conta como um registro', () => {
    const risk = classifyRisk([finding('cpf', 1), finding('endereco', 9)], false);
    expect(risk.level).toBe('alto');
  });

  it('muitos CPFs é alto mesmo sem endereço', () => {
    expect(classifyRisk(many('cpf', RISK_RULES.high.cpfCount - 1), true).level).toBe('medio');
    expect(classifyRisk(many('cpf', RISK_RULES.high.cpfCount), true).level).toBe('alto');
  });

  it('volume total grande é alto', () => {
    expect(classifyRisk(many('telefone', RISK_RULES.high.total - 1), true).level).toBe('medio');
    const risk = classifyRisk(many('telefone', RISK_RULES.high.total), true);
    expect(risk.level).toBe('alto');
    expect(risk.total).toBe(RISK_RULES.high.total);
  });

  it('lista todos os motivos do nível', () => {
    const findings = [...many('cpf', 10), ...many('endereco', 10)];
    expect(classifyRisk(findings, true).reasons).toHaveLength(2);
  });

  it('achado de confiança baixa não entra na conta', () => {
    const risk = classifyRisk([finding('cpf', 1, 0.5), finding('endereco', 1, 0.5)], true);
    expect(risk).toMatchObject({ level: 'baixo', total: 0 });

    const atLimit = classifyRisk([finding('cpf', 1, RISK_RULES.minConfidence)], true);
    expect(atLimit.level).toBe('medio');
  });
});
