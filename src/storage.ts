import { addJuryExample, createSeed, dateKey, DEMO_MILITAR_ID, getCommitmentPeriod, validateOpportunity, type AppData, type Inscricao, type Oportunidade } from './domain';

export const STORAGE_KEY = 'pmto-escalas-demo-v1';

function text(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function timestamp(value: unknown): value is string {
  if (!text(value)) return false;
  try {
    dateKey(value);
    return true;
  } catch {
    return false;
  }
}

function points(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

function validAcoDecision(op: Oportunidade): boolean {
  const decision = op.decisaoAco;
  if (decision === undefined) return true;
  if (!decision || op.modalidade !== 'ACO' || op.situacao !== 'definida') return false;
  const { registradoEm, prioridade, selecionados, justificativa } = decision;

  return timestamp(registradoEm) &&
    (justificativa === undefined || text(justificativa)) &&
    Array.isArray(prioridade) && prioridade.every((row) => row && text(row.militarId) &&
      points(row.pontosRealizados) && points(row.pontosReservados) &&
      row.totalPontos === row.pontosRealizados + row.pontosReservados &&
      (row.ultimaRealizacao === null || timestamp(row.ultimaRealizacao)) &&
      (op.filaAco === 'disputada'
        ? Boolean(row.disputa && points(row.disputa.vagasDisputadas) && points(row.disputa.creditos))
        : row.disputa === undefined) &&
      points(row.posicao) && row.posicao >= 1) &&
    Array.isArray(selecionados) && selecionados.length <= op.vagas &&
    new Set(selecionados).size === selecionados.length &&
    selecionados.every((id) => prioridade.some((row) => row.militarId === id));
}

function validAcoExecution(entry: Inscricao, op: Oportunidade): boolean {
  const execution = entry.execucao;
  if (execution === undefined) return true;
  return Boolean(execution && entry.status === 'escalado' && op.modalidade === 'ACO' && op.situacao === 'definida' &&
    (execution.status === 'realizada' || execution.status === 'nao-realizada') &&
    timestamp(execution.registradoEm) && Date.parse(execution.registradoEm) >= Date.parse(getCommitmentPeriod(op).fim));
}

export function readData(): { data: AppData; warning: string } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { data: createSeed(), warning: '' };
    const parsed = JSON.parse(raw) as AppData;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.militares) || !Array.isArray(parsed.oportunidades) || !Array.isArray(parsed.inscricoes) ||
      !parsed.militares.some(m => m?.id === DEMO_MILITAR_ID) ||
      parsed.militares.some(m => !m || ![m.id, m.nome, m.graduacao, m.initials].every(text)) ||
      parsed.oportunidades.some(o => !o || ![o.id, o.title, o.municipio, o.local, o.inicio, o.fim].every(text) ||
        typeof o.orientacoes !== 'string' || !['aberta', 'definida'].includes(o.situacao) ||
        validateOpportunity(o).length > 0 || !validAcoDecision(o))) {
      throw new Error('Dados incompatíveis');
    }

    const opportunities = new Map(parsed.oportunidades.map((op) => [op.id, op]));
    if (parsed.inscricoes.some((entry) => {
      if (!entry || !text(entry.id) || !text(entry.createdAt) || !['aguardando', 'escalado', 'nao-selecionado'].includes(entry.status)) return true;
      const op = opportunities.get(entry.oportunidadeId);
      return !op || !parsed.militares.some((m) => m.id === entry.militarId) || !validAcoExecution(entry, op);
    })) {
      throw new Error('Inscrições incompatíveis');
    }
    return { data: addJuryExample(parsed), warning: '' };
  } catch {
    return { data: createSeed(), warning: 'Não foi possível recuperar os dados salvos. Uma nova demonstração foi carregada.' };
  }
}

export function persistData(data: AppData): boolean {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); return true; }
  catch { return false; }
}
