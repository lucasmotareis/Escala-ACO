import { describe, expect, it } from 'vitest';
import {
  createSeed, dateKey, DEMO_MILITAR_ID, endFromDuration, finalizeSelection,
  formatTime, getCommitmentPeriod, getConflicts, overlaps, register, validateOpportunity, withdraw,
  type AppData, type Oportunidade,
} from './domain';

const now = new Date('2026-11-06T12:00:00-03:00');
const seed = () => createSeed(now);
const opportunity = (data: AppData, id: string) => data.oportunidades.find((item) => item.id === id)!;

describe('datas e duração no Tocantins', () => {
  it('calcula ACO de 12h atravessando a meia-noite', () => {
    expect(endFromDuration('2026-11-07T18:00:00-03:00', 12)).toBe('2026-11-08T06:00:00-03:00');
  });

  it('calcula ACO de 6h atravessando o ano', () => {
    expect(endFromDuration('2026-12-31T22:00:00-03:00', 6)).toBe('2027-01-01T04:00:00-03:00');
  });

  it('formata a data local, mesmo quando UTC já está no dia seguinte', () => {
    expect(dateKey('2026-11-08T01:30:00Z')).toBe('2026-11-07');
    expect(formatTime('2026-11-08T01:30:00Z')).toBe('22:30');
    expect(formatTime('2026-11-08T03:00:00Z')).toBe('00:00');
  });

  it('rejeita datas impossíveis e strings sem fuso', () => {
    expect(() => endFromDuration('2026-02-30T18:00:00-03:00', 6)).toThrow('data');
    expect(() => endFromDuration('2026-11-07T18:00', 6)).toThrow('data');
  });

  it('permite horários adjacentes, mas detecta sobreposição noturna', () => {
    expect(overlaps('2026-11-07T18:00:00-03:00', '2026-11-08T06:00:00-03:00', '2026-11-08T06:00:00-03:00', '2026-11-08T12:00:00-03:00')).toBe(false);
    expect(overlaps('2026-11-07T18:00:00-03:00', '2026-11-08T06:00:00-03:00', '2026-11-08T05:59:00-03:00', '2026-11-08T12:00:00-03:00')).toBe(true);
  });
});

describe('inscrições', () => {
  it('aceita mais candidatos que vagas e múltiplas alternativas sobrepostas', () => {
    const initial = seed();
    const updated = register(initial, 'op-2', DEMO_MILITAR_ID);
    expect(updated.inscricoes.filter((item) => item.oportunidadeId === 'op-2')).toHaveLength(4);
    expect(getConflicts(updated, opportunity(updated, 'op-2'), DEMO_MILITAR_ID).map((item) => item.id)).toEqual(['op-1']);
    expect(getConflicts(updated, opportunity(updated, 'op-2'), DEMO_MILITAR_ID, true)).toEqual([]);
    expect(initial.inscricoes.filter((item) => item.oportunidadeId === 'op-2')).toHaveLength(3);
  });

  it('rejeita inscrição duplicada, militar inexistente e escala encerrada', () => {
    const data = seed();
    expect(() => register(data, 'op-1', DEMO_MILITAR_ID)).toThrow('já está inscrito');
    expect(() => register(data, 'op-2', 'inexistente')).toThrow('não foi encontrado');
    expect(() => register(data, 'op-8', 'mil-4')).toThrow('encerradas');
  });

  it('cancela inscrição pendente e permite nova inscrição', () => {
    const data = seed();
    const updated = withdraw(data, 'op-1', DEMO_MILITAR_ID);
    expect(updated.inscricoes.some((item) => item.oportunidadeId === 'op-1' && item.militarId === DEMO_MILITAR_ID)).toBe(false);
    expect(register(updated, 'op-1', DEMO_MILITAR_ID).inscricoes).toHaveLength(data.inscricoes.length);
    expect(data.inscricoes).toHaveLength(updated.inscricoes.length + 1);
  });

  it('não permite cancelar inscrição após a escala definida', () => {
    expect(() => withdraw(seed(), 'op-8', DEMO_MILITAR_ID)).toThrow('escala já foi definida');
    expect(() => withdraw(seed(), 'op-8', 'mil-3')).toThrow('escala já foi definida');
  });
});

