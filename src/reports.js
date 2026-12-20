import { CERTIFICATION_STATUS } from './config.js';

const LOGO_PATH = 'assets/nos-na-rede-logo.png';
const PUBLIC_LOGO_URL = 'https://tiagosobraldelima.github.io/nos-na-rede-dashboard/assets/nos-na-rede-logo.png';
const PRIORITY_REPORT_TITLE = 'Relatório — Atenção prioritária';
const TABLE_REPORT_TITLE = 'Relatório — Base analítica';
const CSV_SEPARATOR = ';';

// Cores dos PDFs, iguais às de css/base.css.
const PDF_INK = [26, 26, 26];
const PDF_BLUE = [0, 98, 125];
const PDF_RED = [179, 38, 30];
const PDF_STRIPE = [242, 243, 247];

function formatDateTime(value = new Date()) {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).format(value).replace(',', '');
}

function formatPercent(value) {
  return `${new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 1,
    maximumFractionDigits: 1
  }).format(Number(value) || 0)}%`;
}

function safeText(value, fallback = 'Não informado') {
  const text = String(value ?? '').trim();
  return text || fallback;
}

function percent(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 1000) / 10;
}

function reportFilename(slug, extension) {
  const date = new Date().toISOString().slice(0, 10);
  return `nos-na-rede-${slug}-${date}.${extension}`;
}

export function getPriorityStudents(students = []) {
  return [...students]
    .filter((student) => (
      student.situacao === CERTIFICATION_STATUS.naoApto
      || String(student.observacao ?? '').startsWith('Risco alto')
    ))
    .sort((a, b) => (
      (a.periodosValidos - b.periodosValidos)
      || (b.faltas - a.faltas)
      || String(a.nome).localeCompare(String(b.nome), 'pt-BR')
    ));
}

function buildFilterDescription(filters = {}) {
  const entries = [
    ['Turma', filters.turma],
    ['Município', filters.municipio],
    ['Educador(a)', filters.educador],
    ['Identidade de gênero', filters.genero],
    ['Raça/etnia', filters.racaEtnia],
    ['Vínculo profissional', filters.vinculoProfissional],
    ['Encontro', filters.encontro],
    ['Situação', filters.situacao],
    ['Status de inscrição', filters.statusInscricao],
    ['Busca', filters.busca]
  ].filter(([, value]) => value && value !== 'Todos');

  if (entries.length === 0) return 'Todos os registros';
  return entries.map(([label, value]) => `${label}: ${value}`).join(' | ');
}

export function buildPriorityReportData(model = {}, filters = {}) {
  const students = model.students ?? [];
  const priorityStudents = getPriorityStudents(students);
  const turmaMap = new Map();

  for (const student of students) {
    const turma = safeText(student.turma);
    if (!turmaMap.has(turma)) {
      turmaMap.set(turma, {
        turma,
        totalCursistas: 0,
        naoAptos: 0,
        comChance: 0
      });
    }

    const item = turmaMap.get(turma);
    item.totalCursistas += 1;
    if (student.situacao === CERTIFICATION_STATUS.naoApto) item.naoAptos += 1;
    if (student.situacao === CERTIFICATION_STATUS.acompanhamento) item.comChance += 1;
  }

  const turmaSummary = [...turmaMap.values()]
    .map((item) => ({
      ...item,
      percentualNaoAptos: percent(item.naoAptos, item.totalCursistas),
      percentualComChance: percent(item.comChance, item.totalCursistas)
    }))
    .sort((a, b) => b.naoAptos - a.naoAptos || b.comChance - a.comChance || a.turma.localeCompare(b.turma, 'pt-BR'));

  return {
    title: PRIORITY_REPORT_TITLE,
    generatedAt: new Date(),
    filtersDescription: buildFilterDescription(filters),
    logoPath: LOGO_PATH,
    logoUrl: PUBLIC_LOGO_URL,
    priorityRows: priorityStudents.map((student) => ({
      nome: safeText(student.nome),
      turma: safeText(student.turma),
      educador: safeText(student.educador)
    })),
    turmaSummary
  };
}

