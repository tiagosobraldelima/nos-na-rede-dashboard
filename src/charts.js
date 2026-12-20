import { COLORS, MIN_VALID_PERIODS } from './config.js';
import { element, formatNumber, formatPercent } from './dom.js';

const FONT_FAMILY = 'Archivo, system-ui, sans-serif';
const LABEL_SIZE = 12;
const LABEL_LINE = LABEL_SIZE * 1.2;
const AXIS_SPACE = 34;
const ANIMATION_MS = 400;
const SEGMENT_GAP = 2;

const SITUATIONS = [
  { key: 'aptos', label: `Já atingiram ${MIN_VALID_PERIODS} períodos`, color: COLORS.green },
  { key: 'acompanhamento', label: 'Em acompanhamento', color: COLORS.yellow },
  { key: 'naoAptos', label: 'Não aptos', color: COLORS.red }
];

const PERIODS = [
  { key: 'presencas', label: 'Presenças', color: COLORS.green },
  { key: 'dispensas', label: 'Dispensas', color: COLORS.blue },
  { key: 'faltas', label: 'Faltas', color: COLORS.red },
  { key: 'semRegistro', label: 'Sem registro', color: '#a3a7b0' }
];

// Uma entrada por canvas: { chart, view, signature, width }
const registry = new Map();
let lastOptions;
let hasRendered = false;
let fontsRequested = false;

function chartLibrary() {
  return globalThis.Chart ?? globalThis.window?.Chart;
}

function prefersReducedMotion() {
  return Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
}

/** Quebra o rótulo em linhas, depois de espaço ou de "+", sem cortar palavras. */
export function wrapLabel(text, maxWidth, measure) {
  const tokens = String(text ?? '').match(/[^\s+]+\+?|\+/g) ?? [''];
  const source = String(text ?? '');
  const lines = [];
  let line = '';
  let cursor = 0;

  for (const token of tokens) {
    const start = source.indexOf(token, cursor);
    const separator = line && /\s/.test(source.slice(cursor, start)) ? ' ' : '';
    cursor = start + token.length;
    const candidate = `${line}${separator}${token}`;
    if (line && measure(candidate) > maxWidth) {
      lines.push(line);
      line = token;
    } else {
      line = candidate;
    }
  }

  return [...lines, line];
}

function textMeasurer(canvas) {
  const context = canvas.getContext?.('2d');
  if (!context?.measureText) return (text) => text.length * LABEL_SIZE * 0.6;
  return (text) => {
    context.save();
    context.font = `600 ${LABEL_SIZE}px ${FONT_FAMILY}`;
    const { width } = context.measureText(text);
    context.restore();
    return width;
  };
}

/** Largura dos rótulos, quebras de linha e altura do gráfico para a largura disponível. */
function layoutRows(entry, width) {
  const { view, canvas } = entry;
  entry.width = width;
  entry.labelWidth = Math.round(Math.min(250, Math.max(124, width * 0.38)));
  const measure = textMeasurer(canvas);
  entry.labels = view.names.map((name) => wrapLabel(name, entry.labelWidth - 12, measure));
  if (view.fixedHeight) return;

  const mostLines = Math.max(1, ...entry.labels.map((lines) => lines.length));
  const rowHeight = Math.max(34, Math.ceil(mostLines * LABEL_LINE) + 10);
  const box = canvas.parentElement;
  if (box?.style) box.style.height = `${view.names.length * rowHeight + AXIS_SPACE}px`;
}

// Sem stop(), uma animação em curso continuaria até os valores antigos.
function updateWithoutAnimation(chart) {
  chart.stop?.();
  chart.update('none');
}

function canvasWidth(canvas) {
  return canvas.parentElement?.clientWidth || 600;
}

function drawText(chart, draw) {
  const { ctx } = chart;
  ctx.save();
  ctx.font = `700 ${LABEL_SIZE}px ${FONT_FAMILY}`;
  ctx.fillStyle = COLORS.ink;
  ctx.textBaseline = 'middle';
  draw(ctx);
  ctx.restore();
}

// Texto no fim de cada barra horizontal (frequência média ou total).
function endTextPlugin(entry) {
  return {
    id: 'endText',
    afterDatasetsDraw(chart) {
      const { x, y } = chart.scales;
      drawText(chart, (ctx) => {
        ctx.textAlign = 'left';
        entry.view.endTexts.forEach((text, index) => {
          ctx.fillText(text, x.getPixelForValue(entry.view.totals[index]) + 6, y.getPixelForValue(index));
        });
      });
    }
  };
}

