import { describe, expect, it } from 'vitest';
import {
  createSeed, endFromDuration, finalizeSelection, getAcoPriority, getAcoReport,
  needsAcoJustification, recordAcoExecution, register, type AppData, type Oportunidade,
} from './domain';

const now = new Date('2026-11-06T12:00:00-03:00');
const seed = () => createSeed(now);
const row = (data: AppData, militarId: string, period: '90d' | 'month' | 'year' | 'all' = '90d') =>
  getAcoReport(data, period, now).rows.find(({ militar }) => militar.id === militarId)!;

describe('transparência e pontos de ACO', () => {
  it('separa ACOs cumpridas de reservas e aplica o filtro apenas ao histórico', () => {
    const data = seed();
    expect(row(data, 'mil-1')).toMatchObject({ realizadas: 2, horas: 12, pontosRealizados: 2, pontosReservados: 1, totalPontos: 3 });
    expect(row(data, 'mil-1', 'month')).toMatchObject({ realizadas: 1, horas: 6, totalPontos: 3 });
    expect(row(data, 'mil-2')).toMatchObject({ realizadas: 1, horas: 12, pontosRealizados: 2, pontosReservados: 1, totalPontos: 3 });
    expect(row(data, 'mil-5', 'all')).toMatchObject({ realizadas: 1, horas: 6, totalPontos: 0 });
    expect(row(data, 'mil-8').historico).toMatchObject([{ status: 'nao-realizada', pontos: 0 }]);
  });

  it('usa o dia local de término para incluir apenas os 90 dias, mesmo na virada da meia-noite', () => {
    const data = seed();
    const template = data.oportunidades.find((op) => op.id === 'op-h1')!;
    const shifts: Oportunidade[] = [
      { ...template, id: 'inside', inicio: '2026-08-08T20:00:00-03:00', fim: '2026-08-09T02:00:00-03:00' },
      { ...template, id: 'outside', inicio: '2026-08-08T16:00:00-03:00', fim: '2026-08-09T01:00:00Z' },
      { ...template, id: 'future', inicio: '2027-03-01T18:00:00-03:00', fim: '2027-03-02T06:00:00-03:00', duracaoHoras: 12 },
    ];
    data.oportunidades = shifts;
    data.inscricoes = shifts.map((op) => ({
      id: op.id, militarId: 'mil-1', oportunidadeId: op.id, createdAt: '2026-08-07T00:00:00Z', status: 'escalado',
      ...(op.id !== 'future' ? { execucao: { status: 'realizada', registradoEm: now.toISOString() } } : {}),
    }));

    expect(row(data, 'mil-1')).toMatchObject({ realizadas: 1, horas: 6, pontosRealizados: 1, pontosReservados: 2, totalPontos: 3 });
    expect(row(data, 'mil-1').extrato.map(({ opportunity, pontos }) => [opportunity.id, pontos])).toEqual([['future', 2], ['inside', 1]]);
    expect(row(data, 'mil-1', 'year')).toMatchObject({ realizadas: 2, horas: 12, totalPontos: 3 });
  });

  it('mede inscritos e vagas de ACOs fechadas separadamente por duração', () => {
    const data = finalizeSelection(seed(), 'op-7', ['mil-6']);
    const report = getAcoReport(data, '90d', now);
    expect(report.demand).toEqual([
      { duracaoHoras: 6, escalas: 5, inscritos: 10, vagas: 8 },
      { duracaoHoras: 12, escalas: 2, inscritos: 10, vagas: 4 },
    ]);
    expect(row(data, 'mil-6').pontosReservados).toBe(0);
    expect(data.oportunidades.find((op) => op.id === 'op-7')?.decisaoAco).toBeUndefined();
  });

  it('transfere a reserva para realizada sem duplicar pontos e permite corrigir o resultado', () => {
    const data = seed();
    const pending = 'ins-op-h3-mil-3';
    expect(row(data, 'mil-3')).toMatchObject({ realizadas: 1, pontosRealizados: 1, pontosReservados: 1, totalPontos: 2 });

    const completed = recordAcoExecution(data, pending, 'realizada', now);
    expect(row(completed, 'mil-3')).toMatchObject({ realizadas: 2, pontosRealizados: 2, pontosReservados: 0, totalPontos: 2 });
    expect(recordAcoExecution(completed, pending, 'realizada', new Date(now.getTime() + 1000))).toBe(completed);

    const corrected = recordAcoExecution(completed, pending, 'nao-realizada', now);
    expect(row(corrected, 'mil-3')).toMatchObject({ realizadas: 1, pontosRealizados: 1, pontosReservados: 0, totalPontos: 1 });
    expect(row(data, 'mil-3').pontosReservados).toBe(1);
  });

  it('exige escala definida e término do serviço para registrar execução de ACO', () => {
    const data = seed();
    expect(() => recordAcoExecution(data, 'ins-op-8-mil-1', 'realizada', now)).toThrow('após o término');
    expect(() => recordAcoExecution(data, 'ins-op-h2-mil-3', 'realizada', now)).toThrow('militar escalado');
    const daily = finalizeSelection(data, 'op-7', ['mil-6']);
    expect(() => recordAcoExecution(daily, 'ins-op-7-mil-6', 'realizada', new Date('2026-12-01T00:00:00Z'))).toThrow('ACO com escala definida');
  });
});

