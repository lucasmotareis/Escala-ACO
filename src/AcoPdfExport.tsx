import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import * as stylex from '@stylexjs/stylex';
import { ArrowLeft, Download } from 'lucide-react';
import type { AcoPdfDocument } from './aco-pdf';
import { dateKey, formatTime } from './domain';
import type { AppData, Militar, Oportunidade } from './domain';
import { styles } from './manager.stylex';
import { Badge, Button, Checkbox, Field, Input, Notice, Textarea } from './ui';

type Props = {
  data: AppData;
  opportunity: Oportunidade;
  onBack: () => void;
  onNotify: (message: string) => void;
};

function collectTurns(data: AppData, current: Oportunidade) {
  const militaryById = new Map(data.militares.map(person => [person.id, person]));
  const militaryByTurn = new Map<string, Militar[]>();
  for (const inscription of data.inscricoes) {
    if (inscription.status !== 'escalado') continue;
    const militar = militaryById.get(inscription.militarId);
    if (!militar) continue;
    const people = militaryByTurn.get(inscription.oportunidadeId) ?? [];
    people.push(militar);
    militaryByTurn.set(inscription.oportunidadeId, people);
  }

  return data.oportunidades
    .filter(turn => turn.modalidade === 'ACO' && turn.situacao === 'definida' && turn.title === current.title)
    .flatMap(turn => {
      const people = militaryByTurn.get(turn.id);
      return people?.length ? [{ turn, people }] : [];
    })
    .sort((first, second) => Date.parse(first.turn.inicio) - Date.parse(second.turn.inicio));
}

function displayDate(iso: string) {
  return dateKey(iso).split('-').reverse().join('/');
}

function turnLabel(turn: Oportunidade) {
  const endDate = dateKey(turn.inicio) !== dateKey(turn.fim) ? ` de ${displayDate(turn.fim)}` : '';
  return `${displayDate(turn.inicio)} · ${formatTime(turn.inicio)} às ${formatTime(turn.fim)}${endDate}`;
}

function filename(title: string, start: string) {
  const slug = title.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').slice(0, 70).replace(/^-|-$/g, '') || 'atividade';
  return `escala-aco-${slug}-${dateKey(start)}.pdf`;
}

async function loadPdfAsset(path: string, signal: AbortSignal) {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error('Recurso do PDF indisponível.');
  return new Uint8Array(await response.arrayBuffer());
}