describe('seleção do gestor', () => {
  it('define a escala e comunica o resultado a todos os inscritos', () => {
    const data = seed();
    const updated = finalizeSelection(data, 'op-1', ['mil-1', 'mil-3'], { justificativa: 'Composição da equipe.', now });
    expect(opportunity(updated, 'op-1').situacao).toBe('definida');
    expect(updated.inscricoes.filter((item) => item.oportunidadeId === 'op-1').map((item) => [item.militarId, item.status])).toEqual([
      ['mil-1', 'escalado'], ['mil-2', 'nao-selecionado'], ['mil-3', 'escalado'], ['mil-4', 'nao-selecionado'],
    ]);
    expect(opportunity(data, 'op-1').situacao).toBe('aberta');
  });

  it('rejeita excesso de vagas, duplicatas e não inscritos', () => {
    const data = seed();
    expect(() => finalizeSelection(data, 'op-1', ['mil-1', 'mil-2', 'mil-3'])).toThrow('no máximo 2');
    expect(() => finalizeSelection(data, 'op-1', ['mil-1', 'mil-1'])).toThrow('duas vagas');
    expect(() => finalizeSelection(data, 'op-1', ['mil-8'])).toThrow('inscrição pendente');
    expect(() => finalizeSelection(data, 'op-8', ['mil-1'])).toThrow('já foi definida');
  });

  it('permite encerrar sem militares após confirmação da interface', () => {
    const updated = finalizeSelection(seed(), 'op-1', []);
    expect(opportunity(updated, 'op-1').situacao).toBe('definida');
    expect(updated.inscricoes.filter((item) => item.oportunidadeId === 'op-1').every((item) => item.status === 'nao-selecionado')).toBe(true);
  });

  it('bloqueia escala com conflito entre ACO e diária sem alterar os dados', () => {
    let data = seed();
    const aco = opportunity(data, 'op-8');
    data = {
      ...data,
      oportunidades: data.oportunidades.map((item) => item.id === 'op-7' ? { ...item, inicio: aco.inicio, fim: aco.fim } : item),
    };
    data = register(data, 'op-7', DEMO_MILITAR_ID);
    const original = JSON.stringify(data);
    expect(() => finalizeSelection(data, 'op-7', ['mil-6', DEMO_MILITAR_ID])).toThrow('já está escalado');
    expect(JSON.stringify(data)).toBe(original);
  });

  it('ignora candidaturas não selecionadas ao procurar conflitos', () => {
    const data = seed();
    const op = { ...opportunity(data, 'op-8'), id: 'outro' };
    expect(getConflicts(data, op, 'mil-3')).toEqual([]);
    expect(getConflicts(data, op, DEMO_MILITAR_ID, true).map((item) => item.id)).toEqual(['op-8']);
  });

  it('bloqueia conflito causado pela volta da ACO mesmo após o turno e a virada do dia', () => {
    const data = seed();
    const aco = opportunity(data, 'op-8');
    Object.assign(aco, {
      inicio: '2026-11-12T17:30:00-03:00', fim: '2026-11-12T23:30:00-03:00',
      deslocamentoAco: { idaMinutos: 75, voltaMinutos: 90 },
    });
    const daily = opportunity(data, 'op-7');
    Object.assign(daily, { inicio: '2026-11-13T00:30:00-03:00', fim: '2026-11-13T06:30:00-03:00' });
    const enrolled = register(data, daily.id, DEMO_MILITAR_ID);

    expect(getCommitmentPeriod(aco)).toEqual({ inicio: '2026-11-12T16:15:00-03:00', fim: '2026-11-13T01:00:00-03:00' });
    expect(getConflicts(enrolled, daily, DEMO_MILITAR_ID, true)).toEqual([aco]);
    expect(getConflicts(enrolled, aco, DEMO_MILITAR_ID)).toContain(daily);
    expect(() => finalizeSelection(enrolled, daily.id, [DEMO_MILITAR_ID])).toThrow('já está escalado');
    expect(getConflicts(enrolled, { ...daily, inicio: '2026-11-13T01:00:00-03:00' }, DEMO_MILITAR_ID, true)).toEqual([]);
  });
});

describe('cadastro e exemplos', () => {
  it('gera oportunidades válidas, com ACO 6h/12h e diária', () => {
    const data = seed();
    expect(data.militares).toHaveLength(11);
    const upcoming = data.oportunidades.filter((item) => Date.parse(item.inicio) > now.getTime());
    expect(upcoming).toHaveLength(10);
    expect(data.oportunidades.flatMap(validateOpportunity)).toEqual([]);
    expect(new Set(data.oportunidades.filter((item) => item.modalidade === 'ACO').map((item) => item.duracaoHoras))).toEqual(new Set([6, 12]));
    const selected = data.inscricoes.filter((item) => item.militarId === DEMO_MILITAR_ID && item.status === 'escalado' &&
      upcoming.some((op) => op.id === item.oportunidadeId));
    expect(selected).toHaveLength(1);
    expect(getConflicts(data, opportunity(data, selected[0].oportunidadeId), DEMO_MILITAR_ID, true)).toEqual([]);
  });

  it('valida duração da ACO, campos obrigatórios e vagas inteiras', () => {
    const op: Oportunidade = { ...opportunity(seed(), 'op-1'), title: ' ', local: '', municipio: '', vagas: 1.5, duracaoHoras: 6 };
    expect(validateOpportunity(op)).toEqual(expect.arrayContaining([
      'Informe o nome da atividade.', 'Informe o município.', 'Informe o local de apresentação.',
      'Informe uma quantidade inteira de vagas, maior que zero.',
      'O horário de término deve corresponder à duração da ACO.',
    ]));
  });

  it('valida diária por quantidade e intervalo, sem obrigar duração de ACO', () => {
    const op = opportunity(seed(), 'op-7');
    expect(validateOpportunity({ ...op, quantidadeDiarias: 0 })).toContain('Informe uma quantidade de diárias maior que zero.');
    expect(validateOpportunity({ ...op, fim: op.inicio })).toContain('O término deve ser posterior ao início.');
    expect(validateOpportunity({ ...op, quantidadeDiarias: 0.5 })).toEqual([]);
  });

  it('permite deslocamento nas duas filas e exige minutos inteiros com pelo menos um trajeto', () => {
    const op = opportunity(seed(), 'op-4');
    expect(validateOpportunity({ ...op, filaAco: 'comum' })).toEqual([]);
    expect(validateOpportunity({ ...op, deslocamentoAco: { idaMinutos: 0, voltaMinutos: 0 } })).toContainEqual(expect.stringContaining('trajeto maior que zero'));
    expect(validateOpportunity({ ...op, deslocamentoAco: { idaMinutos: 30, voltaMinutos: 0.5 } })).toContainEqual(expect.stringContaining('minutos inteiros'));
    expect(validateOpportunity({ ...op, deslocamentoAco: { idaMinutos: 0, voltaMinutos: 45 } })).toEqual([]);
  });
});
