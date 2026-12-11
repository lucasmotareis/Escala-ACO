export type Militar = {
  id: string;
  nome: string;
  graduacao: string;
  initials: string;
};

export type AcoExecutionStatus = 'realizada' | 'nao-realizada';
export type AcoReportPeriod = '90d' | 'month' | 'year' | 'all';
export const ACO_QUEUE_LABELS = { comum: 'Comum', disputada: 'Disputada' } as const;
export type AcoQueue = keyof typeof ACO_QUEUE_LABELS;
type AcoTravel = { idaMinutos: number; voltaMinutos: number };
type AcoDisputeScore = { vagasDisputadas: number; creditos: number };

export type AcoPriorityCandidate = {
  militarId: string;
  pontosRealizados: number;
  pontosReservados: number;
  totalPontos: number;
  ultimaRealizacao: string | null;
  posicao: number;
  disputa?: AcoDisputeScore;
};

export type AcoDecision = {
  registradoEm: string;
  prioridade: AcoPriorityCandidate[];
  selecionados: string[];
  justificativa?: string;
};

export type Oportunidade = {
  id: string;
  title: string;
  municipio: string;
  local: string;
  inicio: string;
  fim: string;
  orientacoes: string;
  imagemId?: string | null;
  modalidade: 'ACO' | 'DIARIA';
  duracaoHoras?: 6 | 12;
  filaAco?: AcoQueue;
  deslocamentoAco?: AcoTravel;
  quantidadeDiarias?: number;
  vagas: number;
  situacao: 'aberta' | 'definida';
  decisaoAco?: AcoDecision;
};

export type Inscricao = {
  id: string;
  militarId: string;
  oportunidadeId: string;
  createdAt: string;
  status: 'aguardando' | 'escalado' | 'nao-selecionado';
  execucao?: { status: AcoExecutionStatus; registradoEm: string };
};

export type AppData = {
  version: 1;
  militares: Militar[];
  oportunidades: Oportunidade[];
  inscricoes: Inscricao[];
};

export type AcoReportEntry = {
  opportunity: Oportunidade;
  status: AcoExecutionStatus | 'a-confirmar';
  pontos: number;
  creditos: number;
};

export type AcoReportRow = {
  militar: Militar;
  realizadas: number;
  horas: number;
  pontosRealizados: number;
  pontosReservados: number;
  totalPontos: number;
  disputa: AcoDisputeScore;
  historico: AcoReportEntry[];
  extrato: AcoReportEntry[];
};

export type AcoDemand = {
  duracaoHoras: 6 | 12;
  escalas: number;
  inscritos: number;
  vagas: number;
};

export const DEMO_MILITAR_ID = 'mil-1';
export const DEMO_EVENT_IMAGE_ID = 'demo-feira-municipal';
export const ACO_TRAVEL_CREDIT_MINUTES = 120;
const TIME_ZONE = 'America/Araguaina';
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function instant(iso: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.exec(iso);
  const value = Date.parse(iso);
  if (!match || !Number.isFinite(value)) throw new Error('Informe uma data e um horário válidos.');
  const [, year, month, day, hour, minute, second = '0'] = match;
  const daysInMonth = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
  if (Number(month) < 1 || Number(month) > 12 || Number(day) < 1 || Number(day) > daysInMonth || Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59) {
    throw new Error('Informe uma data e um horário válidos.');
  }
  return value;
}

function localIso(value: number): string {
  return `${new Date(value - 3 * HOUR).toISOString().slice(0, 19)}-03:00`;
}

export function dateKey(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(instant(iso));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function formatDay(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: TIME_ZONE, day: '2-digit', month: 'short',
  }).format(instant(iso));
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(instant(iso));
}

export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (!hours) return `${remainder}min`;
  return remainder ? `${hours}h ${remainder}min` : `${hours}h`;
}

