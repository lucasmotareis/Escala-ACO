import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import * as stylex from '@stylexjs/stylex';
import { AlertTriangle, ArrowLeft, ArrowRight, CalendarDays, Check, CheckCircle2, ClipboardCheck, ClipboardList, Clock3, Download, Eye, Image as ImageIcon, MapPin, Plus, Search, ShieldCheck, Trash2, Users, X } from 'lucide-react';
import type { AcoExecutionStatus, AcoPriorityCandidate, AcoQueue, AppData, Inscricao, Militar, Oportunidade } from './domain';
import {
  ACO_QUEUE_LABELS, ACO_TRAVEL_CREDIT_MINUTES, dateKey, endFromDuration, finalizeSelection, formatDay,
  formatMinutes, formatTime, getAcoPriority, getAcoTravelMinutes, getCommitmentPeriod, getConflicts,
  needsAcoJustification, recordAcoExecution, validateOpportunity,
} from './domain';
import { Badge, Button, Checkbox, EmptyState, Field, Input, Modal, Notice, Select, Textarea } from './ui';
import { styles as s } from './manager.stylex';
import { AcoPdfExport } from './AcoPdfExport';
import { EventCover, EventImagePicker } from './EventImage';
import { getOpportunityImage, opportunityImageId, type EventImage, type EventImageLibrary } from './event-images';

type Props = {
  data: AppData; imageLibrary: EventImageLibrary; onChange: (data: AppData, message: string) => void;
  onNotify: (message: string) => void; createRequested: number;
};
type DateRow = { id: string; date: string; start: string; duration: '6' | '12'; capacity: string };
type Draft = {
  title: string; city: string; location: string; instructions: string; type: 'ACO' | 'DIARIA';
  imagemId: string | null;
  queue: AcoQueue; travel: boolean; outboundMinutes: string; returnMinutes: string; dates: DateRow[];
  startDate: string; startTime: string; endDate: string; endTime: string; quantity: string; capacity: string;
};
type Stage = 'edit' | 'review' | 'discard';

const makeId = () => crypto.randomUUID();
const localISO = (day: string, time: string) => `${day}T${time}:00-03:00`;
const plural = (count: number, one: string, many: string) => `${count.toLocaleString('pt-BR')} ${count === 1 ? one : many}`;
const paymentLabel = (op: Oportunidade) => op.modalidade === 'ACO' ? `ACO · ${op.duracaoHoras}h` : plural(op.quantidadeDiarias ?? 0, 'diária', 'diárias');
const militaryName = (militar: Militar) => `${militar.graduacao} ${militar.nome}`;
const calendarDate = (iso: string) => dateKey(iso).split('-').reverse().join('/');
const canRecordExecution = (op: Oportunidade, now: Date) =>
  op.modalidade === 'ACO' && op.situacao === 'definida' && Date.parse(getCommitmentPeriod(op).fim) <= now.getTime();

type Applicant = { inscription: Inscricao; militar: Militar };

const executionLabels = {
  realizada: 'Realizada',
  'nao-realizada': 'Não realizada',
  'a-confirmar': 'A confirmar',
} as const;

function PrioritySummary({ candidate, tied }: { candidate: AcoPriorityCandidate; tied: boolean }) {
  return <>
    <div {...stylex.props(s.line)}>
      <Badge tone="blue">{candidate.posicao}ª prioridade{tied ? ' · Empate' : ''}</Badge>
      {candidate.disputa
        ? <strong {...stylex.props(s.priorityPoints)}>
          {plural(candidate.disputa.vagasDisputadas, 'vaga disputada', 'vagas disputadas')} · {plural(candidate.disputa.creditos, 'crédito', 'créditos')}
        </strong>
        : <strong {...stylex.props(s.priorityPoints)}>{plural(candidate.totalPontos, 'ponto', 'pontos')}</strong>}
    </div>
    {!candidate.disputa && <>
      <span {...stylex.props(s.small)}>{plural(candidate.pontosRealizados, 'ponto realizado', 'pontos realizados')} + {plural(candidate.pontosReservados, 'ponto reservado', 'pontos reservados')}</span>
      <span {...stylex.props(s.small)}>
        {candidate.ultimaRealizacao ? `Última ACO realizada em ${calendarDate(candidate.ultimaRealizacao)}` : 'Sem ACO realizada no histórico'}
      </span>
    </>}
  </>;
}

function getTiedPositions(priority: AcoPriorityCandidate[]) {
  const seen = new Set<number>();
  const tied = new Set<number>();
  for (const candidate of priority) {
    if (seen.has(candidate.posicao)) tied.add(candidate.posicao);
    seen.add(candidate.posicao);
  }
  return tied;
}

function AcoDecisionHistory({ decision, militares }: { decision: NonNullable<Oportunidade['decisaoAco']>; militares: Militar[] }) {
  const selected = new Set(decision.selecionados);
  const tied = getTiedPositions(decision.prioridade);
  return <section {...stylex.props(s.section)} aria-label="Registro da decisão">
    <div>
      <h3 {...stylex.props(s.sectionTitle)}><ClipboardList size={16} />Registro da decisão</h3>
      <p {...stylex.props(s.small)}>Ordem e critérios registrados em {calendarDate(decision.registradoEm)}, às {formatTime(decision.registradoEm)}.</p>
    </div>
    {decision.justificativa && <div {...stylex.props(s.reviewCard)}>
      <h4 {...stylex.props(s.sectionTitle)}>Justificativa</h4>
      <p {...stylex.props(s.reviewText)}>{decision.justificativa}</p>
    </div>}
    {decision.prioridade.length ? <ol {...stylex.props(s.applicantList, s.priorityList)}>
      {decision.prioridade.map((candidate) => {
        const militar = militares.find((person) => person.id === candidate.militarId);
        return <li key={candidate.militarId} {...stylex.props(s.applicant)}>
          <div {...stylex.props(s.applicantContent)}>
            <span {...stylex.props(s.applicantName)}>{militar ? militaryName(militar) : 'Militar'}</span>
            <PrioritySummary candidate={candidate} tied={tied.has(candidate.posicao)} />
            <Badge tone={selected.has(candidate.militarId) ? 'green' : 'neutral'}>
              {selected.has(candidate.militarId) ? 'Selecionado' : 'Não selecionado'}
            </Badge>
          </div>
        </li>;
      })}
    </ol> : <p {...stylex.props(s.small)}>Não havia candidatos elegíveis quando a escala foi definida.</p>}
  </section>;
}