export function sortStudentsForTable(students = []) {
  const statusPriority = {
    [CERTIFICATION_STATUS.naoApto]: 0,
    [CERTIFICATION_STATUS.acompanhamento]: 1,
    [CERTIFICATION_STATUS.apto]: 2
  };

  return [...students].sort((a, b) => (
    (statusPriority[a.situacao] ?? 9) - (statusPriority[b.situacao] ?? 9)
    || a.periodosValidos - b.periodosValidos
    || b.faltas - a.faltas
    || String(a.nome).localeCompare(String(b.nome), 'pt-BR')
  ));
}

export function buildTableReportData(model = {}, filters = {}) {
  const students = sortStudentsForTable(model.students ?? []);

  return {
    title: TABLE_REPORT_TITLE,
    generatedAt: new Date(),
    filtersDescription: buildFilterDescription(filters),
    logoPath: LOGO_PATH,
    logoUrl: PUBLIC_LOGO_URL,
    rows: students.map((student) => ({
      nome: safeText(student.nome),
      turma: safeText(student.turma),
      municipio: safeText(student.municipio),
      educador: safeText(student.educador),
      presencas: Number(student.presencas) || 0,
      faltas: Number(student.faltas) || 0,
      dispensas: Number(student.dispensas) || 0,
      validos: Number(student.periodosValidos) || 0,
      percentualFrequencia: Number(student.percentualFrequencia) || 0,
      situacao: safeText(student.situacao),
      observacao: safeText(student.observacao, '')
    }))
  };
}