export function getAcoTravelMinutes(op: Oportunidade): number {
  const travel = op.deslocamentoAco;
  return travel ? travel.idaMinutos + travel.voltaMinutos : 0;
}

export function getCommitmentPeriod(op: Oportunidade): { inicio: string; fim: string } {
  const { inicio, fim, deslocamentoAco } = op;
  if (op.modalidade !== 'ACO' || !deslocamentoAco) return { inicio, fim };
  return {
    inicio: localIso(instant(inicio) - deslocamentoAco.idaMinutos * MINUTE),
    fim: localIso(instant(fim) + deslocamentoAco.voltaMinutos * MINUTE),
  };
}

export function endFromDuration(start: string, hours: 6 | 12): string {
  if (hours !== 6 && hours !== 12) throw new Error('A duração da ACO deve ser de 6h ou 12h.');
  return localIso(instant(start) + hours * HOUR);
}

export function overlaps(startA: string, endA: string, startB: string, endB: string): boolean {
  const a = instant(startA);
  const b = instant(endA);
  const c = instant(startB);
  const d = instant(endB);
  if (b <= a || d <= c) throw new Error('O término deve ser posterior ao início.');
  return a < d && c < b;
}

export function validateOpportunity(op: Oportunidade): string[] {
  const errors: string[] = [];
  if (!op.title.trim()) errors.push('Informe o nome da atividade.');
  if (!op.municipio.trim()) errors.push('Informe o município.');
  if (!op.local.trim()) errors.push('Informe o local de apresentação.');
  if (op.imagemId != null && (typeof op.imagemId !== 'string' || !op.imagemId.trim())) {
    errors.push('Selecione uma imagem válida para a oportunidade.');
  }
  if (!Number.isInteger(op.vagas) || op.vagas < 1) errors.push('Informe uma quantidade inteira de vagas, maior que zero.');
  let start: number | undefined;
  let end: number | undefined;
  try { start = instant(op.inicio); } catch { errors.push('Informe uma data e um horário de início válidos.'); }
  try { end = instant(op.fim); } catch { errors.push('Informe uma data e um horário de término válidos.'); }
  if (start !== undefined && end !== undefined && end <= start) errors.push('O término deve ser posterior ao início.');
  if (op.modalidade === 'ACO') {
    if (op.filaAco !== undefined && op.filaAco !== 'comum' && op.filaAco !== 'disputada') {
      errors.push('Selecione a fila Comum ou Disputada.');
    }
    if (op.deslocamentoAco !== undefined) {
      const travel = op.deslocamentoAco;
      if (!travel || ![travel.idaMinutos, travel.voltaMinutos].every((minutes) => Number.isSafeInteger(minutes) && minutes >= 0) || getAcoTravelMinutes(op) === 0) {
        errors.push('Informe os minutos inteiros de ida e volta, com pelo menos um trajeto maior que zero.');
      } else if (start !== undefined && end !== undefined) {
        try {
          const period = getCommitmentPeriod(op);
          instant(period.inicio);
          instant(period.fim);
        } catch {
          errors.push('Informe um tempo de deslocamento que resulte em horários válidos.');
        }
      }
    }
    if (op.duracaoHoras !== 6 && op.duracaoHoras !== 12) {
      errors.push('A duração da ACO deve ser de 6h ou 12h.');
    } else if (start !== undefined && end !== undefined && end > start && end - start !== op.duracaoHoras * HOUR) {
      errors.push('O horário de término deve corresponder à duração da ACO.');
    }
  } else if (op.modalidade === 'DIARIA') {
    if (!Number.isFinite(op.quantidadeDiarias) || (op.quantidadeDiarias ?? 0) <= 0) errors.push('Informe uma quantidade de diárias maior que zero.');
    if (op.filaAco !== undefined || op.deslocamentoAco !== undefined) errors.push('Fila e deslocamento de ACO se aplicam apenas a ACOs.');
  } else {
    errors.push('Selecione ACO ou diária.');
  }
  return errors;
}