function AcoExecution({ applicants, available, onRecord }: {
  applicants: Applicant[];
  available: boolean;
  onRecord: (inscriptionId: string, status: AcoExecutionStatus) => void;
}) {
  if (!applicants.length) return null;

  return <section {...stylex.props(s.section)} aria-label="Execução da ACO">
    <div>
      <h3 {...stylex.props(s.sectionTitle)}><ClipboardCheck size={16} />Execução da ACO</h3>
      <p {...stylex.props(s.small)}>{available
        ? 'Registre o resultado de cada militar escalado. O rodízio é atualizado imediatamente.'
        : 'O registro de execução fica disponível após o turno, incluindo o retorno previsto quando houver deslocamento.'}</p>
    </div>
    <div {...stylex.props(s.applicantList)}>
      {applicants.map(({ inscription, militar }) => {
        const execution = inscription.execucao;
        const name = militaryName(militar);
        return <div key={inscription.id} {...stylex.props(s.applicant, s.executionRow)}>
          <div {...stylex.props(s.line)}>
            <span {...stylex.props(s.applicantName)}>{name}</span>
            <Badge tone={execution?.status === 'realizada' ? 'green' : execution ? 'neutral' : 'amber'}>
              {executionLabels[execution?.status ?? 'a-confirmar']}
            </Badge>
          </div>
          {execution && <span {...stylex.props(s.small)}>Registro atualizado em {calendarDate(execution.registradoEm)}, às {formatTime(execution.registradoEm)}.</span>}
          {available && <div role="group" aria-label={`Registrar execução de ${name}`} {...stylex.props(s.line)}>
            <Button
              compact
              variant={execution?.status === 'realizada' ? 'primary' : 'secondary'}
              aria-pressed={execution?.status === 'realizada'}
              onClick={() => execution?.status !== 'realizada' && onRecord(inscription.id, 'realizada')}
            >Realizada</Button>
            <Button
              compact
              variant={execution?.status === 'nao-realizada' ? 'primary' : 'secondary'}
              aria-pressed={execution?.status === 'nao-realizada'}
              onClick={() => execution?.status !== 'nao-realizada' && onRecord(inscription.id, 'nao-realizada')}
            >Não realizada</Button>
          </div>}
        </div>;
      })}
    </div>
  </section>;
}

function initialDraft(): Draft {
  return {
    title: '', city: '', location: '', instructions: '', imagemId: null, type: 'ACO', queue: 'comum', travel: false,
    outboundMinutes: '', returnMinutes: '', dates: [{ id: makeId(), date: '', start: '07:00', duration: '6', capacity: '4' }],
    startDate: '', startTime: '07:00', endDate: '', endTime: '19:00', quantity: '1', capacity: '4',
  };
}

function buildOpportunities(draft: Draft): Oportunidade[] {
  const common = {
    title: draft.title.trim(), municipio: draft.city.trim(), local: draft.location.trim(),
    orientacoes: draft.instructions.trim(), imagemId: draft.imagemId, situacao: 'aberta' as const,
  };
  if (draft.type === 'DIARIA') {
    return [{ ...common, id: 'draft-daily', modalidade: 'DIARIA', inicio: localISO(draft.startDate, draft.startTime), fim: localISO(draft.endDate, draft.endTime), quantidadeDiarias: Number(draft.quantity), vagas: Number(draft.capacity) }];
  }
  const deslocamentoAco = draft.travel ? {
    idaMinutos: draft.outboundMinutes ? Number(draft.outboundMinutes) : NaN,
    voltaMinutos: draft.returnMinutes ? Number(draft.returnMinutes) : NaN,
  } : undefined;
  return draft.dates.map((row) => {
    const inicio = localISO(row.date, row.start);
    let fim = '';
    try { fim = endFromDuration(inicio, Number(row.duration) as 6 | 12); } catch { /* The validation summary explains incomplete dates. */ }
    return {
      ...common, id: row.id, modalidade: 'ACO', inicio, fim, duracaoHoras: Number(row.duration) as 6 | 12,
      vagas: Number(row.capacity), filaAco: draft.queue, ...(deslocamentoAco ? { deslocamentoAco } : {}),
    };
  });
}

function ScheduleSummary({ opportunity, image }: { opportunity: Oportunidade; image?: EventImage }) {
  const differentDay = dateKey(opportunity.inicio) !== dateKey(opportunity.fim);
  const travel = opportunity.deslocamentoAco;
  const period = getCommitmentPeriod(opportunity);
  return <div {...stylex.props(s.reviewCard)}>
    <div {...stylex.props(s.line)}>
      <Badge tone={opportunity.modalidade === 'ACO' ? 'blue' : 'amber'}>{paymentLabel(opportunity)}</Badge>
      {opportunity.modalidade === 'ACO' && <Badge tone={opportunity.filaAco === 'disputada' ? 'amber' : 'neutral'}>{ACO_QUEUE_LABELS[opportunity.filaAco ?? 'comum']}</Badge>}
      {travel && <Badge>Com deslocamento</Badge>}
      <span {...stylex.props(s.small)}>{plural(opportunity.vagas, 'vaga', 'vagas')}</span>
    </div>
    <h3 {...stylex.props(s.reviewHeading)}>{opportunity.title}</h3>
    <p {...stylex.props(s.location)}><MapPin size={15} {...stylex.props(s.flexIcon)} />{opportunity.local} · {opportunity.municipio}</p>
    <div {...stylex.props(s.reviewMeta)}><span><CalendarDays size={15} /> {formatDay(opportunity.inicio)}{differentDay ? ` a ${formatDay(opportunity.fim)}` : ''}</span><span><Clock3 size={15} /> {formatTime(opportunity.inicio)} às {formatTime(opportunity.fim)}{differentDay && opportunity.modalidade === 'ACO' ? ' do dia seguinte' : ''}</span></div>
    {travel && <p {...stylex.props(s.small)}>
      Apresentação em {formatDay(period.inicio)} às {formatTime(period.inicio)} · Retorno previsto em {formatDay(period.fim)} às {formatTime(period.fim)} · {formatMinutes(getAcoTravelMinutes(opportunity))} de trajeto
    </p>}
    {opportunity.orientacoes && <p {...stylex.props(s.reviewText)}>{opportunity.orientacoes}</p>}
    <EventCover image={image} compact />
  </div>;
}

