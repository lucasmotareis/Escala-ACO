import { useMemo, useRef, useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { ArrowDown, ArrowRight, ArrowUpRight, CalendarDays, Check, CheckCircle2, ChevronRight, Clock3, Compass, Filter, Info, MapPin, Search, ShieldCheck, Users, X } from 'lucide-react';
import {
  ACO_QUEUE_LABELS, ACO_TRAVEL_CREDIT_MINUTES, DEMO_MILITAR_ID, dateKey, formatDay, formatMinutes,
  formatTime, getAcoTravelMinutes, getCommitmentPeriod, getConflicts, register, withdraw,
  type AppData, type Inscricao, type Oportunidade,
} from './domain';
import { Badge, Button, EmptyState, Field, Modal, Notice, Select } from './ui';
import { tokens } from './theme.stylex';
import { EventCover } from './EventImage';
import { getOpportunityImage, type EventImage } from './event-images';

type Props = {
  data: AppData; eventImages: EventImage[]; onChange: (data: AppData, message: string) => void;
  onNotify: (message: string) => void; view: 'opportunities' | 'registrations'; onNavigate: (view: 'opportunities' | 'registrations') => void;
};

const executionDetails = {
  realizada: { label: 'ACO realizada', tone: 'green', description: 'O gestor confirmou a execução deste turno.' },
  'nao-realizada': { label: 'ACO não realizada', tone: 'neutral', description: 'O gestor registrou que você não cumpriu este turno.' },
  'a-confirmar': { label: 'Execução a confirmar', tone: 'amber', description: 'O turno terminou e aguarda confirmação do gestor.' },
} as const;

const volunteerPortraits = new Set([
  'mil-1', 'mil-2', 'mil-3', 'mil-4', 'mil-5', 'mil-6', 'mil-7', 'mil-8',
  'demo-juri-rodizio-livia', 'demo-juri-rodizio-rafael', 'demo-juri-rodizio-andre',
]);

function getExecutionDetails(opportunity: Oportunidade, inscription: Inscricao | undefined, now: number) {
  if (opportunity.modalidade !== 'ACO' || inscription?.status !== 'escalado' || Date.parse(getCommitmentPeriod(opportunity).fim) > now) return null;
  return executionDetails[inscription.execucao?.status ?? 'a-confirmar'];
}

function OpportunityVolunteers({ data, opportunityId }: { data: AppData; opportunityId: string }) {
  const people = new Map(data.militares.map((militar) => [militar.id, militar]));
  const volunteers = data.inscricoes.flatMap((inscription) => {
    if (inscription.oportunidadeId !== opportunityId) return [];
    const militar = people.get(inscription.militarId);
    return militar ? [{ militar, inscription }] : [];
  }).sort((first, second) => first.militar.nome.localeCompare(second.militar.nome, 'pt-BR'));

  return (
    <section aria-labelledby="opportunity-volunteers" {...stylex.props(s.volunteers)}>
      <div {...stylex.props(s.volunteerHeader)}>
        <h3 id="opportunity-volunteers" {...stylex.props(s.volunteerHeading)}>Voluntários inscritos</h3>
        <span {...stylex.props(s.volunteerCount)}>{volunteers.length} {volunteers.length === 1 ? 'inscrito' : 'inscritos'}</span>
      </div>
      {volunteers.length ? (
        <ul role="list" {...stylex.props(s.volunteerList)}>
          {volunteers.map(({ militar, inscription }) => (
            <li key={inscription.id} {...stylex.props(s.volunteerRow)}>
              <div aria-hidden="true" {...stylex.props(s.volunteerAvatar)}>
                {militar.initials}
                {volunteerPortraits.has(militar.id) && (
                  <img
                    alt=""
                    src={`/retratos/${militar.id}.webp`}
                    width={44}
                    height={44}
                    decoding="async"
                    onError={(event) => { event.currentTarget.hidden = true; }}
                    {...stylex.props(s.volunteerImage)}
                  />
                )}
              </div>
              <strong {...stylex.props(s.volunteerName)}>{militar.graduacao} {militar.nome}</strong>
              <div {...stylex.props(s.volunteerBadges)}>
                {militar.id === DEMO_MILITAR_ID && <Badge tone="blue">Você</Badge>}
                {inscription.status === 'escalado' && <Badge tone="green">Escalado</Badge>}
                {inscription.status === 'nao-selecionado' && <Badge>Não selecionado</Badge>}
              </div>
            </li>
          ))}
        </ul>
      ) : <p {...stylex.props(s.volunteerCount)}>Nenhum voluntário se inscreveu nesta oportunidade.</p>}
    </section>
  );
}

export default function Opportunities({ data, eventImages, onChange, onNotify, view, onNavigate }: Props) {
  const [city, setCity] = useState('all');
  const [kind, setKind] = useState('all');
  const [duration, setDuration] = useState('all');
  const [period, setPeriod] = useState('all');
  const [search, setSearch] = useState('');
  const [details, setDetails] = useState<Oportunidade | null>(null);
  const [conflict, setConflict] = useState<Oportunidade | null>(null);
  const [cancel, setCancel] = useState<Oportunidade | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const myRegistrations = data.inscricoes.filter(i => i.militarId === DEMO_MILITAR_ID);
  const open = data.oportunidades.filter(o => o.situacao === 'aberta');
  const cities = [...new Set(data.oportunidades.map(o => o.municipio))].sort();
  const activeFilter = city !== 'all' || kind !== 'all' || duration !== 'all' || period !== 'all' || search !== '';
  const clear = () => { setCity('all'); setKind('all'); setDuration('all'); setPeriod('all'); setSearch(''); };
  const filtered = useMemo(() => {
    const today = dateKey(new Date().toISOString());
    const end = new Date(`${today}T00:00:00-03:00`);
    end.setUTCDate(end.getUTCDate() + (period === 'week' ? 7 : 30));
    const searchValue = search.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu, '');
    return data.oportunidades.filter(o => {
      if (view === 'registrations' ? !myRegistrations.some(i => i.oportunidadeId === o.id) : o.situacao !== 'aberta') return false;
      const haystack = `${o.title} ${o.municipio} ${o.local}`.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu, '');
      return (city === 'all' || o.municipio === city) && (kind === 'all' || o.modalidade === kind) && (duration === 'all' || o.duracaoHoras === Number(duration)) && (period === 'all' || (dateKey(o.inicio) >= today && dateKey(o.inicio) < dateKey(end.toISOString()))) && haystack.includes(searchValue);
    }).sort((a,b) => a.inicio.localeCompare(b.inicio));
  }, [data, city, kind, duration, period, search, view, myRegistrations]);
  const groups = [...new Set(filtered.map(o => dateKey(o.inicio)))].map(date => ({ date, ops: filtered.filter(o => dateKey(o.inicio) === date) }));
  const now = Date.now();
  const selectedOps = data.oportunidades
    .filter(opportunity => myRegistrations.some(inscription =>
      inscription.oportunidadeId === opportunity.id && inscription.status === 'escalado'))
    .map(op => ({ op, period: getCommitmentPeriod(op) }))
    .filter(({ period }) => Date.parse(period.fim) > now)
    .sort((a, b) => Date.parse(a.period.inicio) - Date.parse(b.period.inicio));
  const pendingCount = myRegistrations.filter(i => i.status === 'aguardando').length;
  const inscriptionFor = (op: Oportunidade) => myRegistrations.find(i => i.oportunidadeId === op.id);

  function registerFor(op: Oportunidade, allowConflict = false) {
    if (!allowConflict && getConflicts(data, op, DEMO_MILITAR_ID).length > 0) { setConflict(op); return; }
    try { onChange(register(data, op.id, DEMO_MILITAR_ID), 'Inscrição realizada. Você está aguardando a seleção do gestor.'); setConflict(null); }
    catch (error) { onNotify((error as Error).message); }
  }
  function withdrawFrom(op: Oportunidade) {
    try { onChange(withdraw(data, op.id, DEMO_MILITAR_ID), 'Candidatura retirada. Você pode se inscrever novamente enquanto a seleção estiver aberta.'); setCancel(null); }
    catch (error) { onNotify((error as Error).message); }
  }

  function renderAction(op: Oportunidade, fullWidth = false) {
    const application = inscriptionFor(op);
    if (application) return <Button variant="secondary" fullWidth={fullWidth} onClick={() => setDetails(op)}><Check size={15} />{application.status === 'aguardando' ? 'Inscrição realizada' : 'Ver minha inscrição'}<ChevronRight size={15} /></Button>;
    if (op.situacao !== 'aberta') return <Badge tone="neutral">Seleção encerrada</Badge>;
    return <Button fullWidth={fullWidth} onClick={() => setDetails(op)}>Ver oportunidade<ArrowRight size={15} /></Button>;
  }

  const detailOp = details ? data.oportunidades.find(o => o.id === details.id) ?? details : null;
  const detailInscription = detailOp ? inscriptionFor(detailOp) : undefined;
  const detailExecution = detailOp ? getExecutionDetails(detailOp, detailInscription, now) : null;
  const detailPeriod = detailOp && getCommitmentPeriod(detailOp);
  const detailTravel = detailOp?.deslocamentoAco;

  return <>
    {view === 'opportunities' ? <>
      <section {...stylex.props(s.hero)} aria-labelledby="welcome-title">
        <div {...stylex.props(s.heroCopy)}><div {...stylex.props(s.heroEyebrow)}><span {...stylex.props(s.heroDot)} /> A SERVIÇO DO TOCANTINS</div><h1 id="welcome-title" {...stylex.props(s.heroTitle)}>Novas oportunidades.<br />A mesma missão.</h1><p {...stylex.props(s.heroDescription)}>Encontre sua próxima extra e faça parte da escala.</p><button onClick={() => { listRef.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); listRef.current?.focus({ preventScroll: true }); }} {...stylex.props(s.heroLink)}>Explorar oportunidades <ArrowDown size={15} /></button></div>
        <div {...stylex.props(s.heroArt)} aria-hidden="true"><svg width="360" height="250" viewBox="0 0 360 250" {...stylex.props(s.lineArt)}><g fill="none" stroke="#ffffff" strokeWidth="0.8" opacity=".17"><path d="M370 16C231 5 183 68 174 159S87 256-31 232"/><path d="M370 32C239 23 202 70 192 158S103 273-24 249"/><path d="M370 48C257 38 221 74 211 160S133 280 18 271"/><path d="M370 64C273 53 238 82 229 161S161 283 53 291"/><path d="M370 80C286 68 256 90 248 164S194 286 89 310"/><path d="M370 96C303 88 276 99 267 169S226 283 126 323"/><circle cx="297" cy="140" r="108"/><circle cx="297" cy="140" r="124"/><circle cx="297" cy="140" r="140"/></g></svg><div {...stylex.props(s.artSeal)}><ShieldCheck size={58} strokeWidth={1} /><span {...stylex.props(s.sealCaption)}>COMPROMISSO<br /><strong>QUE NOS UNE.</strong></span></div><div {...stylex.props(s.artTag)}><span {...stylex.props(s.smallGoldDot)} /> 8º BPM · PMTO</div></div>
      </section>
      <div {...stylex.props(s.stats)}><Stat icon={<CalendarDays size={21}/>} value={open.length} label="extras disponíveis" detail="Encontre seu próximo serviço" /><Stat icon={<MapPin size={21}/>} value={new Set(open.map(o => o.municipio)).size} label="municípios" detail="Presença em toda a região" /><Stat icon={<Users size={21}/>} value={open.reduce((sum,o) => sum + o.vagas,0)} label="vagas em seleção" detail="Inscreva-se nas oportunidades" /></div>
    </> : <div {...stylex.props(s.pageHeading)}><div><div {...stylex.props(s.eyebrow)}>SEU SERVIÇO, ORGANIZADO</div><h1 {...stylex.props(s.pageTitle)}>Minhas inscrições</h1><p {...stylex.props(s.pageSubtitle)}>Acompanhe suas candidaturas e prepare-se para a próxima missão.</p></div><Badge tone="blue">{myRegistrations.length} inscrições</Badge></div>}

    <div {...stylex.props(s.bodyGrid)}><div {...stylex.props(s.mainColumn)}>
      <div ref={listRef} tabIndex={-1} {...stylex.props(s.sectionHeading)}><div><h2 {...stylex.props(s.sectionTitle)}>{view === 'opportunities' ? 'Encontre sua próxima extra' : 'Suas oportunidades'}</h2><p {...stylex.props(s.sectionSubtitle)}>{view === 'opportunities' ? 'Escolha onde e quando você quer atuar.' : 'Inscrição é interesse. A confirmação vem após a seleção.'}</p></div><span {...stylex.props(s.sectionIcon)}><Filter size={18}/></span></div>

      <section aria-label="Filtros de oportunidades" {...stylex.props(s.filterBox)}>
        <div {...stylex.props(s.searchWrap)}><Search size={17} {...stylex.props(s.searchIcon)}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar local ou operação" aria-label="Buscar local ou operação" {...stylex.props(s.search)}/>{search && <button aria-label="Limpar busca" onClick={() => setSearch('')} {...stylex.props(s.searchClear)}><X size={15}/></button>}</div>
        <div {...stylex.props(s.filterGrid)}>
          <Field label="Município" htmlFor="filter-city"><Select id="filter-city" ariaLabel="Filtrar por município" value={city} onValueChange={setCity} options={[{value:'all', label:'Todos os municípios'}, ...cities.map(value => ({value, label:value}))]} /></Field>
          <Field label="Período" htmlFor="filter-period"><Select id="filter-period" ariaLabel="Filtrar por período" value={period} onValueChange={setPeriod} options={[{value:'all',label:'Todas as datas'},{value:'week',label:'Próximos 7 dias'},{value:'month',label:'Próximos 30 dias'}]} /></Field>
          <Field label="Modalidade" htmlFor="filter-kind"><Select id="filter-kind" ariaLabel="Filtrar por modalidade" value={kind} onValueChange={value => {setKind(value); setDuration('all');}} options={[{value:'all',label:'Todas as modalidades'},{value:'ACO',label:'ACO'},{value:'DIARIA',label:'Diária'}]} /></Field>
          {kind === 'ACO' && <Field label="Duração" htmlFor="filter-duration"><Select id="filter-duration" ariaLabel="Filtrar por duração" value={duration} onValueChange={setDuration} options={[{value:'all',label:'6h e 12h'},{value:'6',label:'6 horas'},{value:'12',label:'12 horas'}]} /></Field>}
        </div>
        {activeFilter && <div {...stylex.props(s.activeFilters)}>{search && <Badge>Busca: {search}</Badge>}{city !== 'all' && <Badge>{city}</Badge>}{period !== 'all' && <Badge>{period === 'week' ? 'Próximos 7 dias' : 'Próximos 30 dias'}</Badge>}{kind !== 'all' && <Badge>{kind === 'ACO' ? 'ACO' : 'Diária'}</Badge>}{duration !== 'all' && <Badge>{duration} horas</Badge>}<Button variant="ghost" compact onClick={clear}><X size={13}/>Limpar filtros</Button></div>}
      </section>
      <div {...stylex.props(s.resultsHeading)}><span role="status"><strong>{filtered.length}</strong> {filtered.length === 1 ? 'oportunidade encontrada' : 'oportunidades encontradas'}</span><span {...stylex.props(s.sortHint)}><CalendarDays size={13}/> Mais próximas primeiro</span></div>

      {groups.length === 0 ? <EmptyState title={view === 'registrations' && !myRegistrations.length ? 'Sua próxima missão está por aqui' : 'Nenhuma oportunidade encontrada'} description={view === 'registrations' && !myRegistrations.length ? 'Explore as extras disponíveis e registre seu interesse. Suas inscrições aparecerão aqui.' : 'Tente outro município ou período. Você também pode limpar os filtros para ver todas as opções.'} action={activeFilter ? <Button variant="secondary" onClick={clear}>Limpar filtros</Button> : view === 'registrations' ? <Button onClick={() => onNavigate('opportunities')}>Explorar oportunidades <ArrowRight size={16}/></Button> : undefined} /> : groups.map(group => <section key={group.date} {...stylex.props(s.dateGroup)} aria-label={formatDay(group.ops[0].inicio)}><div {...stylex.props(s.dateHeader)}><CalendarDays size={15}/><h3 {...stylex.props(s.dateTitle)}>{dayHeading(group.ops[0].inicio)}</h3><span {...stylex.props(s.dateLine)}/><span>{group.ops.length} {group.ops.length === 1 ? 'extra' : 'extras'}</span></div><div {...stylex.props(s.cardGrid)}>{group.ops.map(op => {
        const application = inscriptionFor(op);
        const execution = getExecutionDetails(op, application, now);
        const applicants = data.inscricoes.filter(i => i.oportunidadeId === op.id);
        const hasConflict = application?.status === 'aguardando' && getConflicts(data, op, DEMO_MILITAR_ID).length > 0;
        const travelMinutes = getAcoTravelMinutes(op);
        const commitment = getCommitmentPeriod(op);
        const startsEarlier = dateKey(commitment.inicio) !== dateKey(op.inicio);
        const endsLater = dateKey(commitment.fim) !== dateKey(commitment.inicio);
        return <article key={op.id} {...stylex.props(s.card, application?.status === 'escalado' && s.selectedCard)}>
          <EventCover image={getOpportunityImage(op, eventImages)} compact />
          <div {...stylex.props(s.cardTop)}>
            <div {...stylex.props(s.detailTags)}>
              <Badge tone={op.modalidade === 'ACO' ? 'blue' : 'amber'}>{op.modalidade === 'ACO' ? `ACO · ${op.duracaoHoras}H` : `${op.quantidadeDiarias?.toLocaleString('pt-BR')} ${op.quantidadeDiarias === 1 ? 'DIÁRIA' : 'DIÁRIAS'}`}</Badge>
              {op.modalidade === 'ACO' && <Badge tone={op.filaAco === 'disputada' ? 'amber' : 'neutral'}>{ACO_QUEUE_LABELS[op.filaAco ?? 'comum']}</Badge>}
              {travelMinutes > 0 && <Badge>Com deslocamento</Badge>}
            </div>
            {execution ? <Badge tone={execution.tone}>{execution.label}</Badge>
              : application ? <Badge tone={application.status === 'escalado' ? 'green' : application.status === 'nao-selecionado' ? 'neutral' : 'amber'}>{application.status === 'escalado' ? <><CheckCircle2 size={11}/> Escalado</> : application.status === 'nao-selecionado' ? 'Não selecionado' : 'Aguardando seleção'}</Badge>
              : <span {...stylex.props(s.openStatus)}><span {...stylex.props(s.greenDot)}/> Inscrições abertas</span>}
          </div>
          <div><div {...stylex.props(s.cardCity)}><MapPin size={14}/>{op.municipio}</div><h4 {...stylex.props(s.cardTitle)}><button onClick={() => setDetails(op)} {...stylex.props(s.titleButton)}>{op.title}<ArrowUpRight size={16}/></button></h4><p {...stylex.props(s.cardLocal)}>{op.local}</p></div>
          <div {...stylex.props(s.timeBlock)}>
            <Clock3 size={17} />
            <div>
              <div {...stylex.props(s.timeText)}>
                {formatTime(commitment.inicio)}{startsEarlier && <span {...stylex.props(s.nextDay)}>{formatDay(commitment.inicio)}</span>}
                <span {...stylex.props(s.timeSeparator)}>às</span>
                {formatTime(commitment.fim)}{endsLater && <span {...stylex.props(s.nextDay)}>{formatDay(commitment.fim)}</span>}
              </div>
              <span {...stylex.props(s.timeHint)}>
                {travelMinutes > 0 ? `Apresentação até o retorno previsto · ${formatMinutes(travelMinutes)} de trajeto`
                  : op.modalidade === 'ACO' ? `${op.duracaoHoras} horas de serviço`
                  : `${op.quantidadeDiarias?.toLocaleString('pt-BR')} ${op.quantidadeDiarias === 1 ? 'diária' : 'diárias'}`}
              </span>
            </div>
          </div>
          <div {...stylex.props(s.cardVacancies)}><span><Users size={14}/><strong>{op.vagas}</strong> {op.vagas === 1 ? 'vaga' : 'vagas'}</span><span>{applicants.length} {applicants.length === 1 ? 'inscrito' : 'inscritos'}</span></div>
          {hasConflict && <div {...stylex.props(s.cardWarning)}><Info size={13}/> Horário coincide com outra inscrição</div>}
          <div {...stylex.props(s.cardAction)}>{renderAction(op,true)}</div>
        </article>;
      })}</div></section>)}
      <div {...stylex.props(s.listFootnote)}><ShieldCheck size={15}/><span>Você pode se inscrever em mais de uma extra. A seleção é realizada pelo gestor.</span></div>
    </div>

    <aside {...stylex.props(s.aside)} aria-label="Resumo pessoal">
      <section {...stylex.props(s.agenda)}><div {...stylex.props(s.asideHeading)}><h2 {...stylex.props(s.asideTitle)}>Sua agenda</h2><span {...stylex.props(s.iconTile)}><CalendarDays size={16}/></span></div><p {...stylex.props(s.asideSubtitle)}>Seus próximos compromissos</p>
        {selectedOps.length ? selectedOps.slice(0,2).map(({ op, period }) => <button key={op.id} onClick={() => setDetails(op)} {...stylex.props(s.agendaItem)}><div {...stylex.props(s.dayTile)}><span>{new Date(period.inicio).toLocaleDateString('pt-BR',{month:'short',timeZone:'America/Araguaina'}).replace('.','')}</span><strong>{new Date(period.inicio).toLocaleDateString('pt-BR',{day:'2-digit',timeZone:'America/Araguaina'})}</strong></div><div {...stylex.props(s.agendaItemText)}><span {...stylex.props(s.confirmed)}><CheckCircle2 size={11}/> Escalado</span><strong {...stylex.props(s.agendaCity)}>{op.municipio}</strong><span {...stylex.props(s.agendaTime)}>{formatTime(period.inicio)} – {formatTime(period.fim)}{dateKey(period.inicio) !== dateKey(period.fim) && ` · ${formatDay(period.fim)}`}</span></div><ChevronRight size={15}/></button>) : <p {...stylex.props(s.noAgenda)}>Quando você for selecionado, sua próxima extra aparecerá aqui.</p>}
        <div {...stylex.props(s.pending)}><span {...stylex.props(s.pendingNumber)}>{pendingCount.toString().padStart(2,'0')}</span><span>inscrições aguardando<br />seleção do gestor</span></div><button onClick={() => onNavigate(view === 'opportunities' ? 'registrations' : 'opportunities')} {...stylex.props(s.asideLink)}>{view === 'opportunities' ? 'Ver minhas inscrições' : 'Explorar oportunidades'}<ArrowRight size={14}/></button>
      </section>
      <section {...stylex.props(s.howItWorks)}><div {...stylex.props(s.howIcon)}><Compass size={21}/></div><h2 {...stylex.props(s.asideTitle)}>Da inscrição à missão</h2><p {...stylex.props(s.asideSubtitle)}>Um processo simples e transparente.</p><ol {...stylex.props(s.steps)}>{[{title:'Encontre sua extra',description:'Confira os locais, os horários e as vagas disponíveis.'},{title:'Registre seu interesse',description:'Inscreva-se nas oportunidades que combinam com sua agenda.'},{title:'Acompanhe a seleção',description:'O gestor define a escala. Confira o resultado por aqui.'}].map((step,i) => <li key={step.title} {...stylex.props(s.step)}><span {...stylex.props(s.stepNumber)}>{i+1}</span><div><h3 {...stylex.props(s.stepTitle)}>{step.title}</h3><p {...stylex.props(s.stepDescription)}>{step.description}</p></div></li>)}</ol></section>
      <div {...stylex.props(s.supportNote)}><ShieldCheck size={21}/><div><strong>Juntos, protegemos mais.</strong><p>8º Batalhão da Polícia Militar<br/>Serra do Estrondo · Tocantins</p></div></div>
    </aside></div>

    <Modal open={!!detailOp} onOpenChange={open => !open && setDetails(null)} title={detailOp?.title ?? 'Detalhes da extra'} description={detailOp?.municipio} footer={detailOp && <>{detailInscription?.status === 'aguardando' && detailOp.situacao === 'aberta' && <Button variant="ghost" onClick={() => setCancel(detailOp)}>Retirar candidatura</Button>}<Button variant="secondary" onClick={() => setDetails(null)}>Voltar</Button>{!detailInscription && detailOp.situacao === 'aberta' && <Button onClick={() => registerFor(detailOp)}>Quero me inscrever<ArrowRight size={16}/></Button>}</>}>
      {detailOp && detailPeriod && <div {...stylex.props(s.detailContent)}>
        <div {...stylex.props(s.detailTags)}>
          <Badge tone={detailOp.modalidade === 'ACO' ? 'blue' : 'amber'}>
            {detailOp.modalidade === 'ACO' ? `ACO · ${detailOp.duracaoHoras} horas`
              : `${detailOp.quantidadeDiarias?.toLocaleString('pt-BR')} ${detailOp.quantidadeDiarias === 1 ? 'diária' : 'diárias'}`}
          </Badge>
          {detailOp.modalidade === 'ACO' && <Badge tone={detailOp.filaAco === 'disputada' ? 'amber' : 'neutral'}>{ACO_QUEUE_LABELS[detailOp.filaAco ?? 'comum']}</Badge>}
          {detailTravel && <Badge>Com deslocamento</Badge>}
          <Badge tone={detailOp.situacao === 'aberta' ? 'green':'neutral'}>{detailOp.situacao === 'aberta' ? 'Inscrições abertas' : 'Escala definida'}</Badge>
        </div>
        <EventCover image={getOpportunityImage(detailOp, eventImages)} />
        <div {...stylex.props(s.detailInfoGrid)}>
          <Detail label="Início do serviço" value={`${formatDay(detailOp.inicio)} · ${formatTime(detailOp.inicio)}`} />
          <Detail label="Término do serviço" value={`${formatDay(detailOp.fim)} · ${formatTime(detailOp.fim)}`} />
          <Detail label="Local de apresentação" value={detailOp.local} />
          <Detail label="Vagas" value={String(detailOp.vagas)} />
          {detailTravel && detailOp.duracaoHoras && <>
            <Detail label="Horário de apresentação" value={`${formatDay(detailPeriod.inicio)} · ${formatTime(detailPeriod.inicio)}`} />
            <Detail label="Retorno previsto" value={`${formatDay(detailPeriod.fim)} · ${formatTime(detailPeriod.fim)}`} />
            <Detail label="Tempo total previsto" value={formatMinutes(detailOp.duracaoHoras * 60 + getAcoTravelMinutes(detailOp))} />
            <Detail label="Trajeto previsto" value={`${formatMinutes(detailTravel.idaMinutos)} de ida · ${formatMinutes(detailTravel.voltaMinutos)} de volta`} />
          </>}
        </div>
        <OpportunityVolunteers data={data} opportunityId={detailOp.id} />
        {detailTravel && getAcoTravelMinutes(detailOp) >= ACO_TRAVEL_CREDIT_MINUTES &&
          <Notice>O deslocamento vale 1 crédito de participação quando o gestor confirma a execução.</Notice>}
        <div><h3 {...stylex.props(s.detailLabel)}>Orientações para o serviço</h3><p {...stylex.props(s.instructions)}>{detailOp.orientacoes || 'Apresente-se no local e horário indicados. Outras orientações serão repassadas pelo gestor.'}</p></div>{detailExecution ? <Notice tone={detailExecution.tone === 'neutral' ? 'blue' : detailExecution.tone}><strong>{detailExecution.label}.</strong><br />{detailExecution.description}</Notice> : detailInscription ? <Notice tone={detailInscription.status === 'escalado' ? 'green':detailInscription.status === 'aguardando' ? 'amber':'blue'}><strong>{detailInscription.status === 'escalado' ? 'Você está escalado.' : detailInscription.status === 'aguardando' ? 'Sua inscrição está aguardando seleção.' : 'Você não foi selecionado para esta extra.'}</strong><br/>{detailInscription.status === 'escalado' ? 'Confira o local de apresentação e as orientações antes do serviço.' : detailInscription.status === 'aguardando' ? 'A inscrição registra seu interesse e não garante uma vaga.' : 'Explore outras oportunidades e registre seu interesse.'}</Notice> : <Notice>A inscrição registra seu interesse. A definição da escala é feita pelo gestor, mesmo quando o número de inscritos supera as vagas.</Notice>}
      </div>}
    </Modal>
    <Modal open={!!conflict} onOpenChange={open=>!open && setConflict(null)} title="Um horário para conferir" description="Você pode demonstrar interesse, mas não poderá ser escalado em duas extras ao mesmo tempo." footer={<><Button variant="secondary" onClick={()=>setConflict(null)}>Voltar</Button><Button onClick={()=>conflict && registerFor(conflict,true)}>Confirmar interesse</Button></>}>
      {conflict && <div {...stylex.props(s.detailContent)}>
        <Notice tone="amber"><strong>{conflict.title}</strong> coincide com outra inscrição ou escala sua. O gestor verificará a disponibilidade na seleção.</Notice>
        {getConflicts(data, conflict, DEMO_MILITAR_ID).map((op) => {
          const period = getCommitmentPeriod(op);
          return <div key={op.id} {...stylex.props(s.conflictItem)}>
            <strong>{op.title} · {op.municipio}</strong>
            <span>{formatDay(period.inicio)} · {formatTime(period.inicio)} a {formatDay(period.fim)} · {formatTime(period.fim)}</span>
          </div>;
        })}
      </div>}
    </Modal>
    <Modal open={!!cancel} onOpenChange={open=>!open && setCancel(null)} title="Retirar sua candidatura?" description={cancel?.title} footer={<><Button variant="secondary" onClick={()=>setCancel(null)}>Manter inscrição</Button><Button variant="danger" onClick={()=>cancel && withdrawFrom(cancel)}>Retirar candidatura</Button></>}><p>Seu nome sairá da lista de voluntários desta extra. Você poderá se inscrever novamente enquanto a seleção estiver aberta.</p></Modal>
  </>;
}