function findOpportunity(data: AppData, id: string): Oportunidade {
  const opportunity = data.oportunidades.find((item) => item.id === id);
  if (!opportunity) throw new Error('A oportunidade não foi encontrada.');
  return opportunity;
}

function assertMilitar(data: AppData, id: string): void {
  if (!data.militares.some((item) => item.id === id)) throw new Error('O militar não foi encontrado.');
}

export function getConflicts(data: AppData, op: Oportunidade, milId: string, onlySelected = false): Oportunidade[] {
  const ids = new Set(data.inscricoes
    .filter((item) => item.militarId === milId && (onlySelected ? item.status === 'escalado' : item.status !== 'nao-selecionado'))
    .map((item) => item.oportunidadeId));
  const period = getCommitmentPeriod(op);
  return data.oportunidades.filter((item) => {
    if (item.id === op.id || !ids.has(item.id)) return false;
    const other = getCommitmentPeriod(item);
    return overlaps(period.inicio, period.fim, other.inicio, other.fim);
  });
}

export function register(data: AppData, opId: string, milId: string): AppData {
  const op = findOpportunity(data, opId);
  assertMilitar(data, milId);
  if (op.situacao !== 'aberta') throw new Error('As inscrições desta oportunidade estão encerradas.');
  if (data.inscricoes.some((item) => item.oportunidadeId === opId && item.militarId === milId)) throw new Error('Você já está inscrito nesta oportunidade.');
  return {
    ...data,
    inscricoes: [...data.inscricoes, {
      id: `ins-${opId}-${milId}`, oportunidadeId: opId, militarId: milId,
      createdAt: new Date().toISOString(), status: 'aguardando',
    }],
  };
}

export function withdraw(data: AppData, opId: string, milId: string): AppData {
  const op = findOpportunity(data, opId);
  assertMilitar(data, milId);
  const inscription = data.inscricoes.find((item) => item.oportunidadeId === opId && item.militarId === milId);
  if (!inscription) throw new Error('A inscrição não foi encontrada.');
  if (op.situacao !== 'aberta' || inscription.status !== 'aguardando') throw new Error('A escala já foi definida. Procure o gestor para solicitar uma alteração.');
  return { ...data, inscricoes: data.inscricoes.filter((item) => item.id !== inscription.id) };
}

type AssignedAco = {
  opportunity: Oportunidade;
  duracaoHoras: 6 | 12;
  status: AcoReportEntry['status'];
  termino: number;
  diaDoTermino: string;
};

function reportStart(period: AcoReportPeriod, today: string): string | null {
  if (period === 'all') return null;
  if (period === 'month') return `${today.slice(0, 7)}-01`;
  if (period === 'year') return `${today.slice(0, 4)}-01-01`;
  return new Date(Date.parse(`${today}T00:00:00Z`) - 89 * DAY).toISOString().slice(0, 10);
}

function assignedAcos(data: AppData, now: number): Map<string, AssignedAco[]> {
  const byOpportunity = new Map(data.oportunidades.map((op) => [op.id, op]));
  const byMilitar = new Map<string, AssignedAco[]>();

  for (const inscricao of data.inscricoes) {
    if (inscricao.status !== 'escalado') continue;
    const op = byOpportunity.get(inscricao.oportunidadeId);
    if (op?.modalidade !== 'ACO' || op.situacao !== 'definida' || !op.duracaoHoras) continue;
    const termino = instant(op.fim);
    const status = termino <= now ? inscricao.execucao?.status ?? 'a-confirmar' : 'a-confirmar';
    const entries = byMilitar.get(inscricao.militarId) ?? [];
    entries.push({ opportunity: op, duracaoHoras: op.duracaoHoras, status, termino, diaDoTermino: dateKey(op.fim) });
    byMilitar.set(inscricao.militarId, entries);
  }

  for (const entries of byMilitar.values()) entries.sort((a, b) => b.termino - a.termino);
  return byMilitar;
}