function csvCell(value) {
  const text = String(value ?? '');
  if (text.includes(CSV_SEPARATOR) || text.includes('"') || text.includes('\n')) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

function csvRow(values) {
  return values.map(csvCell).join(CSV_SEPARATOR);
}

export function buildPriorityReportCsv(data) {
  const rows = [
    csvRow(['Projeto Nós na Rede']),
    csvRow([data.title]),
    csvRow(['Logo do projeto', data.logoUrl]),
    csvRow(['Gerado em', formatDateTime(data.generatedAt)]),
    csvRow(['Filtros', data.filtersDescription]),
    '',
    csvRow(['Cursistas em atenção prioritária']),
    csvRow(['Nome do cursista', 'Turma', 'Educador(a)']),
    ...data.priorityRows.map((row) => csvRow([row.nome, row.turma, row.educador])),
    '',
    csvRow(['Resumo geral por turma']),
    csvRow([
      'Turma',
      'Total de cursistas',
      'Não aptos',
      '% não aptos',
      'Com chance de certificação',
      '% com chance de certificação'
    ]),
    ...data.turmaSummary.map((row) => csvRow([
      row.turma,
      row.totalCursistas,
      row.naoAptos,
      formatPercent(row.percentualNaoAptos),
      row.comChance,
      formatPercent(row.percentualComChance)
    ]))
  ];

  return `\uFEFF${rows.join('\n')}`;
}

export function buildTableReportCsv(data) {
  const rows = [
    csvRow(['Projeto Nós na Rede']),
    csvRow([data.title]),
    csvRow(['Logo do projeto', data.logoUrl]),
    csvRow(['Gerado em', formatDateTime(data.generatedAt)]),
    csvRow(['Filtros', data.filtersDescription]),
    csvRow(['Total de participantes', data.rows.length]),
    '',
    csvRow(['Base analítica de participantes e presenças']),
    csvRow([
      'Nome',
      'Turma',
      'Município',
      'Educador(a)',
      'Presenças',
      'Faltas',
      'Dispensas',
      'Válidos',
      '% frequência',
      'Situação',
      'Observação'
    ]),
    ...data.rows.map((row) => csvRow([
      row.nome,
      row.turma,
      row.municipio,
      row.educador,
      row.presencas,
      row.faltas,
      row.dispensas,
      row.validos,
      formatPercent(row.percentualFrequencia),
      row.situacao,
      row.observacao
    ]))
  ];

  return `\uFEFF${rows.join('\n')}`;
}

function downloadBlob(content, type, filename) {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function loadLogoDataUrl() {
  const response = await fetch(LOGO_PATH);
  if (!response.ok) throw new Error('Não foi possível carregar a logo do projeto.');
  const blob = await response.blob();

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function ensureJsPdf() {
  const jsPDF = globalThis.window?.jspdf?.jsPDF ?? globalThis.jspdf?.jsPDF;
  if (!jsPDF) {
    throw new Error('Biblioteca jsPDF indisponível para gerar o PDF.');
  }
  return jsPDF;
}

function ensureXlsx() {
  const XLSX = globalThis.window?.XLSX ?? globalThis.XLSX;
  if (!XLSX) {
    throw new Error('Biblioteca SheetJS indisponível para gerar o XLSX.');
  }
  return XLSX;
}

export function downloadPriorityCsv(model, filters) {
  const data = buildPriorityReportData(model, filters);
  downloadBlob(
    buildPriorityReportCsv(data),
    'text/csv;charset=utf-8',
    reportFilename('atencao-prioritaria', 'csv')
  );
}

export function downloadTableCsv(model, filters) {
  const data = buildTableReportData(model, filters);
  downloadBlob(
    buildTableReportCsv(data),
    'text/csv;charset=utf-8',
    reportFilename('base-analitica', 'csv')
  );
}

export async function downloadPriorityPdf(model, filters) {
  const data = buildPriorityReportData(model, filters);
  const jsPDF = ensureJsPdf();
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const logoDataUrl = await loadLogoDataUrl().catch(() => null);

  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'PNG', 14, 10, 22, 22);
  }

  doc.setTextColor(...PDF_INK);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(data.title, 42, 18);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Projeto Nós na Rede • Gerado em ${formatDateTime(data.generatedAt)}`, 42, 24);
  doc.text(`Filtros: ${data.filtersDescription}`, 42, 30);

  doc.autoTable({
    startY: 39,
    head: [['Nome do cursista', 'Turma', 'Educador(a)']],
    body: data.priorityRows.map((row) => [row.nome, row.turma, row.educador]),
    styles: { fontSize: 8, cellPadding: 2.2, textColor: PDF_INK },
    headStyles: { fillColor: PDF_RED, textColor: 255 },
    alternateRowStyles: { fillColor: PDF_STRIPE },
    margin: { left: 14, right: 14 }
  });

  // Sem espaço para o cabeçalho e uma linha, o resumo começa em nova página.
  let summaryStartY = (doc.lastAutoTable?.finalY ?? 39) + 10;
  if (summaryStartY > 178) {
    doc.addPage();
    summaryStartY = 14;
  }
  doc.autoTable({
    startY: summaryStartY,
    head: [[
      'Turma',
      'Total de cursistas',
      'Não aptos',
      '% não aptos',
      'Com chance',
      '% com chance'
    ]],
    body: data.turmaSummary.map((row) => [
      row.turma,
      row.totalCursistas,
      row.naoAptos,
      formatPercent(row.percentualNaoAptos),
      row.comChance,
      formatPercent(row.percentualComChance)
    ]),
    styles: { fontSize: 8, cellPadding: 2.2, textColor: PDF_INK },
    headStyles: { fillColor: PDF_RED, textColor: 255 },
    alternateRowStyles: { fillColor: PDF_STRIPE },
    margin: { left: 14, right: 14 }
  });

  doc.save(reportFilename('atencao-prioritaria', 'pdf'));
}

export async function downloadTablePdf(model, filters) {
  const data = buildTableReportData(model, filters);
  const jsPDF = ensureJsPdf();
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3' });
  const logoDataUrl = await loadLogoDataUrl().catch(() => null);

  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'PNG', 14, 10, 22, 22);
  }

  doc.setTextColor(...PDF_INK);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(data.title, 42, 18);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Projeto Nós na Rede • Gerado em ${formatDateTime(data.generatedAt)}`, 42, 24);
  doc.text(`Filtros: ${data.filtersDescription}`, 42, 30);
  doc.text(`Total de participantes no relatório: ${data.rows.length}`, 42, 36);

  doc.autoTable({
    startY: 44,
    head: [[
      'Nome',
      'Turma',
      'Município',
      'Educador(a)',
      'Pres.',
      'Faltas',
      'Disp.',
      'Válidos',
      '% freq.',
      'Situação',
      'Observação'
    ]],
    body: data.rows.map((row) => [
      row.nome,
      row.turma,
      row.municipio,
      row.educador,
      row.presencas,
      row.faltas,
      row.dispensas,
      row.validos,
      formatPercent(row.percentualFrequencia),
      row.situacao,
      row.observacao
    ]),
    styles: { fontSize: 6.2, cellPadding: 1.6, overflow: 'linebreak', textColor: PDF_INK },
    headStyles: { fillColor: PDF_BLUE, textColor: 255 },
    alternateRowStyles: { fillColor: PDF_STRIPE },
    columnStyles: {
      0: { cellWidth: 44 },
      1: { cellWidth: 38 },
      2: { cellWidth: 30 },
      3: { cellWidth: 38 },
      4: { halign: 'center', cellWidth: 14 },
      5: { halign: 'center', cellWidth: 14 },
      6: { halign: 'center', cellWidth: 14 },
      7: { halign: 'center', cellWidth: 14 },
      8: { halign: 'center', cellWidth: 16 },
      9: { cellWidth: 40 },
      10: { cellWidth: 58 }
    },
    margin: { left: 14, right: 14 }
  });

  doc.save(reportFilename('base-analitica', 'pdf'));
}