// Número de presenças dentro da própria coluna, quando cabe.
function presencePlugin(entry) {
  return {
    id: 'presenceText',
    afterDatasetsDraw(chart) {
      const { x, y } = chart.scales;
      drawText(chart, (ctx) => {
        ctx.textAlign = 'center';
        entry.view.datasets[0].data.forEach((value, index) => {
          const top = y.getPixelForValue(value);
          const bottom = y.getPixelForValue(0);
          if (bottom - top < 20) return;
          ctx.fillText(formatNumber(value), x.getPixelForValue(index), (top + bottom) / 2);
        });
      });
    }
  };
}

function baseOptions(entry, scales) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    // Só a transição "filter" anima; redimensionar ou recarregar, não.
    animation: false,
    transitions: { filter: { animation: { duration: ANIMATION_MS, easing: 'easeOutQuart' } } },
    font: { family: FONT_FAMILY, size: LABEL_SIZE },
    interaction: { mode: 'index', intersect: false, axis: entry.view.horizontal ? 'y' : 'x' },
    scales,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: COLORS.ink,
        padding: 10,
        boxPadding: 4,
        callbacks: {
          title: ([item]) => (item ? entry.view.names[item.dataIndex] : ''),
          label: (item) => entry.view.tooltip(item.datasetIndex, item.dataIndex),
          footer: ([item]) => (item ? entry.view.footer?.(item.dataIndex) ?? '' : '')
        }
      }
    }
  };
}

function valueAxis(extra = {}) {
  return {
    beginAtZero: true,
    border: { display: false },
    grid: { color: COLORS.line },
    ticks: { color: COLORS.muted, precision: 0, maxTicksLimit: 8 },
    ...extra
  };
}

function horizontalConfig(entry) {
  return {
    options: {
      ...baseOptions(entry, {
        x: valueAxis({ stacked: true }),
        y: {
          stacked: true,
          border: { display: false },
          grid: { display: false },
          afterFit: (scale) => { scale.width = entry.labelWidth; },
          ticks: { autoSkip: false, color: COLORS.ink, font: { weight: 600 } }
        }
      }),
      indexAxis: 'y',
      layout: { padding: { right: entry.view.endSpace } },
      onResize: (chart, size) => {
        // A altura muda junto com as quebras de linha; só a largura importa aqui.
        if (!size.width || size.width === entry.width) return;
        layoutRows(entry, size.width);
        chart.data.labels = entry.labels;
      }
    },
    plugins: [endTextPlugin(entry)]
  };
}

function verticalConfig(entry) {
  return {
    options: baseOptions(entry, {
      x: {
        stacked: true,
        border: { display: false },
        grid: { display: false },
        ticks: { autoSkip: false, maxRotation: 0, color: COLORS.ink, font: { weight: 600 } }
      },
      y: valueAxis({ stacked: true })
    }),
    plugins: [presencePlugin(entry)]
  };
}

function barStyle({ horizontal, datasets }) {
  const gap = datasets.length > 1 ? SEGMENT_GAP : 0;
  return {
    maxBarThickness: horizontal ? 22 : 56,
    borderRadius: 4,
    borderColor: COLORS.card,
    borderWidth: horizontal ? { right: gap } : { top: gap }
  };
}

function drawChart(Chart, id, view, animate) {
  const canvas = element(id);
  if (!canvas) {
    console.warn(`Canvas #${id} não encontrado.`);
    return;
  }

  let entry = registry.get(id);
  if (entry && entry.canvas !== canvas) {
    entry.chart.destroy?.();
    entry = undefined;
  }

  const signature = JSON.stringify([view.names, view.datasets, view.endTexts]);
  if (entry?.signature === signature) return;

  canvas.setAttribute?.('role', 'img');
  canvas.setAttribute?.('aria-label', view.description);

  const isNew = !entry;
  entry ??= { canvas };
  entry.view = view;
  entry.signature = signature;
  if (view.horizontal) layoutRows(entry, canvasWidth(canvas));
  else entry.labels = view.axisLabels;

  if (isNew) {
    const config = view.horizontal ? horizontalConfig(entry) : verticalConfig(entry);
    entry.chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: entry.labels,
        // Começa em zero para as barras crescerem na primeira carga.
        datasets: view.datasets.map((dataset) => ({
          ...dataset,
          ...barStyle(view),
          data: dataset.data.map(() => 0)
        }))
      },
      options: config.options,
      plugins: config.plugins
    });
    registry.set(id, entry);
  }

  const { chart } = entry;
  chart.data.labels = entry.labels;
  view.datasets.forEach((dataset, index) => Object.assign(chart.data.datasets[index], dataset));
  if (animate && !prefersReducedMotion()) chart.update('filter');
  else updateWithoutAnimation(chart);
}