function toReportEntry(entry: AssignedAco, pontos: number): AcoReportEntry {
  const { opportunity, status } = entry;
  const creditos = status === 'realizada'
    ? Number(opportunity.filaAco !== 'disputada') + Number(getAcoTravelMinutes(opportunity) >= ACO_TRAVEL_CREDIT_MINUTES)
    : 0;
  return { opportunity, status, pontos, creditos };
}

function summarizePriority(entries: AssignedAco[], since: string) {
  let pontosRealizados = 0;
  let pontosReservados = 0;
  const disputa: AcoDisputeScore = { vagasDisputadas: 0, creditos: 0 };
  const extrato: AcoReportEntry[] = [];

  for (const entry of entries) {
    if (entry.diaDoTermino < since || entry.status === 'nao-realizada') continue;
    const pontos = entry.duracaoHoras / 6;
    if (entry.status === 'realizada') pontosRealizados += pontos;
    else pontosReservados += pontos;
    const reportEntry = toReportEntry(entry, pontos);
    disputa.creditos += reportEntry.creditos;
    if (entry.opportunity.filaAco === 'disputada') disputa.vagasDisputadas++;
    extrato.push(reportEntry);
  }

  return { pontosRealizados, pontosReservados, totalPontos: pontosRealizados + pontosReservados, disputa, extrato };
}

export function getAcoReport(data: AppData, period: AcoReportPeriod, now = new Date()): { rows: AcoReportRow[]; demand: AcoDemand[] } {
  const asOf = now.getTime();
  const today = dateKey(now.toISOString());
  const since = reportStart(period, today);
  const priorityStart = reportStart('90d', today)!;
  const assignments = assignedAcos(data, asOf);
  const rows = data.militares.map((militar) => {
    const entries = assignments.get(militar.id) ?? [];
    const inPeriod = entries.filter((entry) => entry.termino <= asOf && (since === null || entry.diaDoTermino >= since));
    const realizadas = inPeriod.filter((entry) => entry.status === 'realizada');
    return {
      militar,
      realizadas: realizadas.length,
      horas: realizadas.reduce((total, entry) => total + entry.duracaoHoras, 0),
      historico: inPeriod.map((entry) => toReportEntry(entry, entry.status === 'realizada' ? entry.duracaoHoras / 6 : 0)),
      ...summarizePriority(entries, priorityStart),
    };
  });

  const counts = new Map<string, number>();
  for (const entry of data.inscricoes) counts.set(entry.oportunidadeId, (counts.get(entry.oportunidadeId) ?? 0) + 1);

  const demand: AcoDemand[] = [
    { duracaoHoras: 6, escalas: 0, inscritos: 0, vagas: 0 },
    { duracaoHoras: 12, escalas: 0, inscritos: 0, vagas: 0 },
  ];
  for (const op of data.oportunidades) {
    if (op.modalidade !== 'ACO' || op.situacao !== 'definida' || !op.duracaoHoras || instant(op.fim) > asOf) continue;
    if (since !== null && dateKey(op.fim) < since) continue;
    const entry = demand[op.duracaoHoras === 6 ? 0 : 1];
    entry.escalas += 1;
    entry.inscritos += counts.get(op.id) ?? 0;
    entry.vagas += op.vagas;
  }

  return { rows, demand };
}

function comparePriority(a: AcoPriorityCandidate, b: AcoPriorityCandidate): number {
  if (a.disputa && b.disputa) {
    return a.disputa.vagasDisputadas - b.disputa.vagasDisputadas || b.disputa.creditos - a.disputa.creditos;
  }
  if (a.totalPontos !== b.totalPontos) return a.totalPontos - b.totalPontos;
  const lastA = a.ultimaRealizacao ? instant(a.ultimaRealizacao) : Number.NEGATIVE_INFINITY;
  const lastB = b.ultimaRealizacao ? instant(b.ultimaRealizacao) : Number.NEGATIVE_INFINITY;
  return lastA === lastB ? 0 : lastA < lastB ? -1 : 1;
}