export function downloadPriorityXlsx(model, filters) {
  const data = buildPriorityReportData(model, filters);
  const XLSX = ensureXlsx();
  const workbook = XLSX.utils.book_new();
  const prioritySheet = XLSX.utils.aoa_to_sheet([
    ['Projeto Nós na Rede'],
    [data.title],
    ['Logo do projeto', data.logoUrl],
    ['Gerado em', formatDateTime(data.generatedAt)],
    ['Filtros', data.filtersDescription],
    [],
    ['Nome do cursista', 'Turma', 'Educador(a)'],
    ...data.priorityRows.map((row) => [row.nome, row.turma, row.educador])
  ]);

  prioritySheet['!cols'] = [{ wch: 42 }, { wch: 34 }, { wch: 34 }];

  const summarySheet = XLSX.utils.aoa_to_sheet([
    ['Projeto Nós na Rede'],
    ['Resumo geral por turma'],
    ['Logo do projeto', data.logoUrl],
    ['Gerado em', formatDateTime(data.generatedAt)],
    ['Filtros', data.filtersDescription],
    [],
    [
      'Turma',
      'Total de cursistas',
      'Não aptos',
      '% não aptos',
      'Com chance de certificação',
      '% com chance de certificação'
    ],
    ...data.turmaSummary.map((row) => [
      row.turma,
      row.totalCursistas,
      row.naoAptos,
      row.percentualNaoAptos / 100,
      row.comChance,
      row.percentualComChance / 100
    ])
  ]);

  summarySheet['!cols'] = [{ wch: 36 }, { wch: 18 }, { wch: 12 }, { wch: 14 }, { wch: 24 }, { wch: 26 }];

  XLSX.utils.book_append_sheet(workbook, prioritySheet, 'Atenção prioritária');
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Resumo por turma');
  XLSX.writeFile(workbook, reportFilename('atencao-prioritaria', 'xlsx'));
}

export function downloadTableXlsx(model, filters) {
  const data = buildTableReportData(model, filters);
  const XLSX = ensureXlsx();
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.aoa_to_sheet([
    ['Projeto Nós na Rede'],
    [data.title],
    ['Logo do projeto', data.logoUrl],
    ['Gerado em', formatDateTime(data.generatedAt)],
    ['Filtros', data.filtersDescription],
    ['Total de participantes', data.rows.length],
    [],
    [
      'Nome',
      'Turma',
      'Município',
      'Educador(a)',
      'Presenças',
      'Faltas',
      'Dispensas',
      'Válidos',
      '% frequência',
      'Situação',
      'Observação'
    ],
    ...data.rows.map((row) => [
      row.nome,
      row.turma,
      row.municipio,
      row.educador,
      row.presencas,
      row.faltas,
      row.dispensas,
      row.validos,
      row.percentualFrequencia / 100,
      row.situacao,
      row.observacao
    ])
  ]);

  worksheet['!cols'] = [
    { wch: 34 },
    { wch: 32 },
    { wch: 24 },
    { wch: 32 },
    { wch: 12 },
    { wch: 10 },
    { wch: 12 },
    { wch: 10 },
    { wch: 14 },
    { wch: 34 },
    { wch: 54 }
  ];

  XLSX.utils.book_append_sheet(workbook, worksheet, 'Base analítica');
  XLSX.writeFile(workbook, reportFilename('base-analitica', 'xlsx'));
}