describe('ordem sugerida e decisão de seleção', () => {
  it('demonstra a ordem do Júri com deslocamento realizado, estreante e inscrito já atendido', () => {
    const data = seed();
    const priority = getAcoPriority(data, 'demo-juri-rodizio', now);
    expect(priority.map(({ militarId, posicao, disputa }) => [
      data.militares.find(({ id }) => id === militarId)?.nome, posicao, disputa,
    ])).toEqual([
      ['Lívia Rocha', 1, { vagasDisputadas: 0, creditos: 2 }],
      ['Rafael Gomes', 2, { vagasDisputadas: 0, creditos: 0 }],
      ['André Lima', 3, { vagasDisputadas: 1, creditos: 1 }],
    ]);
    expect(row(data, 'demo-juri-rodizio-rafael', 'all').historico).toEqual([]);
  });

  it('ordena a fila disputada por vagas recebidas e usa apenas créditos confirmados no desempate', () => {
    const data = seed();
    const past = data.oportunidades.find((op) => op.id === 'op-h1')!;
    const future = data.oportunidades.find((op) => op.id === 'op-8')!;
    past.deslocamentoAco = { idaMinutos: 90, voltaMinutos: 30 };
    future.filaAco = 'disputada';
    data.inscricoes = data.inscricoes.filter((entry) => entry.id !== 'ins-op-8-mil-1');
    const enrolled = ['mil-1', 'mil-2', 'mil-8'].reduce((state, militarId) => register(state, 'op-4', militarId), data);
    const ranking = getAcoPriority(enrolled, 'op-4', now);

    expect(ranking.map(({ militarId, disputa, posicao }) => [militarId, disputa, posicao])).toEqual([
      ['mil-1', { vagasDisputadas: 0, creditos: 3 }, 1],
      ['mil-5', { vagasDisputadas: 0, creditos: 0 }, 2],
      ['mil-8', { vagasDisputadas: 0, creditos: 0 }, 2],
      ['mil-2', { vagasDisputadas: 1, creditos: 1 }, 4],
    ]);
    expect(() => finalizeSelection(enrolled, 'op-4', ['mil-8'], { now })).toThrow('justificativa');
    const selected = finalizeSelection(enrolled, 'op-4', ['mil-1'], { now });
    expect(selected.oportunidades.find((op) => op.id === 'op-4')?.decisaoAco?.prioridade).toEqual(ranking);
    expect(row(selected, 'mil-1').disputa).toEqual({ vagasDisputadas: 1, creditos: 3 });

    const afterReturn = new Date('2026-11-09T00:30:00Z');
    expect(() => recordAcoExecution(selected, 'ins-op-4-mil-1', 'realizada', new Date('2026-11-08T23:00:00Z'))).toThrow('deslocamento');
    const completed = recordAcoExecution(selected, 'ins-op-4-mil-1', 'realizada', afterReturn);
    expect(getAcoReport(completed, '90d', afterReturn).rows.find(({ militar }) => militar.id === 'mil-1')?.disputa)
      .toEqual({ vagasDisputadas: 1, creditos: 4 });

    const corrected = recordAcoExecution(completed, 'ins-op-4-mil-1', 'nao-realizada', afterReturn);
    expect(getAcoReport(corrected, '90d', afterReturn).rows.find(({ militar }) => militar.id === 'mil-1')?.disputa)
      .toEqual({ vagasDisputadas: 0, creditos: 3 });
  });

  it('ordena por pontos, depois pela realização mais antiga e preserva empates reais', () => {
    const priority = getAcoPriority(seed(), 'op-1', now);
    expect(priority.map(({ militarId, totalPontos, posicao }) => [militarId, totalPontos, posicao])).toEqual([
      ['mil-3', 2, 1], ['mil-2', 3, 2], ['mil-1', 3, 3], ['mil-4', 3, 3],
    ]);
    expect(needsAcoJustification(priority, ['mil-3', 'mil-2'])).toBe(false);
    expect(needsAcoJustification(priority, ['mil-3', 'mil-2', 'mil-1'])).toBe(true);
    expect(needsAcoJustification(priority, priority.map(({ militarId }) => militarId))).toBe(false);
    expect(needsAcoJustification(priority, [])).toBe(false);
  });

  it('prioriza quem nunca cumpriu ACO diante de quem tem a mesma pontuação e histórico mais antigo', () => {
    const data = register(seed(), 'op-2', 'mil-8');
    expect(getAcoPriority(data, 'op-2', now).slice(0, 2).map(({ militarId, totalPontos, posicao }) => [militarId, totalPontos, posicao]))
      .toEqual([['mil-8', 0, 1], ['mil-5', 0, 2]]);
  });

  it('não sugere candidatos com outra escala no mesmo horário', () => {
    const data = seed();
    const existing = data.oportunidades.find((op) => op.id === 'op-8')!;
    data.oportunidades = data.oportunidades.map((op) => op.id === 'op-1'
      ? { ...op, inicio: existing.inicio, fim: endFromDuration(existing.inicio, 12) }
      : op);

    expect(getAcoPriority(data, 'op-1', now).map(({ militarId }) => militarId)).toEqual(['mil-3', 'mil-4']);
    expect(() => finalizeSelection(data, 'op-1', ['mil-1'], { now, justificativa: 'Não pode ignorar conflito.' })).toThrow('já está escalado');
  });

  it('exige justificativa de desvio e preserva o retrato da fila quando o histórico muda', () => {
    const data = seed();
    const selected = ['mil-3', 'mil-1'];
    expect(() => finalizeSelection(data, 'op-1', selected, { now, justificativa: '  ' })).toThrow('justificativa');
    expect(data.oportunidades.find((op) => op.id === 'op-1')?.situacao).toBe('aberta');

    const updated = finalizeSelection(data, 'op-1', selected, { now, justificativa: '  Composição da equipe.  ' });
    const savedDecision = updated.oportunidades.find((op) => op.id === 'op-1')?.decisaoAco;
    expect(savedDecision).toEqual({ registradoEm: now.toISOString(), prioridade: getAcoPriority(data, 'op-1', now), selecionados: selected, justificativa: 'Composição da equipe.' });
    const later = recordAcoExecution(updated, 'ins-op-h3-mil-3', 'nao-realizada', now);
    expect(later.oportunidades.find((op) => op.id === 'op-1')?.decisaoAco).toEqual(savedDecision);
    expect(row(later, 'mil-3').totalPontos).toBe(3);
  });
});