export function getAcoPriority(data: AppData, opId: string, now = new Date()): AcoPriorityCandidate[] {
  const op = findOpportunity(data, opId);
  if (op.modalidade !== 'ACO' || op.situacao !== 'aberta') return [];
  const assignments = assignedAcos(data, now.getTime());
  const since = reportStart('90d', dateKey(now.toISOString()))!;

  const eligible = data.inscricoes.filter((entry) => entry.oportunidadeId === opId && entry.status === 'aguardando' &&
    getConflicts(data, op, entry.militarId, true).length === 0);

  const priority = eligible.map(({ militarId }) => {
    const entries = assignments.get(militarId) ?? [];
    const { pontosRealizados, pontosReservados, totalPontos, disputa } = summarizePriority(entries, since);
    const ultimaRealizacao = entries.find((entry) => entry.status === 'realizada')?.opportunity.fim ?? null;
    return {
      militarId, pontosRealizados, pontosReservados, totalPontos, ultimaRealizacao, posicao: 0,
      ...(op.filaAco === 'disputada' ? { disputa } : {}),
    };
  });

  priority.sort((a, b) => comparePriority(a, b) || a.militarId.localeCompare(b.militarId));
  for (let index = 0; index < priority.length; index++) {
    const candidate = priority[index];
    const previous = priority[index - 1];
    candidate.posicao = previous && comparePriority(candidate, previous) === 0 ? previous.posicao : index + 1;
  }
  return priority;
}

export function needsAcoJustification(priority: AcoPriorityCandidate[], selectedIds: string[]): boolean {
  const selected = new Set(selectedIds);
  const lastSelectedRank = priority.reduce((rank, candidate) => selected.has(candidate.militarId) ? Math.max(rank, candidate.posicao) : rank, 0);
  return priority.some((candidate) => candidate.posicao <= lastSelectedRank && !selected.has(candidate.militarId));
}

export function recordAcoExecution(data: AppData, inscriptionId: string, status: AcoExecutionStatus, now = new Date()): AppData {
  const entry = data.inscricoes.find((item) => item.id === inscriptionId);
  if (entry?.status !== 'escalado') throw new Error('Registre a execução apenas para um militar escalado.');
  const op = findOpportunity(data, entry.oportunidadeId);
  if (op.modalidade !== 'ACO' || op.situacao !== 'definida') throw new Error('A execução deve pertencer a uma ACO com escala definida.');
  if (instant(getCommitmentPeriod(op).fim) > now.getTime()) {
    throw new Error('Registre a execução após o término da ACO e do deslocamento previsto.');
  }
  if (status !== 'realizada' && status !== 'nao-realizada') throw new Error('Informe se a ACO foi realizada.');
  if (entry.execucao?.status === status) return data;

  const execucao = { status, registradoEm: now.toISOString() };
  return {
    ...data,
    inscricoes: data.inscricoes.map((item) => item.id === inscriptionId ? { ...item, execucao } : item),
  };
}