function Stat({ icon, value, label, detail }: {icon:React.ReactNode;value:number;label:string;detail:string}) {return <div {...stylex.props(s.stat)}><div {...stylex.props(s.statIcon)}>{icon}</div><div><div {...stylex.props(s.statTop)}><strong {...stylex.props(s.statValue)}>{value.toString().padStart(2,'0')}</strong><span {...stylex.props(s.statLabel)}>{label}</span></div><p {...stylex.props(s.statDetail)}>{detail}</p></div></div>;}
function Detail({label,value}:{label:string;value:string}) { return <div><h3 {...stylex.props(s.detailLabel)}>{label}</h3><p {...stylex.props(s.detailValue)}>{value}</p></div>; }
function dayHeading(iso:string) { const date = new Date(iso); const today = dateKey(new Date().toISOString()); const tomorrow = dateKey(new Date(Date.now()+86400000).toISOString()); const key = dateKey(iso); const prefix = key === today ? 'Hoje' : key === tomorrow ? 'Amanhã' : date.toLocaleDateString('pt-BR',{weekday:'long',timeZone:'America/Araguaina'}); return `${prefix.charAt(0).toUpperCase()+prefix.slice(1)}, ${date.toLocaleDateString('pt-BR',{day:'2-digit',month:'long',timeZone:'America/Araguaina'})}`; }