function statusView(summary) {
  const total = summary.totalCursistas ?? 0;
  const values = SITUATIONS.map(({ key }) => summary[key] ?? 0);
  const shares = values.map((value) => formatPercent(total ? Math.round((value / total) * 1000) / 10 : 0));
  const names = SITUATIONS.map(({ label }) => label);

  return {
    horizontal: true,
    fixedHeight: true,
    endSpace: 92,
    names,
    datasets: [{ label: 'Cursistas', data: values, backgroundColor: SITUATIONS.map(({ color }) => color) }],
    totals: values,
    endTexts: values.map((value, index) => `${formatNumber(value)} (${shares[index]})`),
    tooltip: (_dataset, index) => `Cursistas: ${formatNumber(values[index])} (${shares[index]})`,
    description: `Situação de ${formatNumber(total)} cursistas. ${names.map((name, index) => (
      `${name}: ${formatNumber(values[index])} (${shares[index]})`
    )).join('; ')}.`
  };
}

function encounterView(encounters) {
  return {
    horizontal: false,
    names: encounters.map((item) => item.encontro),
    axisLabels: encounters.map((item) => item.encontro.split(' ')),
    datasets: PERIODS.map(({ key, label, color }) => ({
      label,
      data: encounters.map((item) => item[key]),
      backgroundColor: color
    })),
    tooltip: (dataset, index) => `${PERIODS[dataset].label}: ${formatNumber(encounters[index][PERIODS[dataset].key])}`,
    description: `Períodos por encontro. ${encounters.map((item) => `${item.encontro}: ${PERIODS.map(({ key, label }) => (
      `${label.toLowerCase()} ${formatNumber(item[key])}`
    )).join(', ')}`).join('; ')}.`
  };
}

function groupView(title, items) {
  return {
    horizontal: true,
    endSpace: 48,
    names: items.map((item) => item.nome),
    datasets: SITUATIONS.map(({ key, label, color }) => ({
      label,
      data: items.map((item) => item[key]),
      backgroundColor: color
    })),
    totals: items.map((item) => item.cursistas),
    endTexts: items.map((item) => formatPercent(item.frequenciaMedia ?? 0)),
    tooltip: (dataset, index) => `${SITUATIONS[dataset].label}: ${formatNumber(items[index][SITUATIONS[dataset].key])}`,
    footer: (index) => [
      `Cursistas: ${formatNumber(items[index].cursistas)}`,
      `Frequência média: ${formatPercent(items[index].frequenciaMedia ?? 0)}`
    ],
    description: `${title}. ${items.map((item) => `${item.nome}: ${SITUATIONS.map(({ key, label }) => (
      `${label.toLowerCase()} ${formatNumber(item[key])}`
    )).join(', ')}, frequência média ${formatPercent(item.frequenciaMedia ?? 0)}`).join('; ')}.`
  };
}

function showMessage(message) {
  const grid = element('chartsGrid');
  const target = element('chartsEmpty');
  if (target) {
    target.textContent = message;
    target.hidden = !message;
  }
  if (message) grid?.classList.add('is-empty');
  else grid?.classList.remove('is-empty');
}

// O Archivo pode chegar depois do primeiro desenho: mede os rótulos de novo.
function remeasureWhenFontsLoad() {
  const fonts = globalThis.document?.fonts;
  if (fontsRequested || !fonts?.load) return;
  fontsRequested = true;
  Promise.all([600, 700].map((weight) => fonts.load(`${weight} ${LABEL_SIZE}px Archivo`)))
    .then(() => {
      registry.forEach((entry) => {
        if (entry.view.horizontal) {
          layoutRows(entry, canvasWidth(entry.canvas));
          entry.chart.data.labels = entry.labels;
        }
        updateWithoutAnimation(entry.chart);
      });
    })
    .catch((error) => console.warn('Rótulos dos gráficos não foram remedidos:', error));
}

export function renderCharts(model) {
  const Chart = chartLibrary();
  if (!Chart) {
    console.warn('Chart.js não está disponível; os gráficos não serão renderizados.');
    showMessage('Os gráficos não puderam ser carregados. Os demais dados continuam disponíveis.');
    return;
  }

  // Filtros reaproveitam model.options; cada recarga da planilha cria outro objeto.
  const animate = !hasRendered || model.options === lastOptions;
  lastOptions = model.options;

  if (!model.summary?.totalCursistas) {
    showMessage('Nenhum cursista corresponde aos filtros aplicados.');
    return;
  }

  showMessage('');
  hasRendered = true;
  const { byEncounter = [], byTurma = [], byMunicipio = [], byEducador = [] } = model.breakdowns ?? {};
  drawChart(Chart, 'statusChart', statusView(model.summary), animate);
  drawChart(Chart, 'encounterChart', encounterView(byEncounter), animate);
  drawChart(Chart, 'turmaChart', groupView('Situação por turma', byTurma), animate);
  drawChart(Chart, 'municipioChart', groupView('Situação por município', byMunicipio), animate);
  drawChart(Chart, 'educadorChart', groupView('Situação por educador(a)', byEducador), animate);
  remeasureWhenFontsLoad();
}