export function AcoPdfExport({ data, opportunity, onBack, onNotify }: Props) {
  const [includedIds, setIncludedIds] = useState<string[]>([opportunity.id]);
  const [sgd, setSgd] = useState('');
  const [uniforme, setUniforme] = useState('');
  const [equipamento, setEquipamento] = useState('');
  const [observacoes, setObservacoes] = useState(opportunity.orientacoes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const downloadRequest = useRef<AbortController | null>(null);
  const turns = collectTurns(data, opportunity);
  const includedTurns = turns.filter(({ turn }) => includedIds.includes(turn.id));

  useEffect(() => {
    headingRef.current?.focus();
    return () => downloadRequest.current?.abort();
  }, []);

  const toggleTurn = (id: string, checked: boolean) => {
    setIncludedIds(current => checked ? [...current, id] : current.filter(item => item !== id));
  };

  const download = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!includedTurns.length || downloadRequest.current) return;
    const request = new AbortController();
    downloadRequest.current = request;
    setBusy(true);
    setError('');

    const input: AcoPdfDocument = {
      titulo: opportunity.title,
      sgd: sgd.trim() || undefined,
      uniforme: uniforme.trim() || undefined,
      equipamento: equipamento.trim() || undefined,
      observacoes: observacoes.trim() || undefined,
      turnos: includedTurns.map(({ turn, people }) => ({
        inicio: turn.inicio,
        fim: turn.fim,
        municipio: turn.municipio,
        local: turn.local,
        militares: people.map(({ graduacao, nome }) => ({ graduacao, nome })),
      })),
    };

    try {
      const [{ createAcoPdf }, banner, normal, bold] = await Promise.all([
        import('./aco-pdf'),
        loadPdfAsset('/aco-cabecalho.jpg', request.signal).catch(() => undefined),
        loadPdfAsset('/fonts/LiberationSans-Regular.ttf', request.signal),
        loadPdfAsset('/fonts/LiberationSans-Bold.ttf', request.signal),
      ]);
      if (request.signal.aborted) return;
      const bytes = createAcoPdf(input, banner, { normal, bold });
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = filename(opportunity.title, includedTurns[0].turn.inicio);
      document.body.append(link);
      try {
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      onNotify('Escala em PDF gerada.');
    } catch {
      if (!request.signal.aborted) setError('Não foi possível gerar o PDF. Tente novamente.');
    } finally {
      if (!request.signal.aborted) {
        downloadRequest.current = null;
        setBusy(false);
      }
    }
  };

  return <form onSubmit={download} aria-busy={busy} {...stylex.props(styles.section)}>
    <div>
      <h3 ref={headingRef} tabIndex={-1} {...stylex.props(styles.reviewHeading)}>{opportunity.title}</h3>
      <p {...stylex.props(styles.small)}>Selecione os turnos que devem constar no documento.</p>
    </div>
    <div role="group" aria-label="Turnos da atividade" {...stylex.props(styles.applicantList)}>
      {turns.map(({ turn, people }) => {
        const included = includedIds.includes(turn.id);
        const current = turn.id === opportunity.id;
        const label = turnLabel(turn);
        return <div key={turn.id} {...stylex.props(styles.applicant, included && styles.applicantSelected)}>
          {!current && <Checkbox
            checked={included}
            disabled={busy}
            onCheckedChange={checked => toggleTurn(turn.id, checked)}
            ariaLabel={`Incluir turno de ${label} em ${turn.municipio}`}
          />}
          <div {...stylex.props(styles.applicantContent)}>
            <div {...stylex.props(styles.line)}>
              <strong {...stylex.props(styles.applicantName)}>{label}</strong>
              {current && <Badge tone="blue">Turno atual</Badge>}
            </div>
            <span {...stylex.props(styles.location)}>{turn.municipio} · {turn.local}</span>
            <span {...stylex.props(styles.small)}>{people.length} {people.length === 1 ? 'militar escalado' : 'militares escalados'}</span>
          </div>
        </div>;
      })}
    </div>
    <p role="status" {...stylex.props(styles.small)}>{includedTurns.length} {includedTurns.length === 1 ? 'turno no PDF' : 'turnos no PDF'}</p>
    <div {...stylex.props(styles.fields)}>
      <Field label="SGD (opcional)" htmlFor="aco-pdf-sgd">
        <Input id="aco-pdf-sgd" value={sgd} maxLength={80} onChange={event => setSgd(event.target.value)} />
      </Field>
      <Field label="Uniforme (opcional)" htmlFor="aco-pdf-uniforme">
        <Input id="aco-pdf-uniforme" value={uniforme} maxLength={500} onChange={event => setUniforme(event.target.value)} />
      </Field>
      <div {...stylex.props(styles.full)}>
        <Field label="Armamento e equipamento (opcional)" htmlFor="aco-pdf-equipamento">
          <Textarea id="aco-pdf-equipamento" value={equipamento} maxLength={1000} onChange={event => setEquipamento(event.target.value)} />
        </Field>
      </div>
      <div {...stylex.props(styles.full)}>
        <Field label="Observações (opcional)" htmlFor="aco-pdf-observacoes">
          <Textarea id="aco-pdf-observacoes" value={observacoes} maxLength={1500} onChange={event => setObservacoes(event.target.value)} />
        </Field>
      </div>
    </div>
    <Notice>O PDF é um modelo demonstrativo com os nomes dos militares escalados e os horários de serviço.</Notice>
    {error && <div role="alert"><Notice tone="red">{error}</Notice></div>}
    <div {...stylex.props(styles.footerSplit)}>
      <Button type="button" variant="secondary" disabled={busy} onClick={onBack}><ArrowLeft size={16} />Voltar ao resultado</Button>
      <Button type="submit" disabled={busy || !includedTurns.length}><Download size={16} />{busy ? 'Gerando PDF…' : 'Baixar PDF'}</Button>
    </div>
  </form>;
}