export function resolveDownloadModel(context = {}, scope = 'filtered') {
  const profileFilterActive = ['genero', 'racaEtnia', 'vinculoProfissional']
    .some((key) => context.filters?.[key] && context.filters[key] !== 'Todos');
  if (
    scope === 'table'
    && context.tablePageSize === 'all'
    && context.fullModel
    && !profileFilterActive
  ) {
    return context.fullModel;
  }

  return context.model;
}

function setStatus(targetId, message, isError = false) {
  const target = document.getElementById(targetId);
  if (!target) return;
  target.textContent = message;
  target.classList.toggle('is-error', isError);
}

async function runDownload(getContext, downloadFn, label, statusTargetId, scope) {
  const context = getContext();
  const model = resolveDownloadModel(context, scope);
  const { filters } = context;
  if (!model) {
    setStatus(statusTargetId, 'Aguarde o carregamento dos dados antes de baixar o relatório.', true);
    return;
  }

  try {
    const fullBaseMessage = model === context.fullModel ? ' com a base completa' : '';
    setStatus(statusTargetId, `Gerando relatório ${label}${fullBaseMessage}...`);
    // Dá tempo de o aviso aparecer: a geração ocupa a página por alguns instantes.
    await new Promise((resolve) => { setTimeout(resolve, 50); });
    await downloadFn(model, filters);
    setStatus(statusTargetId, `Relatório ${label} gerado com sucesso.`);
  } catch (error) {
    console.error(`Erro ao gerar relatório ${label}:`, error);
    setStatus(statusTargetId, error?.message ?? `Não foi possível gerar o relatório ${label}.`, true);
  }
}

/** Botão "Baixar" que mostra e esconde a lista de formatos (padrão disclosure). */
function bindDownloadMenu(prefix) {
  const toggle = document.getElementById(`${prefix}Toggle`);
  const menu = document.getElementById(`${prefix}Menu`);
  if (!toggle || !menu) return null;

  const wrapper = toggle.parentElement;
  const options = [...menu.querySelectorAll('button')];
  const isBusy = () => toggle.getAttribute('aria-busy') === 'true';

  const setOpen = (open) => {
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  };

  toggle.addEventListener('click', () => {
    if (!isBusy()) setOpen(menu.hidden);
  });

  wrapper.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !menu.hidden) {
      setOpen(false);
      toggle.focus();
      return;
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step || isBusy()) return;
    event.preventDefault();
    setOpen(true);
    const current = options.indexOf(document.activeElement);
    const next = current < 0 && step < 0 ? options.length - 1 : current + step;
    options[(next + options.length) % options.length].focus();
  });

  wrapper.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !wrapper.contains(event.relatedTarget)) setOpen(false);
  });

  document.addEventListener('click', (event) => {
    if (!menu.hidden && !wrapper.contains(event.target)) setOpen(false);
  });

  return async (download) => {
    if (isBusy()) return;
    setOpen(false);
    toggle.focus();
    toggle.setAttribute('aria-busy', 'true');
    try {
      await download();
    } finally {
      toggle.removeAttribute('aria-busy');
    }
  };
}

export function bindReportDownloads(getContext) {
  const groups = [
    ['downloadRisk', 'riskReportStatus', 'filtered', {
      Pdf: downloadPriorityPdf, Csv: downloadPriorityCsv, Xlsx: downloadPriorityXlsx
    }],
    ['downloadTable', 'tableReportStatus', 'table', {
      Pdf: downloadTablePdf, Csv: downloadTableCsv, Xlsx: downloadTableXlsx
    }]
  ];

  for (const [prefix, statusTargetId, scope, formats] of groups) {
    const runFromMenu = bindDownloadMenu(prefix) ?? ((download) => download());
    for (const [format, handler] of Object.entries(formats)) {
      document.getElementById(`${prefix}${format}`)?.addEventListener('click', () => runFromMenu(
        () => runDownload(getContext, handler, format.toUpperCase(), statusTargetId, scope)
      ));
    }
  }
}
