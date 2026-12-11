import { jsPDF } from 'jspdf';

export type AcoPdfPerson = {
  graduacao: string;
  nome: string;
  rg?: string;
  matricula?: string;
};

export type AcoPdfShift = {
  inicio: string;
  fim: string;
  municipio: string;
  local: string;
  militares: AcoPdfPerson[];
};

export type AcoPdfDocument = {
  titulo: string;
  sgd?: string;
  uniforme?: string;
  equipamento?: string;
  observacoes?: string;
  turnos: AcoPdfShift[];
};

export type AcoPdfFonts = {
  normal: Uint8Array;
  bold: Uint8Array;
};

const timeZone = 'America/Araguaina';
const calendarDate = new Intl.DateTimeFormat('pt-BR', {
  timeZone, day: '2-digit', month: '2-digit', year: 'numeric',
});
const weekday = new Intl.DateTimeFormat('pt-BR', { timeZone, weekday: 'long' });
const month = new Intl.DateTimeFormat('pt-BR', { timeZone, month: 'long', year: 'numeric' });
const time = new Intl.DateTimeFormat('pt-BR', {
  timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

const margin = 18;
const pageTop = 18;
const pageBottom = 277;
const tableFont = 9;
const tableLine = 3.8;
const cellPadding = 2;
const columnWidths = [29, 20, 79, 19, 27];
const columnLabels = ['POST./GRAD.', 'RG', 'NOME', 'MATR.', 'HORÁRIO'];

type TableRow = { cells: string[][]; height: number };

function fontData(bytes: Uint8Array): string {
  const chunkSize = 32768;
  const chunks: string[] = [];
  for (let start = 0; start < bytes.length; start += chunkSize) {
    chunks.push(String.fromCharCode(...bytes.subarray(start, start + chunkSize)));
  }
  return btoa(chunks.join(''));
}

export function createAcoPdf(input: AcoPdfDocument, logo?: Uint8Array, fonts?: AcoPdfFonts): Uint8Array {
  if (!input.turnos.length) throw new Error('Selecione pelo menos um turno para gerar a escala.');

  const shifts = input.turnos.map((shift) => {
    const start = new Date(shift.inicio);
    const end = new Date(shift.fim);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
      throw new Error('A escala contém um turno com horário inválido.');
    }
    return { ...shift, start, end };
  }).sort((a, b) => a.start.getTime() - b.start.getTime());

  const pdf = new jsPDF({ format: 'a4', unit: 'mm', compress: true, putOnlyUsedFonts: true });
  const fontFamily = fonts ? 'LiberationSans' : 'helvetica';
  if (fonts) {
    pdf.addFileToVFS('LiberationSans-Regular.ttf', fontData(fonts.normal));
    pdf.addFont('LiberationSans-Regular.ttf', fontFamily, 'normal');
    pdf.addFileToVFS('LiberationSans-Bold.ttf', fontData(fonts.bold));
    pdf.addFont('LiberationSans-Bold.ttf', fontFamily, 'bold');
  }
  const pageWidth = pdf.internal.pageSize.getWidth();
  const bodyWidth = columnWidths.reduce((sum, width) => sum + width, 0);
  const middle = pageWidth / 2;
  let cursor = pageTop;

  pdf.setProperties({ title: `Escala de serviço - ${input.titulo}`, subject: 'Escala de serviço ACO' });
  pdf.setLineWidth(0.22);

  function addPage() {
    pdf.addPage();
    cursor = pageTop;
  }

  function ensureSpace(height: number) {
    if (cursor + height > pageBottom) addPage();
  }

  function font(size: number, weight: 'normal' | 'bold' = 'normal') {
    pdf.setFont(fontFamily, weight);
    pdf.setFontSize(size);
  }

  function wrap(value: string, width: number): string[] {
    return pdf.splitTextToSize(value.trim().normalize('NFC'), width);
  }

  function flow(lines: string[], lineHeight: number, align: 'left' | 'center' = 'left') {
    for (const line of lines) {
      ensureSpace(lineHeight);
      pdf.text(line, align === 'center' ? middle : margin, cursor + lineHeight / 2, { align, baseline: 'middle' });
      cursor += lineHeight;
    }
  }

  function field(label: string, value?: string) {
    if (!value?.trim()) return;
    ensureSpace(10);
    font(10, 'bold');
    flow([label], 5);
    font(10);
    flow(wrap(value, bodyWidth), 4.7);
    cursor += 3;
  }

  function centeredBlock(lines: string[], lineHeight: number, fill: number, textColor: number) {
    const height = lines.length * lineHeight + 2 * cellPadding;
    pdf.setFillColor(fill, fill, fill);
    pdf.rect(margin, cursor, bodyWidth, height, 'FD');
    pdf.setTextColor(textColor);
    lines.forEach((line, index) => {
      pdf.text(line, middle, cursor + cellPadding + (index + 0.5) * lineHeight, { align: 'center', baseline: 'middle' });
    });
    pdf.setTextColor(0);
    cursor += height;
  }

  function cell(lines: string[], x: number, width: number, height: number, lineHeight: number, fill?: number) {
    if (fill !== undefined) pdf.setFillColor(fill, fill, fill);
    pdf.rect(x, cursor, width, height, fill === undefined ? 'S' : 'FD');
    const firstLine = cursor + (height - (lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, index) => {
      pdf.text(line, x + width / 2, firstLine + index * lineHeight, { align: 'center', baseline: 'middle' });
    });
  }

  if (logo?.length) {
    const dimensions = pdf.getImageProperties(logo);
    const bannerWidth = Math.min(114, 33 * dimensions.width / dimensions.height);
    const bannerHeight = bannerWidth * dimensions.height / dimensions.width;
    pdf.addImage(logo, 'JPEG', middle - bannerWidth / 2, 5, bannerWidth, bannerHeight);
  } else {
    font(17, 'bold');
    pdf.text('POLÍCIA MILITAR DO TOCANTINS', middle, 27, { align: 'center' });
  }
  cursor = 43;

  font(10);
  flow(['COMANDO REGIONAL DE POLICIAMENTO - 1ª REGIÃO', '8º BATALHÃO DE POLÍCIA MILITAR'], 4.6, 'center');
  cursor += 4;
  font(12, 'bold');
  const heading = 'ESCALA DE SERVIÇO';
  flow([heading], 6, 'center');
  const headingWidth = pdf.getTextWidth(heading);
  pdf.line(middle - headingWidth / 2, cursor - 0.8, middle + headingWidth / 2, cursor - 0.8);

  const periodStart = month.format(shifts[0].start);
  const finalEnd = new Date(Math.max(...shifts.map(({ end }) => end.getTime())));
  const periodEnd = month.format(finalEnd);
  const period = periodStart === periodEnd ? periodStart : `${periodStart} a ${periodEnd}`;
  font(10);
  flow(wrap(period.toLocaleUpperCase('pt-BR'), bodyWidth), 5, 'center');
  cursor += 7;
  font(12, 'bold');
  flow(wrap(input.titulo.toLocaleUpperCase('pt-BR'), bodyWidth), 6, 'center');
  if (input.sgd?.trim()) {
    font(9);
    flow(wrap(`SGD ${input.sgd}`, bodyWidth), 4.5, 'center');
  }
  cursor += 8;

  field('Uniforme', input.uniforme);
  field('Armamento e Equipamento', input.equipamento);
  field('Observações', input.observacoes);
  font(10, 'bold');
  flow(['Enquadramento'], 5);
  font(10);
  flow(['Apresentação no local e no horário indicados em cada turno.'], 5);
  cursor += 6;

  for (const shift of shifts) {
    const startDate = calendarDate.format(shift.start);
    const endDate = calendarDate.format(shift.end);
    const dateLabel = `${startDate} (${weekday.format(shift.start)})`;
    const hourLines = [
      `Das ${time.format(shift.start).replace(':', 'h')}`,
      `às ${time.format(shift.end).replace(':', 'h')}`,
      ...(startDate === endDate ? [] : [`de ${endDate}`]),
    ];
    const hourHeight = hourLines.length * tableLine + 2 * cellPadding;

    font(10, 'bold');
    const cityLines = wrap(shift.municipio.toLocaleUpperCase('pt-BR'), bodyWidth - 2 * cellPadding);
    font(9);
    const locationLines = shift.local.trim() ? wrap(shift.local, bodyWidth - 2 * cellPadding) : [];
    const shiftHeaderHeight = 9 + 3 + cityLines.length * 4.4 + 2 * cellPadding +
      (locationLines.length ? locationLines.length * 4.3 + 2 * cellPadding : 0) + 7;
    if (shiftHeaderHeight + hourHeight > pageBottom - pageTop) {
      throw new Error('O município e o local de apresentação são extensos demais para a tabela da escala.');
    }

    font(tableFont);
    const people: AcoPdfPerson[] = shift.militares.length ? shift.militares : [{ nome: 'Sem militares escalados', graduacao: '-' }];
    const maxLinesPerPage = Math.floor((pageBottom - pageTop - shiftHeaderHeight - 2 * cellPadding) / tableLine);
    const rows: TableRow[] = people.flatMap((person) => {
      const values = [person.graduacao, person.rg, person.nome, person.matricula];
      const cells = values.map((value, index) => wrap(value?.trim() || '-', columnWidths[index] - 2 * cellPadding));
      const lineCount = Math.max(...cells.map((lines) => lines.length));
      const segments: TableRow[] = [];
      for (let start = 0; start < lineCount; start += maxLinesPerPage) {
        const nextCells = cells.map((lines) => lines.slice(start, start + maxLinesPerPage));
        const height = Math.max(7, ...nextCells.map((lines) => lines.length * tableLine + 2 * cellPadding));
        segments.push({ cells: nextCells, height });
      }
      return segments;
    });

    let rowIndex = 0;
    while (rowIndex < rows.length) {
      ensureSpace(shiftHeaderHeight + Math.max(hourHeight, rows[rowIndex].height));
      font(12, 'bold');
      centeredBlock([dateLabel], 5, 0, 255);
      cursor += 3;
      font(10, 'bold');
      centeredBlock(cityLines, 4.4, 188, 0);
      if (locationLines.length) {
        font(9);
        centeredBlock(locationLines, 4.3, 242, 0);
      }

      font(8.5, 'bold');
      let columnX = margin;
      columnLabels.forEach((label, index) => {
        cell([label], columnX, columnWidths[index], 7, tableLine, 215);
        columnX += columnWidths[index];
      });
      cursor += 7;

      const segmentTop = cursor;
      const available = pageBottom - segmentTop;
      let totalRowHeight = 0;
      let segmentEnd = rowIndex;
      while (segmentEnd < rows.length && totalRowHeight + rows[segmentEnd].height <= available) {
        totalRowHeight += rows[segmentEnd].height;
        segmentEnd++;
      }
      if (segmentEnd === rowIndex) throw new Error('Há um registro extenso demais para a tabela da escala.');

      const tableHeight = Math.max(hourHeight, totalRowHeight);
      font(tableFont);
      while (rowIndex < segmentEnd) {
        const row = rows[rowIndex];
        const lastRow = rowIndex + 1 === segmentEnd;
        const height = row.height + (lastRow ? tableHeight - totalRowHeight : 0);
        columnX = margin;
        row.cells.forEach((lines, index) => {
          cell(lines, columnX, columnWidths[index], height, tableLine);
          columnX += columnWidths[index];
        });
        cursor += height;
        rowIndex++;
      }
      cursor = segmentTop;
      cell(hourLines, margin + bodyWidth - columnWidths[4], columnWidths[4], tableHeight, tableLine);
      cursor += tableHeight + 8;
    }
  }

  const totalPages = pdf.getNumberOfPages();
  for (let page = 1; page <= totalPages; page++) {
    pdf.setPage(page);
    font(8);
    pdf.text(`PÁGINA ${page} DE ${totalPages}`, pageWidth - margin, 8, { align: 'right' });
    pdf.setDrawColor(160);
    pdf.line(margin, 282, margin + bodyWidth, 282);
    pdf.setTextColor(90);
    pdf.text('MODELO DEMONSTRATIVO - SEM ASSINATURA DIGITAL', middle, 287, { align: 'center' });
    pdf.setTextColor(0);
  }

  return new Uint8Array(pdf.output('arraybuffer'));
}
