import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSeed, DEMO_MILITAR_ID, finalizeSelection, getAcoReport, recordAcoExecution } from './domain';
import { persistData, readData, STORAGE_KEY } from './storage';

describe('persistência da demonstração', () => {
  let raw: string | null;
  const getItem = vi.fn<(key: string) => string | null>();
  const setItem = vi.fn<(key: string, value: string) => void>();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-06T12:00:00-03:00'));
    raw = null;
    getItem.mockReset().mockImplementation(() => raw);
    setItem.mockReset().mockImplementation((_key, value) => { raw = value; });
    vi.stubGlobal('localStorage', { getItem, setItem });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('inicia com exemplos sem aviso quando ainda não existem dados salvos', () => {
    expect(readData()).toEqual({ data: createSeed(), warning: '' });
    expect(getItem).toHaveBeenCalledWith(STORAGE_KEY);
  });

  it('preserva inscrições, decisão de rodízio e execução após salvar e recarregar', () => {
    const finalized = finalizeSelection(createSeed(), 'op-1', ['mil-1', 'mil-3'], { justificativa: 'Composição da equipe.' });
    const completed = recordAcoExecution(finalized, 'ins-op-h3-mil-3', 'realizada');
    expect(persistData(completed)).toBe(true);
    expect(setItem).toHaveBeenCalledWith(STORAGE_KEY, JSON.stringify(completed));
    const restored = readData();
    expect(restored.warning).toBe('');
    expect(restored.data).toEqual(completed);
    expect(restored.data.oportunidades.find((item) => item.id === 'op-1')?.situacao).toBe('definida');
    expect(restored.data.inscricoes.filter((item) => item.oportunidadeId === 'op-1' && item.status === 'escalado').map((item) => item.militarId)).toEqual(['mil-1', 'mil-3']);
  });

  it('preserva dados v1 anteriores e não supõe que escalas antigas foram realizadas', () => {
    const legacy = createSeed();
    legacy.inscricoes.forEach((entry) => { delete entry.execucao; });
    legacy.oportunidades.forEach((op) => { delete op.filaAco; delete op.deslocamentoAco; });
    raw = JSON.stringify(legacy);

    const restored = readData();
    expect(restored.warning).toBe('');
    expect(restored.data).toEqual(legacy);
    const ownRow = getAcoReport(restored.data, '90d').rows.find(({ militar }) => militar.id === DEMO_MILITAR_ID);
    expect(ownRow).toMatchObject({ realizadas: 0, pontosRealizados: 0, pontosReservados: 3 });
    expect(ownRow?.historico.every((entry) => entry.status === 'a-confirmar')).toBe(true);
    expect(ownRow?.disputa).toEqual({ vagasDisputadas: 0, creditos: 0 });
  });

  it('restaura fila disputada, deslocamento e critérios usados na seleção', () => {
    const finalized = finalizeSelection(createSeed(), 'op-4', ['mil-5']);
    expect(persistData(finalized)).toBe(true);
    const restored = readData();
    expect(restored.warning).toBe('');
    expect(restored.data.oportunidades.find((op) => op.id === 'op-4')).toMatchObject({
      filaAco: 'disputada',
      deslocamentoAco: { idaMinutos: 120, voltaMinutos: 120 },
      decisaoAco: { prioridade: [{ militarId: 'mil-5', disputa: { vagasDisputadas: 0, creditos: 0 } }] },
    });
  });

  it('acrescenta o exemplo de Júri uma vez aos dados salvos e preserva as escolhas anteriores', () => {
    const saved = finalizeSelection(createSeed(), 'op-1', []);
    const examplePrefix = 'demo-juri-rodizio';
    const legacy = {
      ...saved,
      militares: saved.militares.filter(({ id }) => !id.startsWith(examplePrefix)),
      oportunidades: saved.oportunidades.filter(({ id }) => !id.startsWith(examplePrefix)),
      inscricoes: saved.inscricoes.filter(({ oportunidadeId }) => !oportunidadeId.startsWith(examplePrefix)),
    };
    expect(persistData(legacy)).toBe(true);
    const restored = readData();
    expect(restored).toEqual({ data: saved, warning: '' });
    expect(persistData(restored.data)).toBe(true);
    expect(readData().data).toEqual(saved);
  });

  it('recupera os exemplos e avisa quando o JSON está corrompido', () => {
    raw = '{dados incompletos';
    const restored = readData();
    expect(restored.data).toEqual(createSeed());
    expect(restored.warning).toContain('Não foi possível recuperar');
  });

  it('rejeita nome numérico antes que o perfil tente renderizá-lo', () => {
    const invalid = createSeed();
    invalid.militares[0].nome = 123 as unknown as string;
    raw = JSON.stringify(invalid);
    const restored = readData();
    expect(restored.data).toEqual(createSeed());
    expect(restored.warning).toContain('Não foi possível recuperar');
  });

  it('recupera os exemplos quando falta o militar de demonstração', () => {
    const invalid = createSeed();
    invalid.militares = invalid.militares.filter((item) => item.id !== DEMO_MILITAR_ID);
    invalid.inscricoes = invalid.inscricoes.filter((item) => item.militarId !== DEMO_MILITAR_ID);
    raw = JSON.stringify(invalid);
    const restored = readData();
    expect(restored.data).toEqual(createSeed());
    expect(restored.warning).toContain('Não foi possível recuperar');
  });

  it('retorna false quando o navegador bloqueia a gravação', () => {
    setItem.mockImplementation(() => { throw new Error('QuotaExceededError'); });
    const data = createSeed();
    const before = JSON.stringify(data);
    expect(persistData(data)).toBe(false);
    expect(JSON.stringify(data)).toBe(before);
  });

  it('mantém a demonstração utilizável se a leitura do navegador falhar', () => {
    getItem.mockImplementation(() => { throw new Error('SecurityError'); });
    const restored = readData();
    expect(restored.data).toEqual(createSeed());
    expect(restored.warning).toContain('Não foi possível recuperar');
  });
});