export function finalizeSelection(data: AppData, opId: string, militarIds: string[], options: { justificativa?: string; now?: Date } = {}): AppData {
  const op = findOpportunity(data, opId);
  if (op.situacao !== 'aberta') throw new Error('A escala desta oportunidade já foi definida.');
  const selected = new Set(militarIds);
  if (selected.size !== militarIds.length) throw new Error('Um militar não pode ocupar duas vagas na mesma escala.');
  if (selected.size > op.vagas) throw new Error(`Selecione no máximo ${op.vagas} ${op.vagas === 1 ? 'militar' : 'militares'} para esta escala.`);
  for (const milId of selected) {
    assertMilitar(data, milId);
    if (!data.inscricoes.some((item) => item.oportunidadeId === opId && item.militarId === milId && item.status === 'aguardando')) {
      throw new Error('Selecione apenas militares com inscrição pendente nesta oportunidade.');
    }
    const conflicts = getConflicts(data, op, milId, true);
    if (conflicts.length) {
      const militar = data.militares.find((item) => item.id === milId)!;
      throw new Error(`${militar.graduacao} ${militar.nome} já está escalado em ${conflicts[0].title} neste horário.`);
    }
  }
  let decision: AcoDecision | undefined;
  if (op.modalidade === 'ACO') {
    const now = options.now ?? new Date();
    const prioridade = getAcoPriority(data, opId, now);
    const justificativa = options.justificativa?.trim();
    if (needsAcoJustification(prioridade, militarIds) && !justificativa) {
      throw new Error('Informe uma justificativa para a escolha fora da ordem sugerida ou para resolver o empate.');
    }
    decision = { registradoEm: now.toISOString(), prioridade, selecionados: [...militarIds], ...(justificativa ? { justificativa } : {}) };
  }
  return {
    ...data,
    oportunidades: data.oportunidades.map((item) => item.id === opId ? {
      ...item, situacao: 'definida', ...(decision ? { decisaoAco: decision } : {}),
    } : item),
    inscricoes: data.inscricoes.map((item) => item.oportunidadeId === opId ? { ...item, status: selected.has(item.militarId) ? 'escalado' : 'nao-selecionado' } : item),
  };
}

function demoClock(now: Date) {
  const today = dateKey(now.toISOString());
  const midnight = Date.parse(`${today}T00:00:00-03:00`);
  return (days: number, hour: number) => localIso(midnight + days * DAY + hour * HOUR);
}

export function addJuryExample(data: AppData, now = new Date()): AppData {
  const exampleId = 'demo-juri-rodizio';
  if (data.oportunidades.some((op) => op.id === exampleId)) return data;

  const at = demoClock(now);
  const livia = { id: `${exampleId}-livia`, nome: 'Lívia Rocha', graduacao: 'Cb.', initials: 'LR' };
  const rafael = { id: `${exampleId}-rafael`, nome: 'Rafael Gomes', graduacao: 'Sd.', initials: 'RG' };
  const andre = { id: `${exampleId}-andre`, nome: 'André Lima', graduacao: '3º Sgt.', initials: 'AL' };
  const jury: Oportunidade = {
    id: exampleId, title: 'Tribunal do Júri — exemplo de rodízio', municipio: 'Caseara',
    local: 'Sede do 8º BPM · Centro', inicio: at(3, 13), fim: at(3, 19), modalidade: 'ACO',
    duracaoHoras: 6, vagas: 1, situacao: 'aberta', filaAco: 'disputada',
    deslocamentoAco: { idaMinutos: 120, voltaMinutos: 120 },
    orientacoes: 'Apresentação na sede do batalhão. A escala tem uma vaga e três inscritos fictícios para demonstrar a ordem sugerida.',
  };
  const travel: Oportunidade = {
    ...jury, id: `${exampleId}-reforco`, title: 'Reforço regional — exemplo de deslocamento',
    inicio: at(-7, 13), fim: at(-7, 19), situacao: 'definida', filaAco: 'comum',
    orientacoes: 'Apresentação na sede do batalhão para o deslocamento a serviço.',
  };
  const previousJury: Oportunidade = {
    ...jury, id: `${exampleId}-anterior`, title: 'Tribunal do Júri — escala anterior do exemplo',
    inicio: at(-14, 13), fim: at(-14, 19), situacao: 'definida', orientacoes: travel.orientacoes,
  };
  const registration = (op: Oportunidade, militar: Militar): Inscricao => {
    const base = {
      id: `ins-${op.id}-${militar.id}`, oportunidadeId: op.id, militarId: militar.id,
      createdAt: localIso(Math.min(instant(at(-1, 8)), instant(op.inicio) - DAY)),
    };
    if (op.situacao === 'aberta') return { ...base, status: 'aguardando' };
    return { ...base, status: 'escalado', execucao: { status: 'realizada', registradoEm: getCommitmentPeriod(op).fim } };
  };

  return {
    ...data,
    militares: [...data.militares, livia, rafael, andre],
    oportunidades: [...data.oportunidades, jury, travel, previousJury],
    inscricoes: [
      ...data.inscricoes, registration(jury, rafael), registration(jury, livia), registration(jury, andre),
      registration(travel, livia), registration(previousJury, andre),
    ],
  };
}