const s = stylex.create({
  hero: { backgroundColor: tokens.navy, backgroundImage: 'linear-gradient(115deg, #152c51 0%, #1c3e6c 72%, #214879 100%)', borderRadius: 16, padding: {default:'29px 34px','@media (max-width: 600px)':'26px 22px'}, color:'white', position:'relative', overflow:'hidden', minHeight:220, display:'flex', justifyContent:'space-between' },
  heroCopy: { position:'relative', zIndex:1, maxWidth:470 },
  heroEyebrow: {display:'flex',alignItems:'center',gap:8,fontSize:11,fontWeight:700,letterSpacing:'0.15em',color:'#c7d5eb',marginBottom:14},
  heroDot: {width:5,height:5,borderRadius:'50%',backgroundColor:'#f1c34e'},
  heroTitle: {fontSize:{default:32,'@media (max-width: 600px)':27},fontWeight:600,lineHeight:1.2,letterSpacing:'-0.035em'},
  heroDescription: {fontSize:12,color:'#c0d0e6',marginTop:12},
  heroLink: {display:'inline-flex',alignItems:'center',gap:10,minHeight:44,padding:0,borderWidth:0,borderStyle:'none',backgroundColor:'transparent',color:'#f5d36c',fontSize:12,fontWeight:600,marginTop:9},
  heroArt:{position:'absolute',right:12,top:0,width:330,height:'100%',display:{default:'flex','@media (max-width: 650px)':'none'},alignItems:'center',justifyContent:'center'},
  lineArt:{position:'absolute',right:-22,top:0,height:'100%'},
  artSeal:{position:'relative',display:'flex',alignItems:'center',gap:16,color:'#d2dfed',transform:'rotate(-5deg)'},
  sealCaption:{fontSize:12,letterSpacing:'0.15em',lineHeight:1.9},
  artTag:{position:'absolute',bottom:31,right:49,display:'flex',alignItems:'center',gap:7,fontSize:10,color:'#afc2db',letterSpacing:'0.13em'},
  smallGoldDot:{width:4,height:4,borderRadius:'50%',backgroundColor:'#f5d36c'},
  stats:{display:'grid',gridTemplateColumns:{default:'repeat(3, 1fr)','@media (max-width: 700px)':'1fr'},marginBlock:24,backgroundColor:'white',borderWidth:1,borderStyle:'solid',borderColor:tokens.border,borderRadius:12},
  stat:{display:'flex',alignItems:'center',gap:14,padding:{default:'19px 24px','@media (max-width: 1200px)':'16px'},borderRightWidth:{default:1,':last-child':0,'@media (max-width: 700px)':0},borderRightStyle:'solid',borderRightColor:tokens.border},
  statIcon:{width:44,height:44,borderRadius:11,backgroundColor:'#f1f5fc',color:tokens.blue,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0},
  statTop:{display:'flex',alignItems:'baseline',gap:9,flexWrap:'wrap'},
  statValue:{fontSize:25,fontWeight:600,letterSpacing:'-0.04em',lineHeight:1.2},
  statLabel:{fontSize:12,fontWeight:500,color:'#55647a'},
  statDetail:{fontSize:12,color:tokens.muted,marginTop:3},
  bodyGrid:{display:'grid',gridTemplateColumns:{default:'minmax(0, 1fr) 264px','@media (max-width: 1200px)':'minmax(0, 1fr)','@media (min-width: 1650px)':'minmax(0, 1fr) 288px'},gap:26,alignItems:'start'},
  mainColumn:{minWidth:0},
  sectionHeading:{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:18,scrollMarginTop:24},
  sectionTitle:{fontSize:19,letterSpacing:'-0.025em',fontWeight:600},
  sectionSubtitle:{fontSize:12,color:tokens.muted,marginTop:4},
  sectionIcon:{color:'#78879a'},
  filterBox:{padding:16,backgroundColor:'white',borderRadius:12,borderWidth:1,borderStyle:'solid',borderColor:tokens.border},
  searchWrap:{position:'relative',display:'flex',alignItems:'center'},
  searchIcon:{position:'absolute',left:13,color:'#8290a3',pointerEvents:'none'},
  search:{width:'100%',padding:'12px 42px',fontSize:12,minHeight:44,borderWidth:1,borderStyle:'solid',borderColor:tokens.inputBorder,borderRadius:7,backgroundColor:'#fafbfd',color:tokens.text},
  searchClear:{position:'absolute',right:0,display:'grid',placeItems:'center',width:44,height:44,borderWidth:0,borderStyle:'none',backgroundColor:'transparent',color:tokens.muted},
  filterGrid:{display:'grid',gridTemplateColumns:{default:'repeat(3, minmax(0, 1fr))','@media (max-width: 600px)':'1fr'},gap:12,marginTop:13},
  activeFilters:{display:'flex',alignItems:'center',gap:7,flexWrap:'wrap',marginTop:8},
  resultsHeading:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap',fontSize:12,color:tokens.muted,marginBlock:20},
  sortHint:{display:'flex',alignItems:'center',gap:5,fontSize:11},
  dateGroup:{marginBottom:23},
  dateHeader:{display:'flex',alignItems:'center',gap:8,color:tokens.muted,fontSize:12,marginBottom:12},
  dateTitle:{fontSize:12,fontWeight:600,color:'#56677e'},
  dateLine:{height:1,backgroundColor:tokens.border,flex:1},
  cardGrid:{display:'grid',gridTemplateColumns:{default:'repeat(2, minmax(0, 1fr))','@media (max-width: 670px)':'1fr'},gap:14},
  card:{display:'flex',flexDirection:'column',gap:17,padding:20,borderWidth:1,borderStyle:'solid',borderColor:tokens.border,borderRadius:12,backgroundColor:'white',minWidth:0,boxShadow:{default:'0 2px 3px #1c355004',':hover':'0 6px 18px #1c35500c'},transition:'box-shadow 150ms ease'},
  selectedCard:{borderColor:'#a4d4b9'},
  cardTop:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:6,flexWrap:'wrap'},
  openStatus:{display:'inline-flex',alignItems:'center',gap:5,fontSize:11,color:tokens.green},
  greenDot:{height:4,width:4,borderRadius:'50%',backgroundColor:tokens.green},
  cardCity:{display:'flex',alignItems:'center',gap:5,fontSize:12,color:tokens.muted,marginBottom:5},
  cardTitle:{fontSize:15,fontWeight:600,letterSpacing:'-0.015em'},
  titleButton:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,width:'100%',textAlign:'left',padding:0,color:{default:tokens.text,':hover':tokens.blue},backgroundColor:'transparent',borderWidth:0,borderStyle:'none',fontSize:'inherit',fontWeight:'inherit',fontFamily:'inherit',minHeight:44,overflowWrap:'anywhere'},
  cardLocal:{overflowWrap:'anywhere',fontSize:12,color:tokens.muted,marginTop:3},
  timeBlock:{display:'flex',alignItems:'center',gap:11,backgroundColor:'#f7f9fc',borderRadius:7,padding:'12px',color:'#66778f'},
  timeText:{fontSize:14,fontWeight:600,color:tokens.text,display:'flex',alignItems:'center',flexWrap:'wrap',gap:5},
  timeSeparator:{fontSize:12,fontWeight:400,color:tokens.muted,paddingInline:2},
  nextDay:{fontSize:10,color:'#5f6e84',backgroundColor:'#e8eef6',borderRadius:3,padding:'2px 4px',marginLeft:3,whiteSpace:'nowrap'},
  timeHint:{fontSize:11,color:tokens.muted,display:'block',marginTop:2},
  cardVacancies:{display:'flex',alignItems:'center',justifyContent:'space-between',fontSize:12,color:tokens.muted},
  cardWarning:{display:'flex',gap:6,color:tokens.amber,fontSize:12,marginTop:-6},
  cardAction:{marginTop:'auto'},
  listFootnote:{display:'flex',alignItems:'flex-start',justifyContent:'center',gap:7,fontSize:12,color:tokens.muted,padding:'8px 4px 20px'},
  aside:{display:'flex',flexDirection:'column',gap:18,'@media (max-width: 1200px)':{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))'},'@media (max-width: 670px)':{display:'flex'}},
  agenda:{padding:21,borderWidth:1,borderStyle:'solid',borderColor:tokens.border,borderRadius:12,backgroundColor:'white'},
  asideHeading:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10},
  asideTitle:{fontSize:14,fontWeight:600,letterSpacing:'-0.015em'},
  iconTile:{display:'inline-flex',padding:6,borderRadius:6,backgroundColor:tokens.blueSoft,color:tokens.blue},
  asideSubtitle:{fontSize:12,color:tokens.muted,marginTop:3},
  agendaItem:{display:'flex',alignItems:'center',gap:10,padding:'17px 0',marginTop:5,width:'100%',textAlign:'left',borderWidth:0,borderStyle:'none',backgroundColor:'transparent',color:tokens.muted},
  dayTile:{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',backgroundColor:'#f1f5fc',color:tokens.blue,minWidth:45,height:55,borderRadius:7,fontSize:11,textTransform:'uppercase'},
  agendaItemText:{display:'flex',flexDirection:'column',alignItems:'flex-start',gap:3,flex:1,minWidth:0},
  confirmed:{display:'flex',alignItems:'center',gap:4,color:tokens.green,fontSize:11},
  agendaCity:{fontSize:12,fontWeight:600,color:tokens.text},
  agendaTime:{fontSize:12,color:tokens.muted},
  noAgenda:{fontSize:12,color:tokens.muted,paddingBlock:20},
  pending:{display:'flex',alignItems:'center',gap:11,padding:'12px',borderRadius:8,backgroundColor:'#f7f9fc',fontSize:12,color:tokens.muted},
  pendingNumber:{fontSize:25,fontWeight:500,color:tokens.text,letterSpacing:'-0.04em'},
  asideLink:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:6,width:'100%',borderWidth:0,borderStyle:'none',backgroundColor:'transparent',color:tokens.blue,fontSize:12,fontWeight:500,padding:'16px 0 0',minHeight:44},
  howItWorks:{backgroundColor:'#eef3fb',borderWidth:1,borderStyle:'solid',borderColor:'#e2eaf6',borderRadius:12,padding:21},
  howIcon:{display:'flex',alignItems:'center',justifyContent:'center',width:36,height:36,borderRadius:9,backgroundColor:'white',color:tokens.blue,marginBottom:13},
  steps:{display:'flex',flexDirection:'column',gap:19,padding:0,margin:'21px 0 0',listStyle:'none'},
  step:{display:'flex',gap:10},
  stepNumber:{display:'flex',alignItems:'center',justifyContent:'center',borderRadius:'50%',width:22,height:22,flexShrink:0,backgroundColor:'white',color:tokens.blue,fontWeight:600,fontSize:12,borderWidth:1,borderStyle:'solid',borderColor:'#d9e4f5'},
  stepTitle:{fontSize:12,fontWeight:600,marginTop:2},
  stepDescription:{fontSize:12,lineHeight:1.7,color:tokens.muted,marginTop:4},
  supportNote:{display:'flex',gap:11,padding:'8px 6px',color:'#5f6e84',fontSize:12,lineHeight:1.8},
  pageHeading:{display:'flex',justifyContent:'space-between',alignItems:'center',gap:20,flexWrap:'wrap',marginBottom:28},
  eyebrow:{color:tokens.blue,fontSize:12,letterSpacing:'0.14em',fontWeight:600,marginBottom:8},
  pageTitle:{fontSize:30,fontWeight:600,letterSpacing:'-0.04em'},
  pageSubtitle:{fontSize:13,color:tokens.muted,marginTop:7},
  detailContent:{display:'flex',flexDirection:'column',gap:22},
  detailTags:{display:'flex',flexWrap:'wrap',gap:7},
  detailInfoGrid:{display:'grid',gridTemplateColumns:{default:'1fr 1fr','@media (max-width: 480px)':'1fr'},gap:22},
  detailLabel:{fontSize:12,fontWeight:500,color:tokens.muted,marginBottom:6},
  detailValue:{overflowWrap:'anywhere',fontSize:13,fontWeight:500},
  volunteers: { display: 'grid', gap: 10 },
  volunteerHeader: { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  volunteerHeading: { fontSize: 15, fontWeight: 700, color: tokens.text },
  volunteerCount: { fontSize: 13, color: tokens.muted },
  volunteerList: { listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 },
  volunteerRow: {
    display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 10px', minWidth: 0,
    padding: 8, borderRadius: 8, backgroundColor: tokens.bg,
  },
  volunteerAvatar: {
    position: 'relative', width: 44, height: 44, flexShrink: 0, overflow: 'hidden',
    display: 'grid', placeItems: 'center', borderRadius: '50%', backgroundColor: tokens.blueSoft,
    color: tokens.blue, fontSize: 13, fontWeight: 700,
  },
  volunteerImage: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' },
  volunteerName: { color: tokens.text, flexGrow: 1, minWidth: 0, fontSize: 14, fontWeight: 600, overflowWrap: 'anywhere' },
  volunteerBadges: { display: 'flex', flexWrap: 'wrap', gap: 6 },
  instructions:{overflowWrap:'anywhere',fontSize:13,lineHeight:1.8,whiteSpace:'pre-wrap'},
  conflictItem:{display:'flex',flexDirection:'column',gap:5,padding:14,backgroundColor:tokens.bg,borderRadius:8,fontSize:12},
});
