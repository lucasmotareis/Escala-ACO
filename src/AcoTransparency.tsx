import { useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { ArrowRight, BarChart3, CalendarCheck2, Clock3, FileText, ShieldCheck } from 'lucide-react';
import {
  ACO_TRAVEL_CREDIT_MINUTES,
  DEMO_MILITAR_ID,
  formatMinutes,
  formatTime,
  getAcoReport,
  type AcoDemand,
  type AcoReportEntry,
  type AcoReportPeriod,
  type AcoReportRow,
  type AppData,
} from './domain';
import { Badge, Button, EmptyState, Field, Modal, Select } from './ui';
import { s } from './aco-transparency.stylex';

const PERIODS = [
  { value: '90d', label: 'Últimos 90 dias' },
  { value: 'month', label: 'Mês atual' },
  { value: 'year', label: 'Ano atual' },
  { value: 'all', label: 'Todo o histórico' },
] satisfies { value: AcoReportPeriod; label: string }[];

const SORT_OPTIONS = [
  { value: 'realizadas', label: 'Quantidade de ACOs' },
  { value: 'horas', label: 'Horas cumpridas' },
];

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'America/Araguaina',
});

const numberFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

const EXECUTION_LABELS = {
  realizada: { label: 'Realizada', tone: 'green' },
  'nao-realizada': { label: 'Não realizada', tone: 'neutral' },
  'a-confirmar': { label: 'A confirmar', tone: 'amber' },
} as const;

type SortOrder = 'realizadas' | 'horas';

type Props = {
  data: AppData;
  role: 'militar' | 'gestor';
};