export default function Manager({ data, imageLibrary, onChange, onNotify, createRequested }: Props) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [city, setCity] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(initialDraft);
  const initialDraftJson = useRef(JSON.stringify(draft));
  const [stage, setStage] = useState<Stage>('edit');
  const resumeStage = useRef<Stage>('edit');
  const [errors, setErrors] = useState<string[]>([]);
  const [attempted, setAttempted] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const lastCreateRequest = useRef(createRequested);
  const [selectionId, setSelectionId] = useState<string | null>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageEdit, setImageEdit] = useState<{ imagemId: string | null } | null>(null);
  const [showPdfExport, setShowPdfExport] = useState(false);
  const returnFocusToPdfButton = useRef(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmSelection, setConfirmSelection] = useState(false);
  const [selectionError, setSelectionError] = useState('');
  const [justification, setJustification] = useState('');
  const selectionReviewRef = useRef<HTMLDivElement>(null);

  const openCreate = () => {
    const next = initialDraft();
    setDraft(next);
    initialDraftJson.current = JSON.stringify(next);
    setErrors([]);
    setAttempted(false);
    setStage('edit');
    setFormOpen(true);
  };

  useEffect(() => {
    if (createRequested > lastCreateRequest.current) {
      lastCreateRequest.current = createRequested;
      openCreate();
    }
  }, [createRequested]);

  useEffect(() => {
    if (errors.length) errorRef.current?.focus();
  }, [errors]);

  useEffect(() => {
    if (confirmSelection && selectionId) selectionReviewRef.current?.focus();
  }, [confirmSelection, selectionId]);

  useEffect(() => {
    if (!showPdfExport && returnFocusToPdfButton.current) {
      returnFocusToPdfButton.current = false;
      document.getElementById('open-aco-pdf-export')?.focus();
    }
  }, [showPdfExport]);

  const draftIsDirty = JSON.stringify(draft) !== initialDraftJson.current;
  useEffect(() => {
    if (!formOpen || !draftIsDirty) return;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warnBeforeLeaving);
    return () => window.removeEventListener('beforeunload', warnBeforeLeaving);
  }, [formOpen, draftIsDirty]);

  const patchDraft = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const patchDate = (id: string, key: keyof Omit<DateRow, 'id'>, value: string) => setDraft((current) => ({ ...current, dates: current.dates.map((row) => row.id === id ? { ...row, [key]: value } : row) }));
  const requestCloseForm = () => {
    if (JSON.stringify(draft) !== initialDraftJson.current) {
      if (stage !== 'discard') resumeStage.current = stage;
      setStage('discard');
    } else setFormOpen(false);
  };
  const reviewDraft = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (imageBusy) return;
    setAttempted(true);
    if (!formRef.current?.reportValidity()) return;
    const opportunities = buildOpportunities(draft);
    const validation = opportunities.flatMap((op, index) => validateOpportunity(op).map((message) => opportunities.length > 1 ? `Dia ${index + 1}: ${message}` : message));
    const occurrences = opportunities.map((op) => `${op.inicio}/${op.fim}`);
    if (new Set(occurrences).size !== occurrences.length) validation.push('Há dias com o mesmo horário. Remova a ocorrência repetida antes de publicar.');
    setErrors(validation);
    if (!validation.length) setStage('review');
  };
  const publish = () => {
    const opportunities = buildOpportunities(draft).map((op) => ({ ...op, id: `op-${makeId()}` }));
    const validation = opportunities.flatMap(validateOpportunity);
    if (validation.length) { setErrors(validation); setStage('edit'); return; }
    onChange({ ...data, oportunidades: [...data.oportunidades, ...opportunities] }, opportunities.length === 1 ? 'Escala publicada. Os militares já podem se inscrever.' : `${opportunities.length} escalas publicadas. Os militares já podem se inscrever.`);
    setFormOpen(false);
    setSearch(''); setStatus('all'); setCity('all');
  };

  const cities = [...new Set(data.oportunidades.map((op) => op.municipio))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
  const filtered = data.oportunidades.filter((op) => (status === 'all' || op.situacao === status) && (city === 'all' || op.municipio === city) && normalize(`${op.title} ${op.local} ${op.municipio}`).includes(normalize(search.trim()))).sort((a, b) => a.inicio.localeCompare(b.inicio));
  const active = data.oportunidades.filter((op) => op.situacao === 'aberta').length;
  const finalized = data.oportunidades.length - active;
  const pending = data.inscricoes.filter((item) => item.status === 'aguardando').length;
  const hasFilters = Boolean(search || status !== 'all' || city !== 'all');
  const clearFilters = () => { setSearch(''); setStatus('all'); setCity('all'); };
  const selection = data.oportunidades.find((op) => op.id === selectionId);
  const now = new Date();
  const isAco = selection?.modalidade === 'ACO';
  const priority = selection?.situacao === 'aberta' && isAco ? getAcoPriority(data, selection.id, now) : [];
  const priorityById = new Map(priority.map((candidate, index) => [candidate.militarId, { candidate, index }]));
  const tiedPositions = getTiedPositions(priority);
  const justificationRequired = isAco && needsAcoJustification(priority, selectedIds);
  const applicants: Applicant[] = selection ? data.inscricoes.flatMap((inscription) => {
    if (inscription.oportunidadeId !== selection.id) return [];
    const militar = data.militares.find((person) => person.id === inscription.militarId);
    return militar ? [{ inscription, militar }] : [];
  }) : [];
  if (priority.length) {
    applicants.sort((first, second) =>
      (priorityById.get(first.militar.id)?.index ?? priority.length) -
      (priorityById.get(second.militar.id)?.index ?? priority.length));
  }
  const selectedApplicants = applicants.filter(({ inscription }) => inscription.status === 'escalado');
  const executionAvailable = Boolean(selection && canRecordExecution(selection, now));
  const pdfAvailable = isAco && selection?.situacao === 'definida' && selectedApplicants.length > 0;
  const exportingPdf = showPdfExport && pdfAvailable;
  const selectedImage = selection && getOpportunityImage(selection, imageLibrary.images);
  const openSelection = (op: Oportunidade) => {
    setSelectionId(op.id);
    setShowPdfExport(false);
    setSelectedIds(data.inscricoes.filter((ins) => ins.oportunidadeId === op.id && ins.status === 'escalado').map((ins) => ins.militarId));
    setConfirmSelection(false);
    setSelectionError('');
    setJustification('');
  };
  const closeSelection = () => {
    setSelectionId(null);
    setShowPdfExport(false);
  };
  const closeImageEditor = () => {
    setImageEdit(null);
    requestAnimationFrame(() => document.getElementById('edit-event-image')?.focus());
  };
  const saveOpportunityImage = () => {
    if (!selection || !imageEdit || imageBusy) return;
    const oportunidades = data.oportunidades.map((op) =>
      op.id === selection.id ? { ...op, imagemId: imageEdit.imagemId } : op);
    onChange({ ...data, oportunidades }, 'Imagem da oportunidade atualizada.');
    closeImageEditor();
  };
  const toggleSelection = (id: string, checked: boolean) => {
    if (!selection) return;
    if (checked && selectedIds.length >= selection.vagas) { onNotify(`Esta escala tem ${plural(selection.vagas, 'vaga', 'vagas')}.`); return; }
    setSelectedIds((current) => checked ? [...current, id] : current.filter((item) => item !== id));
    setSelectionError('');
    setJustification('');
  };
  const finishSelection = () => {
    if (!selection) return;
    if (justificationRequired && !justification.trim()) {
      setSelectionError('Informe uma justificativa para concluir esta seleção.');
      document.getElementById('aco-selection-justification')?.focus();
      return;
    }
    try {
      const next = finalizeSelection(data, selection.id, selectedIds, { justificativa: justificationRequired ? justification.trim() : undefined });
      onChange(next, `Escala definida: ${plural(selectedIds.length, 'militar selecionado', 'militares selecionados')}.`);
      setSelectionId(null);
    } catch (error) {
      setSelectionError(error instanceof Error ? error.message : 'Não foi possível definir a escala. Confira a seleção.');
    }
  };

  const saveExecution = (inscriptionId: string, status: AcoExecutionStatus) => {
    try {
      const next = recordAcoExecution(data, inscriptionId, status);
      setSelectionError('');
      onChange(next, `Execução registrada como ${executionLabels[status].toLocaleLowerCase('pt-BR')}.`);
    } catch (error) {
      setSelectionError(error instanceof Error ? error.message : 'Não foi possível registrar a execução.');
    }
  };

  const formFooter = stage === 'discard' ? <div {...stylex.props(s.footer)}><Button variant="secondary" onClick={() => setStage(resumeStage.current)}>Continuar cadastro</Button><Button variant="danger" onClick={() => setFormOpen(false)}>Descartar cadastro</Button></div> : stage === 'review' ? <div {...stylex.props(s.footerSplit)}><Button variant="ghost" onClick={() => setStage('edit')}><ArrowLeft size={16} />Revisar dados</Button><Button onClick={publish}><Check size={17} />Publicar {draft.type === 'ACO' && draft.dates.length > 1 ? `${draft.dates.length} escalas` : 'escala'}</Button></div> : <div {...stylex.props(s.footer)}><Button variant="secondary" onClick={requestCloseForm}>Cancelar</Button><Button type="submit" form="new-opportunity-form" disabled={imageBusy}>Revisar escala<ArrowRight size={16} /></Button></div>;

  const selectionFooter = selection && (imageEdit ? <>
    <Button variant="secondary" onClick={closeImageEditor}>Voltar</Button>
    <Button onClick={saveOpportunityImage} disabled={imageBusy}>Salvar imagem</Button>
  </> : selection.situacao === 'definida'
    ? <>
      <Button variant="secondary" onClick={closeSelection}>Fechar</Button>
      {pdfAvailable && <Button id="open-aco-pdf-export" onClick={() => setShowPdfExport(true)}>
        <Download size={16} />Baixar escala em PDF
      </Button>}
    </>
    : confirmSelection
      ? <div {...stylex.props(s.footerSplit)}>
        <Button variant="secondary" onClick={() => { setConfirmSelection(false); setSelectionError(''); }}>
          <ArrowLeft size={16} />Voltar à seleção
        </Button>
        <Button onClick={finishSelection}><Check size={16} />{selectedIds.length ? 'Confirmar escala' : 'Definir sem militares'}</Button>
      </div>
      : <div {...stylex.props(s.footerSplit)}>
        <span {...stylex.props(s.small)}>{selectedIds.length} de {selection.vagas} vagas preenchidas</span>
        <div {...stylex.props(s.line)}>
          <Button variant="secondary" onClick={() => setSelectionId(null)}>Cancelar</Button>
          <Button onClick={() => setConfirmSelection(true)}>Revisar seleção<ArrowRight size={16} /></Button>
        </div>
      </div>);

  return <div {...stylex.props(s.page)}>
    <header {...stylex.props(s.header)}><div><h1 {...stylex.props(s.title)}>Gestão de escalas</h1><p {...stylex.props(s.subtitle)}>Organize as oportunidades e defina os militares de cada serviço.</p></div><Button onClick={openCreate}><Plus size={18} />Nova escala</Button></header>

    <div {...stylex.props(s.stats)}>
      <div {...stylex.props(s.stat)}><span {...stylex.props(s.statIcon)}><CalendarDays size={22} /></span><div><p {...stylex.props(s.statNumber)}>{active.toString().padStart(2, '0')}</p><p {...stylex.props(s.small)}>Escalas com inscrições abertas</p></div></div>
      <div {...stylex.props(s.stat)}><span {...stylex.props(s.statIcon, s.statAmber)}><Users size={22} /></span><div><p {...stylex.props(s.statNumber)}>{pending.toString().padStart(2, '0')}</p><p {...stylex.props(s.small)}>Inscrições aguardando seleção</p></div></div>
      <div {...stylex.props(s.stat)}><span {...stylex.props(s.statIcon, s.statGreen)}><ShieldCheck size={22} /></span><div><p {...stylex.props(s.statNumber)}>{finalized.toString().padStart(2, '0')}</p><p {...stylex.props(s.small)}>Escalas definidas</p></div></div>
    </div>

    <section {...stylex.props(s.panel)} aria-label="Escalas cadastradas">
      <div {...stylex.props(s.toolbar)}>
        <div {...stylex.props(s.search)}><Search size={17} {...stylex.props(s.searchIcon)} /><input aria-label="Buscar escala, local ou município" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar escala ou local" {...stylex.props(s.searchInput)} /></div>
        <Select value={city} onValueChange={setCity} ariaLabel="Filtrar por município" options={[{ value: 'all', label: 'Todos os municípios' }, ...cities.map((item) => ({ value: item, label: item }))]} />
        <Select value={status} onValueChange={setStatus} ariaLabel="Filtrar por situação" options={[{ value: 'all', label: 'Todas as situações' }, { value: 'aberta', label: 'Inscrições abertas' }, { value: 'definida', label: 'Escalas definidas' }]} />
      </div>
      <div {...stylex.props(s.listMeta)}><span role="status">{plural(filtered.length, 'escala encontrada', 'escalas encontradas')}</span>{hasFilters ? <Button compact variant="ghost" onClick={clearFilters}><X size={14} />Limpar filtros</Button> : <span>Horário do Tocantins</span>}</div>
      {filtered.length ? <>
        <div {...stylex.props(s.tableHead)} aria-hidden="true"><span>Atividade / local</span><span>Data / horário</span><span>Inscritos</span><span>Situação</span><span /></div>
        {filtered.map((op) => {
          const inscriptions = data.inscricoes.filter((ins) => ins.oportunidadeId === op.id);
          const count = inscriptions.length;
          const chosen = inscriptions.filter((ins) => ins.status === 'escalado');
          const missingExecution = canRecordExecution(op, now) && chosen.some((ins) => !ins.execucao);
          const actionLabel = op.situacao === 'aberta' ? 'Gerenciar inscritos' : missingExecution ? 'Registrar execução' : 'Ver escala';
          const ActionIcon = op.situacao === 'aberta' ? Users : missingExecution ? ClipboardCheck : Eye;
          const crossDay = dateKey(op.inicio) !== dateKey(op.fim);
          return <article key={op.id} {...stylex.props(s.row)}>
            <div {...stylex.props(s.opportunity)}><h2 {...stylex.props(s.rowTitle)}>{op.title}</h2><p {...stylex.props(s.location)}><MapPin size={13} {...stylex.props(s.flexIcon)} />{op.local} · {op.municipio}</p>
              <div {...stylex.props(s.line)}>
                <span {...stylex.props(s.type)}>{paymentLabel(op)}</span><span {...stylex.props(s.small)}>· {plural(op.vagas, 'vaga', 'vagas')}</span>
                {op.modalidade === 'ACO' && <Badge tone={op.filaAco === 'disputada' ? 'amber' : 'neutral'}>{ACO_QUEUE_LABELS[op.filaAco ?? 'comum']}</Badge>}
                {op.deslocamentoAco && <Badge>Com deslocamento</Badge>}
              </div>
            </div>
            <div {...stylex.props(s.dateBlock)}><span {...stylex.props(s.dateLabel)}>{formatDay(op.inicio)}{crossDay && op.modalidade === 'DIARIA' ? ` a ${formatDay(op.fim)}` : ''}</span><span {...stylex.props(s.small)}>{formatTime(op.inicio)} – {formatTime(op.fim)}{crossDay && op.modalidade === 'ACO' ? ' (+1 dia)' : ''}</span></div>
            <div {...stylex.props(s.dateBlock)}><span {...stylex.props(s.line)}><Users size={14} />{count}<span {...stylex.props(s.small)}>{count === 1 ? 'inscrito' : 'inscritos'}</span></span>{op.situacao === 'definida' && <span {...stylex.props(s.small)}>{plural(chosen.length, 'selecionado', 'selecionados')}</span>}</div>
            <div {...stylex.props(s.dateBlock)}>
              <Badge tone={op.situacao === 'aberta' ? 'blue' : 'green'}>{op.situacao === 'aberta' ? 'Inscrições abertas' : 'Escala definida'}</Badge>
              {missingExecution && <Badge tone="amber">Execução a confirmar</Badge>}
            </div>
            <div {...stylex.props(s.action)}>
              <Button variant="secondary" compact onClick={() => openSelection(op)} aria-label={`${actionLabel} de ${op.title}, ${formatDay(op.inicio)}`}>
                <ActionIcon size={15} />{op.situacao === 'aberta' ? 'Gerenciar' : actionLabel}
              </Button>
            </div>
          </article>;
        })}
      </> : <EmptyState icon={<ClipboardList size={28} />} title={hasFilters ? 'Nenhuma escala com esses filtros' : 'A primeira escala começa aqui'} description={hasFilters ? 'Experimente outro município, situação ou termo de busca.' : 'Cadastre uma ACO ou diária para receber as inscrições dos militares.'} action={<Button variant="secondary" onClick={hasFilters ? clearFilters : openCreate}>{hasFilters ? 'Limpar filtros' : 'Criar primeira escala'}</Button>} />}
    </section>

    <Modal open={formOpen} onOpenChange={(open) => { if (!open) requestCloseForm(); }} title={stage === 'discard' ? 'Descartar este cadastro?' : stage === 'review' ? 'Confira antes de publicar' : 'Nova escala'} description={stage === 'discard' ? 'Os dados deste cadastro ainda não foram publicados.' : stage === 'review' ? '2 de 2 · Revisão. As inscrições serão abertas ao publicar.' : '1 de 2 · Dados da escala. Campos com * são obrigatórios.'} wide footer={formFooter}>
      {stage === 'discard' ? <div {...stylex.props(s.discarded)}><span {...stylex.props(s.discardIcon)}><AlertTriangle size={24} /></span><p>Se você sair agora, os dados preenchidos serão descartados. Você também pode continuar de onde parou.</p></div> : stage === 'review' ? <div {...stylex.props(s.reviewList)}><Notice>{draft.type === 'ACO' && draft.dates.length > 1 ? 'Cada dia será publicado como uma oportunidade independente. ' : ''}A inscrição demonstra interesse; a seleção dos militares é feita por você.</Notice>{buildOpportunities(draft).map((op) => (
        <ScheduleSummary key={op.id} opportunity={op} image={imageLibrary.images.find((image) => image.id === op.imagemId)} />
      ))}</div> : <form id="new-opportunity-form" ref={formRef} onSubmit={reviewDraft} noValidate {...stylex.props(s.form)}>
        {errors.length > 0 && <div ref={errorRef} tabIndex={-1} role="alert"><Notice tone="red"><ul {...stylex.props(s.errorList)}>{errors.map((error) => <li key={error}>{error}</li>)}</ul></Notice></div>}
        <div {...stylex.props(s.section)}>
          <h2 {...stylex.props(s.sectionTitle)}><ClipboardList size={17} />Tipo de oportunidade</h2>
          <div role="group" aria-label="Modalidade de pagamento" {...stylex.props(s.typeButtons)}>
            <button type="button" aria-pressed={draft.type === 'ACO'} onClick={() => patchDraft('type', 'ACO')} {...stylex.props(s.typeButton, draft.type === 'ACO' && s.typeSelected)}><span {...stylex.props(s.typeTitle)}>ACO{draft.type === 'ACO' && <CheckCircle2 size={18} />}</span><span {...stylex.props(s.typeDescription)}>Ajuda de custo operacional · 6h ou 12h</span></button>
            <button type="button" aria-pressed={draft.type === 'DIARIA'} onClick={() => patchDraft('type', 'DIARIA')} {...stylex.props(s.typeButton, draft.type === 'DIARIA' && s.typeSelected)}><span {...stylex.props(s.typeTitle)}>Diária{draft.type === 'DIARIA' && <CheckCircle2 size={18} />}</span><span {...stylex.props(s.typeDescription)}>Período de serviço e quantidade de diárias</span></button>
          </div>
        </div>
        <div {...stylex.props(s.section)}>
          <h2 {...stylex.props(s.sectionTitle)}><MapPin size={17} />Atividade e apresentação</h2>
          <div {...stylex.props(s.fields)}>
            <div {...stylex.props(s.full)}><Field label="Nome da atividade" htmlFor="new-title" required error={attempted && !draft.title.trim() ? 'Informe o nome da atividade.' : undefined}><Input id="new-title" name="title" required maxLength={100} value={draft.title} onChange={(event) => patchDraft('title', event.target.value)} placeholder="Ex.: Operação Comércio Seguro" aria-invalid={attempted && !draft.title.trim()} aria-describedby={attempted && !draft.title.trim() ? 'new-title-error' : undefined} /></Field></div>
            <Field label="Município" htmlFor="new-city" required error={attempted && !draft.city.trim() ? 'Informe o município.' : undefined}><Input id="new-city" required maxLength={80} value={draft.city} onChange={(event) => patchDraft('city', event.target.value)} placeholder="Ex.: Palmas" aria-invalid={attempted && !draft.city.trim()} aria-describedby={attempted && !draft.city.trim() ? 'new-city-error' : undefined} /></Field>
            <Field label="Local de apresentação" htmlFor="new-location" required error={attempted && !draft.location.trim() ? 'Informe o local de apresentação.' : undefined}><Input id="new-location" required maxLength={150} value={draft.location} onChange={(event) => patchDraft('location', event.target.value)} placeholder="Ex.: Sede do batalhão" aria-invalid={attempted && !draft.location.trim()} aria-describedby={attempted && !draft.location.trim() ? 'new-location-error' : undefined} /></Field>
          </div>
        </div>
        <hr {...stylex.props(s.divider)} />
        <div {...stylex.props(s.section)}>
          <h2 {...stylex.props(s.sectionTitle)}><ImageIcon size={17} />Imagem do evento</h2>
          <EventImagePicker id="new-event-image" library={imageLibrary} value={draft.imagemId}
            title={draft.title} onSelect={(id) => patchDraft('imagemId', id)} onBusyChange={setImageBusy} />
        </div>
        <hr {...stylex.props(s.divider)} />
        {draft.type === 'ACO' && <div {...stylex.props(s.section)}>
          <h2 {...stylex.props(s.sectionTitle)}><Users size={17} />Seleção e deslocamento</h2>
          <div {...stylex.props(s.fields)}>
            <Field label="Fila de seleção" htmlFor="aco-queue" hint="Use a fila Disputada para atividades com alta procura, como o Júri.">
              <Select id="aco-queue" ariaLabel="Fila de seleção" value={draft.queue} onValueChange={(value) => patchDraft('queue', value as AcoQueue)}
                options={Object.entries(ACO_QUEUE_LABELS).map(([value, label]) => ({ value, label }))} />
            </Field>
            <Field label="Deslocamento obrigatório a serviço" htmlFor="aco-travel">
              <Select id="aco-travel" ariaLabel="Deslocamento obrigatório a serviço" value={draft.travel ? 'sim' : 'nao'}
                onValueChange={(value) => patchDraft('travel', value === 'sim')}
                options={[{ value: 'nao', label: 'Não' }, { value: 'sim', label: 'Sim' }]} />
            </Field>
            {draft.travel && <>
              <Field label="Previsão de ida (minutos)" htmlFor="aco-outbound" required>
                <Input id="aco-outbound" type="number" inputMode="numeric" min={0} step={1} required value={draft.outboundMinutes}
                  onChange={(event) => patchDraft('outboundMinutes', event.target.value)} aria-describedby="aco-travel-hint" />
              </Field>
              <Field label="Previsão de volta (minutos)" htmlFor="aco-return" required>
                <Input id="aco-return" type="number" inputMode="numeric" min={0} step={1} required value={draft.returnMinutes}
                  onChange={(event) => patchDraft('returnMinutes', event.target.value)} aria-describedby="aco-travel-hint" />
              </Field>
              <p id="aco-travel-hint" {...stylex.props(s.full, s.small)}>
                A partir de {formatMinutes(ACO_TRAVEL_CREDIT_MINUTES)} de ida e volta, a execução confirmada gera 1 crédito de deslocamento.
              </p>
            </>}
          </div>
          <hr {...stylex.props(s.divider)} />
        </div>}
        {draft.type === 'ACO' ? <div {...stylex.props(s.section)}>
          <h2 {...stylex.props(s.sectionTitle)}><CalendarDays size={17} />Dias, horários e vagas</h2>
          <p {...stylex.props(s.small)}>A fila e o deslocamento valem para todos os dias deste cadastro. O horário do turno, a duração e as vagas podem variar por dia.</p>
          <div {...stylex.props(s.dateRows)}>{draft.dates.map((row, index) => {
            let endLabel = '';
            try { const start = localISO(row.date, row.start); const end = endFromDuration(start, Number(row.duration) as 6 | 12); endLabel = `${formatTime(end)}${dateKey(start) !== dateKey(end) ? ' do dia seguinte' : ''}`; } catch { /* No derived label until the date is valid. */ }
            return <div key={row.id} {...stylex.props(s.dateRow)}><div {...stylex.props(s.dateRowHeader)}><span {...stylex.props(s.sectionTitle)}>Dia {index + 1}</span>{draft.dates.length > 1 && <Button type="button" variant="ghost" compact aria-label={`Remover dia ${index + 1}`} onClick={() => patchDraft('dates', draft.dates.filter((item) => item.id !== row.id))}><Trash2 size={15} />Remover</Button>}</div><div {...stylex.props(s.dateFields)}>
              <Field label="Data" htmlFor={`date-${row.id}`} required><Input id={`date-${row.id}`} type="date" required value={row.date} onChange={(event) => patchDate(row.id, 'date', event.target.value)} /></Field>
              <Field label="Início do turno" htmlFor={`time-${row.id}`} required><Input id={`time-${row.id}`} type="time" required value={row.start} onChange={(event) => patchDate(row.id, 'start', event.target.value)} /></Field>
              <Field label="Duração" htmlFor={`duration-${row.id}`} required><Select id={`duration-${row.id}`} ariaLabel={`Duração do dia ${index + 1}`} value={row.duration} onValueChange={(value) => patchDate(row.id, 'duration', value)} options={[{ value: '6', label: '6 horas' }, { value: '12', label: '12 horas' }]} /></Field>
              <Field label="Vagas" htmlFor={`capacity-${row.id}`} required><Input id={`capacity-${row.id}`} type="number" inputMode="numeric" min={1} step={1} required value={row.capacity} onChange={(event) => patchDate(row.id, 'capacity', event.target.value)} /></Field>
            </div>{endLabel && <span {...stylex.props(s.hint)}><Clock3 size={13} />Término do turno às {endLabel} · horário do Tocantins</span>}</div>;
          })}</div>
          <div><Button type="button" variant="secondary" compact onClick={() => { const previous = draft.dates[draft.dates.length - 1]; patchDraft('dates', [...draft.dates, { ...previous, id: makeId(), date: '' }]); }}><Plus size={16} />Adicionar dia</Button></div>
        </div> : <div {...stylex.props(s.section)}>
          <h2 {...stylex.props(s.sectionTitle)}><CalendarDays size={17} />Período e diárias</h2>
          <Notice>Diária é uma modalidade própria. Informe o período completo do serviço e a quantidade de diárias prevista.</Notice>
          <div {...stylex.props(s.fields)}>
            <Field label="Data de início" htmlFor="daily-start-date" required><Input id="daily-start-date" type="date" required value={draft.startDate} onChange={(event) => patchDraft('startDate', event.target.value)} /></Field>
            <Field label="Horário de início" htmlFor="daily-start-time" required><Input id="daily-start-time" type="time" required value={draft.startTime} onChange={(event) => patchDraft('startTime', event.target.value)} /></Field>
            <Field label="Data de término" htmlFor="daily-end-date" required><Input id="daily-end-date" type="date" min={draft.startDate || undefined} required value={draft.endDate} onChange={(event) => patchDraft('endDate', event.target.value)} /></Field>
            <Field label="Horário de término" htmlFor="daily-end-time" required><Input id="daily-end-time" type="time" required value={draft.endTime} onChange={(event) => patchDraft('endTime', event.target.value)} /></Field>
            <Field label="Quantidade de diárias" htmlFor="daily-quantity" hint="Quantidade por militar; pode incluir fração." required error={attempted && Number(draft.quantity) <= 0 ? 'Informe uma quantidade maior que zero.' : undefined}><Input id="daily-quantity" type="number" inputMode="decimal" min={0} step="any" required value={draft.quantity} onChange={(event) => patchDraft('quantity', event.target.value)} aria-invalid={attempted && Number(draft.quantity) <= 0} aria-describedby={attempted && Number(draft.quantity) <= 0 ? 'daily-quantity-hint daily-quantity-error' : 'daily-quantity-hint'} /></Field>
            <Field label="Vagas" htmlFor="daily-capacity" required><Input id="daily-capacity" type="number" inputMode="numeric" min={1} step={1} required value={draft.capacity} onChange={(event) => patchDraft('capacity', event.target.value)} /></Field>
          </div>
          <span {...stylex.props(s.hint)}><Clock3 size={13} />Todos os horários são do Tocantins.</span>
        </div>}
        <hr {...stylex.props(s.divider)} />
        <Field label="Orientações — opcional" htmlFor="new-instructions" hint="Ponto de encontro, uniforme e informações úteis para o serviço."><Textarea id="new-instructions" maxLength={1500} value={draft.instructions} onChange={(event) => patchDraft('instructions', event.target.value)} placeholder="Informe o que o militar precisa saber antes de se apresentar." aria-describedby="new-instructions-hint" /></Field>
      </form>}
    </Modal>

    <Modal
      open={Boolean(selection)}
      onOpenChange={(open) => { if (!open) (imageEdit ? closeImageEditor : closeSelection)(); }}
      title={imageEdit ? 'Imagem do evento' : exportingPdf ? 'Exportar escala em PDF' : selection?.situacao === 'definida' ? 'Resultado da seleção' : confirmSelection ? 'Definir esta escala?' : 'Selecionar militares'}
      description={imageEdit ? selection?.title : exportingPdf ? 'Confira os turnos e preencha os campos que deseja incluir.' : selection?.situacao === 'definida' ? 'A seleção está concluída. Confira os militares escalados.' : confirmSelection ? 'Confira a seleção. As inscrições serão encerradas.' : 'Escolha entre os militares que demonstraram interesse.'}
      wide
      footer={exportingPdf ? undefined : selectionFooter}
    >
      {selection && (imageEdit ? <EventImagePicker id="edit-opportunity-image" library={imageLibrary}
        value={imageEdit.imagemId} title={selection.title} onSelect={(imagemId) => setImageEdit({ imagemId })} onBusyChange={setImageBusy} />
      : exportingPdf ? <AcoPdfExport
        key={selection.id}
        data={data}
        opportunity={selection}
        onBack={() => {
          returnFocusToPdfButton.current = true;
          setShowPdfExport(false);
        }}
        onNotify={onNotify}
      /> : <div {...stylex.props(s.section)}>
        <ScheduleSummary opportunity={selection} image={selectedImage} />
        {!confirmSelection && <div>
          <Button id="edit-event-image" variant="secondary" compact onClick={() => setImageEdit({ imagemId: opportunityImageId(selection) })}>
            <ImageIcon size={16} />Editar imagem do evento
          </Button>
        </div>}
        {selectionError && <div role="alert"><Notice tone="red">{selectionError}</Notice></div>}
        {selection.situacao === 'definida' ? <>
          <Notice tone="green">Seleção concluída. {plural(selectedApplicants.length, 'militar escalado', 'militares escalados')} para este serviço.</Notice>
          {isAco && !pdfAvailable && <p {...stylex.props(s.small)}>A exportação em PDF está disponível para escalas com militares selecionados.</p>}
          {isAco && <AcoExecution applicants={selectedApplicants} available={executionAvailable} onRecord={saveExecution} />}
          {applicants.length ? <div {...stylex.props(s.applicantList)}>
            {[...applicants].sort((a, b) => Number(b.inscription.status === 'escalado') - Number(a.inscription.status === 'escalado')).map(({ inscription, militar }) =>
              <div key={inscription.id} {...stylex.props(s.applicant)}>
                <span {...stylex.props(s.avatar)} aria-hidden="true">{militar.initials}</span>
                <span {...stylex.props(s.applicantContent, s.applicantName)}>{militaryName(militar)}</span>
                <span {...stylex.props(s.selectedBadge)}>
                  <Badge tone={inscription.status === 'escalado' ? 'green' : 'neutral'}>{inscription.status === 'escalado' ? 'Escalado' : 'Não selecionado'}</Badge>
                </span>
              </div>)}
          </div> : <p {...stylex.props(s.reviewText)}>Esta escala foi definida sem militares.</p>}
          {selection.decisaoAco && <AcoDecisionHistory decision={selection.decisaoAco} militares={data.militares} />}
        </> : confirmSelection ? <>
          <div ref={selectionReviewRef} tabIndex={-1}>
            <Notice tone={selectedIds.length < selection.vagas ? 'amber' : 'blue'}>{selectedIds.length === 0 ? 'Nenhum militar foi selecionado. Ao confirmar, a escala ficará definida sem militares e não aceitará novas inscrições.' : selectedIds.length < selection.vagas ? `Você selecionou ${plural(selectedIds.length, 'militar', 'militares')} para ${plural(selection.vagas, 'vaga', 'vagas')}. As vagas restantes ficarão sem preenchimento.` : 'Todas as vagas estão preenchidas. Ao confirmar, os demais inscritos serão marcados como não selecionados.'}</Notice>
          </div>
          {selectedIds.length > 0 && <div {...stylex.props(s.applicantList)}>
            {applicants.filter(({ militar }) => selectedIds.includes(militar.id)).map(({ militar }) =>
              <div key={militar.id} {...stylex.props(s.applicant)}>
                <span {...stylex.props(s.avatar)} aria-hidden="true">{militar.initials}</span>
                <span {...stylex.props(s.applicantContent, s.applicantName)}>{militaryName(militar)}</span>
                <CheckCircle2 size={18} aria-hidden="true" />
              </div>)}
          </div>}
          {justificationRequired && <Field
            label="Justificativa da seleção"
            htmlFor="aco-selection-justification"
            hint="A escolha resolve um empate ou segue uma ordem diferente da sugerida. Registre o critério usado."
            required
          >
            <Textarea
              id="aco-selection-justification"
              value={justification}
              required
              maxLength={1500}
              aria-invalid={Boolean(selectionError) && !justification.trim()}
              aria-describedby="aco-selection-justification-hint"
              onChange={(event) => { setJustification(event.target.value); setSelectionError(''); }}
            />
          </Field>}
          <p {...stylex.props(s.small)}>Os inscritos que não forem escolhidos receberão o status “Não selecionado”. Uma escala definida não pode ser reaberta nesta demonstração.</p>
        </> : <>
          <div {...stylex.props(s.selectionTop)}><h2 {...stylex.props(s.sectionTitle)}>{plural(applicants.length, 'militar inscrito', 'militares inscritos')}</h2><span {...stylex.props(s.count)} role="status">{selectedIds.length} / {selection.vagas} selecionados</span></div>
          {isAco && priority.length > 0 && <Notice>
            {selection.filaAco === 'disputada'
              ? 'Tem prioridade quem recebeu menos vagas disputadas nos últimos 90 dias, contando as reservas válidas. Em caso de empate, vem primeiro quem tem mais créditos de participação.'
              : 'A prioridade soma os pontos de ACOs realizadas nos últimos 90 dias e as reservas válidas. Menor total vem primeiro. Em caso de empate, tem prioridade quem está há mais tempo sem realizar uma ACO.'}
          </Notice>}
          <p {...stylex.props(s.small)}>A inscrição indica interesse. Serviços confirmados que se sobrepõem, incluindo o deslocamento previsto, impedem a seleção.</p>
          {applicants.length ? <div {...stylex.props(s.applicantList)}>{applicants.map(({ inscription, militar }) => {
            const [conflict] = getConflicts(data, selection, militar.id, true);
            const conflictPeriod = conflict && getCommitmentPeriod(conflict);
            const candidate = priorityById.get(militar.id)?.candidate;
            const checked = selectedIds.includes(militar.id);
            const disabled = Boolean(conflict) || (isAco && !candidate) || (!checked && selectedIds.length >= selection.vagas);
            return <div key={inscription.id} {...stylex.props(s.applicant, checked && s.applicantSelected)}>
              <Checkbox
                checked={checked}
                disabled={disabled}
                onCheckedChange={(value) => toggleSelection(militar.id, value)}
                ariaLabel={`Selecionar ${militaryName(militar)}${conflict ? ', indisponível por conflito de horário' : ''}`}
              />
              <span {...stylex.props(s.avatar)} aria-hidden="true">{militar.initials}</span>
              <div {...stylex.props(s.applicantContent)}>
                <span {...stylex.props(s.applicantName)}>{militaryName(militar)}</span>
                {candidate
                  ? <PrioritySummary candidate={candidate} tied={tiedPositions.has(candidate.posicao)} />
                  : <span {...stylex.props(s.small)}>{isAco ? 'Indisponível para seleção' : 'Inscrição aguardando seleção'}</span>}
                {conflict && conflictPeriod && <span {...stylex.props(s.conflict)}>
                  <AlertTriangle size={14} {...stylex.props(s.flexIcon)} />
                  Já escalado em {conflict.title}, de {formatDay(conflictPeriod.inicio)} às {formatTime(conflictPeriod.inicio)} a {formatDay(conflictPeriod.fim)} às {formatTime(conflictPeriod.fim)}.
                </span>}
              </div>
            </div>;
          })}</div> : <EmptyState icon={<Users size={26} />} title="Aguardando inscrições" description="Os militares poderão demonstrar interesse enquanto a escala estiver aberta." />}
          {selectedIds.length === selection.vagas && <Notice>Todas as vagas foram preenchidas. Desmarque um militar para selecionar outro.</Notice>}
        </>}
      </div>)}
    </Modal>
  </div>;
}