export function createSeed(now = new Date()): AppData {
  const at = demoClock(now);
  const militares: Militar[] = [
    { id: 'mil-1', nome: 'Gabriel Martins', graduacao: 'Sd.', initials: 'GM' },
    { id: 'mil-2', nome: 'Ana Oliveira', graduacao: 'Cb.', initials: 'AO' },
    { id: 'mil-3', nome: 'Lucas Andrade', graduacao: 'Sd.', initials: 'LA' },
    { id: 'mil-4', nome: 'Mariana Costa', graduacao: '3º Sgt.', initials: 'MC' },
    { id: 'mil-5', nome: 'Pedro Almeida', graduacao: 'Cb.', initials: 'PA' },
    { id: 'mil-6', nome: 'Camila Rocha', graduacao: 'Sd.', initials: 'CR' },
    { id: 'mil-7', nome: 'Felipe Santos', graduacao: '2º Sgt.', initials: 'FS' },
    { id: 'mil-8', nome: 'Bruno Lima', graduacao: 'Sd.', initials: 'BL' },
  ];
  const aco = (id: string, title: string, municipio: string, local: string, day: number, hour: number, duracaoHoras: 6 | 12, vagas: number): Oportunidade => ({
    id, title, municipio, local, inicio: at(day, hour), fim: endFromDuration(at(day, hour), duracaoHoras),
    modalidade: 'ACO', duracaoHoras, vagas, situacao: 'aberta',
    orientacoes: 'Apresentar-se no local indicado com 15 minutos de antecedência. O gestor confirmará a composição da equipe após as inscrições.',
  });
  const oportunidades: Oportunidade[] = [
    aco('op-1', 'Patrulhamento urbano', 'Paraíso do Tocantins', 'Sede do 8º BPM · Centro', 1, 18, 12, 2),
    {
      ...aco('op-2', 'Reforço operacional', 'Barrolândia', 'Destacamento da PM · Centro', 1, 17, 12, 2),
      imagemId: DEMO_EVENT_IMAGE_ID,
    },
    aco('op-3', 'Operação integrada', 'Caseara', 'Destacamento da PM · Centro', 2, 7, 12, 1),
    {
      ...aco('op-4', 'Apoio à sessão do Tribunal do Júri', 'Caseara', 'Sede do 8º BPM · Centro', 2, 13, 6, 1),
      filaAco: 'disputada', deslocamentoAco: { idaMinutos: 120, voltaMinutos: 120 },
      orientacoes: 'Apresentação na sede do batalhão para embarque e deslocamento a serviço.',
    },
    aco('op-5', 'Segurança no comércio', 'Paraíso do Tocantins', 'Praça José Torres · Centro', 3, 7, 6, 3),
    aco('op-6', 'Apoio a evento municipal', 'Barrolândia', 'Praça central · Centro', 4, 13, 6, 2),
    {
      id: 'op-7', title: 'Missão de apoio regional', municipio: 'Caseara', local: 'Saída da sede do 8º BPM',
      inicio: at(5, 8), fim: at(6, 8), modalidade: 'DIARIA', quantidadeDiarias: 1, vagas: 2, situacao: 'aberta',
      orientacoes: 'Missão com deslocamento a serviço. Apresentação na sede do batalhão; o gestor informará os detalhes do transporte à equipe escalada.',
    },
    { ...aco('op-8', 'Operação presença', 'Paraíso do Tocantins', 'Sede do 8º BPM · Centro', 6, 13, 6, 2), situacao: 'definida' },
    {
      id: 'op-9', title: 'Apoio intermunicipal', municipio: 'Barrolândia', local: 'Saída da sede do 8º BPM',
      inicio: at(7, 7), fim: at(7, 19), modalidade: 'DIARIA', quantidadeDiarias: 1, vagas: 2, situacao: 'aberta',
      orientacoes: 'Atividade com deslocamento a serviço. Consulte a orientação da missão antes de registrar seu interesse.',
    },
  ];
  const inscricoes: Inscricao[] = [];
  const add = (opId: string, ids: number[], selected: number[] = [], enrollmentStart = Date.parse(at(0, 8))) => {
    const defined = oportunidades.find((item) => item.id === opId)?.situacao === 'definida';
    ids.forEach((number, index) => inscricoes.push({
      id: `ins-${opId}-mil-${number}`, oportunidadeId: opId, militarId: `mil-${number}`,
      createdAt: localIso(enrollmentStart + index * 5 * 60 * 1000),
      status: defined ? (selected.includes(number) ? 'escalado' : 'nao-selecionado') : 'aguardando',
    }));
  };
  add('op-1', [1, 2, 3, 4]);
  add('op-2', [2, 4, 5]);
  add('op-3', [3, 6]);
  add('op-4', [5]);
  add('op-5', [7, 8]);
  add('op-6', [4]);
  add('op-7', [6, 7, 8]);
  add('op-8', [1, 2, 3], [1, 2]);
  add('op-9', [5]);

  const historicalShifts = [
    {
      op: aco('op-h1', 'Patrulhamento comercial', 'Paraíso do Tocantins', 'Sede do 8º BPM · Centro', -5, 7, 6, 2),
      applicants: [1, 4, 6], selected: [1, 4], realized: [1, 4], notRealized: [],
    },
    {
      op: aco('op-h2', 'Operação noturna', 'Caseara', 'Destacamento da PM · Centro', -13, 19, 12, 2),
      applicants: [2, 3, 4, 6, 7], selected: [2, 7], realized: [2, 7], notRealized: [],
    },
    {
      op: aco('op-h3', 'Apoio comunitário', 'Barrolândia', 'Praça central · Centro', -9, 7, 6, 3),
      applicants: [1, 3, 8], selected: [1, 3, 8], realized: [1], notRealized: [8],
    },
    {
      op: aco('op-h4', 'Reforço em evento regional', 'Caseara', 'Destacamento da PM · Centro', -20, 17, 12, 2),
      applicants: [1, 2, 4, 6, 8], selected: [4, 6], realized: [4, 6], notRealized: [],
    },
    {
      op: aco('op-h5', 'Patrulhamento preventivo', 'Paraíso do Tocantins', 'Sede do 8º BPM · Centro', -37, 7, 6, 1),
      applicants: [3, 5], selected: [3], realized: [3], notRealized: [],
    },
    {
      op: aco('op-h6', 'Operação de presença', 'Paraíso do Tocantins', 'Sede do 8º BPM · Centro', -98, 7, 6, 2),
      applicants: [5, 8], selected: [5], realized: [5], notRealized: [],
    },
  ];

  for (const { op, applicants, selected, realized, notRealized } of historicalShifts) {
    oportunidades.push({ ...op, situacao: 'definida' });
    const firstInscription = inscricoes.length;
    add(op.id, applicants, selected, Date.parse(op.inicio) - 2 * DAY);

    for (const [index, militar] of applicants.entries()) {
      const entry = inscricoes[firstInscription + index];
      const status = realized.includes(militar) ? 'realizada' : notRealized.includes(militar) ? 'nao-realizada' : undefined;
      if (status) entry.execucao = { status, registradoEm: new Date(Date.parse(op.fim) + HOUR).toISOString() };
    }
  }

  return addJuryExample({ version: 1, militares, oportunidades, inscricoes }, now);
}