export default function AcoTransparency({ data, role }: Props) {
  const [period, setPeriod] = useState<AcoReportPeriod>('90d');
  const [sortOrder, setSortOrder] = useState<SortOrder>('realizadas');
  const [detailId, setDetailId] = useState<string | null>(null);

  const manager = role === 'gestor';
  const { rows, demand } = getAcoReport(data, period);
  const periodLabel = PERIODS.find((option) => option.value === period)?.label ?? PERIODS[0].label;
  const myRow = rows.find(({ militar }) => militar.id === DEMO_MILITAR_ID);
  const detail = manager || detailId === DEMO_MILITAR_ID
    ? rows.find(({ militar }) => militar.id === detailId)
    : undefined;
  const sortedRows = [...rows].sort((first, second) =>
    second[sortOrder] - first[sortOrder] || first.militar.nome.localeCompare(second.militar.nome, 'pt-BR'),
  );

  const totalCompleted = rows.reduce((sum, row) => sum + row.realizadas, 0);
  const totalHours = rows.reduce((sum, row) => sum + row.horas, 0);

  return (
    <div {...stylex.props(s.page)}>
      <header {...stylex.props(s.hero)}>
        <div {...stylex.props(s.heroContent)}>
          <span {...stylex.props(s.eyebrow)}>
            <ShieldCheck size={15} aria-hidden="true" />
            Histórico do batalhão
          </span>
          <h1 {...stylex.props(s.title)}>Transparência de ACOs</h1>
          <p {...stylex.props(s.intro)}>
            Acompanhe a distribuição das extras e entenda como funciona o rodízio de vagas.
          </p>
        </div>
        <div {...stylex.props(s.rule)}>
          <span {...stylex.props(s.ruleHeading)}>Regra do rodízio</span>
          <div {...stylex.props(s.ruleValues)}>
            <span><strong>6h</strong> = 1 ponto</span>
            <span><strong>12h</strong> = 2 pontos</span>
          </div>
          <p {...stylex.props(s.ruleCaption)}>Na fila comum, menos pontos dão prioridade. Na disputada, contam primeiro as vagas disputadas recebidas e depois os créditos.</p>
        </div>
      </header>

      {!manager && myRow && (
        <section aria-labelledby="aco-own-score" {...stylex.props(s.panel, s.ownScore)}>
          <div>
            <h2 id="aco-own-score" {...stylex.props(s.sectionTitle)}>Meu rodízio</h2>
            <p {...stylex.props(s.caption)}>Realizadas nos últimos 90 dias e reservas válidas.</p>
          </div>
          <ScoreBreakdown row={myRow} />
          <Button variant="secondary" onClick={() => setDetailId(DEMO_MILITAR_ID)}>
            <FileText size={16} aria-hidden="true" />
            Ver meu extrato
          </Button>
        </section>
      )}

      <section aria-labelledby="aco-distribution" {...stylex.props(s.panel)}>
        <div {...stylex.props(s.reportHeading)}>
          <div>
            <h2 id="aco-distribution" {...stylex.props(s.sectionTitle)}>Distribuição de ACOs</h2>
            <p {...stylex.props(s.caption)}>Serviços com execução confirmada pelo gestor.</p>
          </div>
          <div {...stylex.props(s.filters)}>
            <Field label="Período do relatório" htmlFor="aco-report-period">
              <Select
                id="aco-report-period"
                ariaLabel="Período do relatório"
                options={PERIODS}
                value={period}
                onValueChange={(value) => setPeriod(value as AcoReportPeriod)}
              />
            </Field>
            <Field label="Ordenar por" htmlFor="aco-report-order">
              <Select
                id="aco-report-order"
                ariaLabel="Ordenar por"
                options={SORT_OPTIONS}
                value={sortOrder}
                onValueChange={(value) => setSortOrder(value as SortOrder)}
              />
            </Field>
          </div>
        </div>

        <div {...stylex.props(s.periodSummary)} role="status">
          <span {...stylex.props(s.periodLabel)}>{periodLabel}</span>
          <span {...stylex.props(s.periodMetric)}>
            <CalendarCheck2 size={15} aria-hidden="true" />
            <strong>{totalCompleted}</strong> {totalCompleted === 1 ? 'ACO realizada' : 'ACOs realizadas'}
          </span>
          <span {...stylex.props(s.periodMetric)}>
            <Clock3 size={15} aria-hidden="true" />
            <strong>{totalHours}h</strong> cumpridas
          </span>
        </div>

        {manager && (
          <p {...stylex.props(s.scoreNote)}>
            O rodízio usa os últimos 90 dias e as reservas válidas, independentemente do período do relatório.
          </p>
        )}

        {rows.length > 0 ? (
          <table role="table" aria-labelledby="aco-distribution" {...stylex.props(s.table)}>
            <thead role="rowgroup" {...stylex.props(s.tableHead)}>
              <tr role="row">
                <th role="columnheader" scope="col" {...stylex.props(s.columnHeading)}>Militar</th>
                <th
                  role="columnheader"
                  scope="col"
                  aria-sort={sortOrder === 'realizadas' ? 'descending' : undefined}
                  {...stylex.props(s.columnHeading, s.numericHeading)}
                >
                  ACOs realizadas
                </th>
                <th
                  role="columnheader"
                  scope="col"
                  aria-sort={sortOrder === 'horas' ? 'descending' : undefined}
                  {...stylex.props(s.columnHeading, s.numericHeading)}
                >
                  Horas cumpridas
                </th>
                {manager && <th role="columnheader" scope="col" {...stylex.props(s.columnHeading)}>Rodízio</th>}
                {manager && <th role="columnheader" scope="col" {...stylex.props(s.columnHeading)}>Extrato</th>}
              </tr>
            </thead>
            <tbody role="rowgroup" {...stylex.props(s.tableBody)}>
              {sortedRows.map((row) => {
                const { militar, realizadas, horas } = row;
                const own = militar.id === DEMO_MILITAR_ID && !manager;
                return (
                  <tr key={militar.id} role="row" {...stylex.props(s.tableRow, own && s.currentRow)}>
                    <th scope="row" role="rowheader" {...stylex.props(s.cell, s.nameCell)}>
                      <div {...stylex.props(s.person)}>
                        <span aria-hidden="true" {...stylex.props(s.avatar)}>{militar.initials}</span>
                        <div {...stylex.props(s.identity)}>
                          <span>{militar.nome}</span>
                          <span {...stylex.props(s.rank)}>
                            {militar.graduacao}{own && ' · Você'}
                          </span>
                        </div>
                      </div>
                    </th>
                    <td role="cell" {...stylex.props(s.cell, s.metricCell)}>
                      <span aria-hidden="true" {...stylex.props(s.mobileLabel)}>ACOs realizadas</span>
                      <strong>{realizadas}</strong>
                    </td>
                    <td role="cell" {...stylex.props(s.cell, s.metricCell)}>
                      <span aria-hidden="true" {...stylex.props(s.mobileLabel)}>Horas cumpridas</span>
                      <strong>{horas}h</strong>
                    </td>
                    {manager && (
                      <td role="cell" {...stylex.props(s.cell, s.scoreCell)}>
                        <span aria-hidden="true" {...stylex.props(s.mobileLabel)}>Rodízio</span>
                        <strong {...stylex.props(s.pointTotal)}>{row.totalPontos} pts na comum</strong>
                        <span {...stylex.props(s.pointParts)}>
                          {row.pontosRealizados} realizados · {row.pontosReservados} reservados
                        </span>
                        <span {...stylex.props(s.pointParts)}>
                          {row.disputa.vagasDisputadas} {row.disputa.vagasDisputadas === 1 ? 'vaga disputada' : 'vagas disputadas'}
                          {' · '}{row.disputa.creditos} {row.disputa.creditos === 1 ? 'crédito' : 'créditos'}
                        </span>
                      </td>
                    )}
                    {manager && (
                      <td role="cell" {...stylex.props(s.cell, s.actionCell)}>
                        <Button
                          variant="ghost"
                          compact
                          aria-label={`Ver extrato de ${militar.nome}`}
                          onClick={() => setDetailId(militar.id)}
                        >
                          Ver extrato <ArrowRight size={14} aria-hidden="true" />
                        </Button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div {...stylex.props(s.emptyWrap)}>
            <EmptyState
              icon={<CalendarCheck2 size={24} aria-hidden="true" />}
              title="Nenhum militar cadastrado"
              description="Os totais aparecem quando há militares no batalhão."
            />
          </div>
        )}
      </section>

      {manager && <DemandComparison demand={demand} />}

      {detail && (
        <Modal
          open
          onOpenChange={(open) => { if (!open) setDetailId(null); }}
          title={manager ? `Extrato de ${detail.militar.nome}` : 'Meu extrato de ACOs'}
          description="Rodízio e histórico de execução."
          footer={<Button variant="secondary" onClick={() => setDetailId(null)}>Fechar</Button>}
          wide
        >
          <div {...stylex.props(s.detail)}>
            <section aria-labelledby="aco-score-statement" {...stylex.props(s.detailSection)}>
              <div>
                <h3 id="aco-score-statement" {...stylex.props(s.sectionTitle)}>Rodízio de vagas</h3>
                <p {...stylex.props(s.caption)}>
                  As vagas atribuídas entram na conta até o gestor confirmar a execução. ACO comum confirmada vale 1 crédito.
                  Deslocamento obrigatório de pelo menos {formatMinutes(ACO_TRAVEL_CREDIT_MINUTES)} no total vale mais 1 após a confirmação.
                </p>
              </div>
              <ScoreBreakdown row={detail} />
              <ServiceList entries={detail.extrato} scored />
            </section>
            <section aria-labelledby="aco-execution-history" {...stylex.props(s.detailSection)}>
              <div>
                <h3 id="aco-execution-history" {...stylex.props(s.sectionTitle)}>Histórico de execução</h3>
                <p {...stylex.props(s.caption)}>{periodLabel} · por data de término</p>
              </div>
              <ServiceList entries={detail.historico} />
            </section>
          </div>
        </Modal>
      )}
    </div>
  );
}

function ScoreBreakdown({ row }: { row: AcoReportRow }) {
  return (
    <dl {...stylex.props(s.breakdown)}>
      <div {...stylex.props(s.breakdownItem)}>
        <dt>Pontos realizados</dt>
        <dd {...stylex.props(s.breakdownNumber)}>{row.pontosRealizados}</dd>
      </div>
      <div {...stylex.props(s.breakdownItem)}>
        <dt>Pontos reservados</dt>
        <dd {...stylex.props(s.breakdownNumber)}>{row.pontosReservados}</dd>
      </div>
      <div {...stylex.props(s.breakdownItem, s.breakdownTotal)}>
        <dt>Pontos na comum</dt>
        <dd {...stylex.props(s.breakdownNumber, s.breakdownTotalNumber)}>{row.totalPontos}</dd>
      </div>
      <div {...stylex.props(s.breakdownItem)}>
        <dt>Vagas disputadas</dt>
        <dd {...stylex.props(s.breakdownNumber)}>{row.disputa.vagasDisputadas}</dd>
      </div>
      <div {...stylex.props(s.breakdownItem)}>
        <dt>Créditos de participação</dt>
        <dd {...stylex.props(s.breakdownNumber)}>{row.disputa.creditos}</dd>
      </div>
    </dl>
  );
}

function ServiceList({ entries, scored = false }: { entries: AcoReportEntry[]; scored?: boolean }) {
  if (entries.length === 0) {
    return (
      <p {...stylex.props(s.listEmpty)}>
        {scored ? 'Nenhuma ACO compõe a pontuação atual.' : 'Nenhuma ACO atribuída terminou neste período.'}
      </p>
    );
  }

  return (
    <ul {...stylex.props(s.serviceList)}>
      {entries.map(({ opportunity, status, pontos, creditos }) => {
        const execution = EXECUTION_LABELS[status];
        return (
          <li key={opportunity.id} {...stylex.props(s.service)}>
            <div {...stylex.props(s.serviceCopy)}>
              <strong>{opportunity.title}</strong>
              <span {...stylex.props(s.caption)}>
                {opportunity.municipio} · {opportunity.local}
              </span>
              <span {...stylex.props(s.caption)}>
                Término em <time dateTime={opportunity.fim}>{dateFormatter.format(new Date(opportunity.fim))} às {formatTime(opportunity.fim)}</time>
                {' · ACO de '}{opportunity.duracaoHoras}h{opportunity.filaAco === 'disputada' && ' · Disputada'}
              </span>
            </div>
            <div {...stylex.props(s.serviceMeta)}>
              <Badge tone={execution.tone}>{execution.label}</Badge>
              {scored && (
                <span {...stylex.props(s.scoreEntry)}>
                  {pontos} {pontos === 1 ? 'ponto' : 'pontos'}
                  {status === 'a-confirmar' ? (pontos === 1 ? ' reservado' : ' reservados') : ''}
                  {creditos > 0 && ` · ${creditos} ${creditos === 1 ? 'crédito' : 'créditos'}`}
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function DemandComparison({ demand }: { demand: AcoDemand[] }) {
  const largestRatio = Math.max(1, ...demand.map(({ inscritos, vagas }) => vagas > 0 ? inscritos / vagas : 0));
  return (
    <section aria-labelledby="aco-demand" {...stylex.props(s.panel, s.demandPanel)}>
      <div {...stylex.props(s.demandHeading)}>
        <BarChart3 size={20} aria-hidden="true" {...stylex.props(s.demandIcon)} />
        <div>
          <h2 id="aco-demand" {...stylex.props(s.sectionTitle)}>Procura no período</h2>
          <p {...stylex.props(s.caption)}>
            Inscritos no fechamento divididos pelo total de vagas das ACOs com seleção encerrada e término no período. A procura fica fora do cálculo de pontos.
          </p>
        </div>
      </div>
      <div {...stylex.props(s.demandGrid)}>
        {([6, 12] as const).map((duration) => {
          const group = demand.find(({ duracaoHoras }) => duracaoHoras === duration);
          const ratio = group && group.vagas > 0 ? group.inscritos / group.vagas : null;
          return (
            <div key={duration} {...stylex.props(s.demandGroup)}>
              <div {...stylex.props(s.demandGroupHeading)}>
                <h3 {...stylex.props(s.demandDuration)}>ACO de {duration}h</h3>
                {ratio !== null && (
                  <span {...stylex.props(s.demandRatio)}>
                    <strong>{numberFormatter.format(ratio)}</strong> inscritos por vaga
                  </span>
                )}
              </div>
              {ratio !== null && group ? (
                <>
                  <div aria-hidden="true" {...stylex.props(s.barTrack)}>
                    <div {...stylex.props(s.barFill, duration === 12 && s.barLong, s.barWidth(ratio / largestRatio * 100))} />
                  </div>
                  <p {...stylex.props(s.caption)}>
                    {group.inscritos} {group.inscritos === 1 ? 'inscrito' : 'inscritos'}
                    {' · '}{group.vagas} {group.vagas === 1 ? 'vaga' : 'vagas'}
                    {' · '}{group.escalas} {group.escalas === 1 ? 'escala' : 'escalas'}
                  </p>
                </>
              ) : (
                <p {...stylex.props(s.caption)}>Nenhuma escala encerrada no período.</p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
