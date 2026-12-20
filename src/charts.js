import { COLORS, MIN_VALID_PERIODS } from './config.js';
import { element, formatNumber, formatPercent } from './dom.js';

const FONT_FAMILY = 'Archivo, system-ui, sans-serif';
const LABEL_SIZE = 12;
const LABEL_LINE = LABEL_SIZE * 1.2;
const AXIS_SPACE = 34;
const ANIMATION_MS = 400;
const SEGMENT_GAP = 2;
const LABEL_SPACE = 12;
const LABEL_GAP = 2;
const NARROW_WIDTH = 480;
// Preto puro: o único tom legível (>= 4,5:1) também sobre o vermelho.
const SEGMENT_TEXT = '#000000';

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

/**
 * Largura dos rótulos, quebras de linha e altura do gráfico para a largura disponível.
 * Em telas estreitas, os nomes longos ficam acima das barras, que usam a largura toda.
 */
function layoutRows(entry, width) {
  const { view, canvas } = entry;
  const measure = textMeasurer(canvas);
  const maxLabel = Math.round(Math.min(250, Math.max(124, width * 0.38)));
  const widest = Math.ceil(Math.max(0, ...view.names.map(measure))) + LABEL_SPACE;
  entry.width = width;
  entry.labelsAbove = Boolean(view.labelsAboveWhenNarrow) && width < NARROW_WIDTH;
  entry.labelWidth = entry.labelsAbove ? 0 : Math.min(maxLabel, widest);
  entry.labels = view.names.map((name) => (
    wrapLabel(name, entry.labelsAbove ? width - 6 : entry.labelWidth - LABEL_SPACE, measure)
  ));

  const mostLines = Math.max(1, ...entry.labels.map((lines) => lines.length));
  const textHeight = Math.ceil(mostLines * LABEL_LINE);
  entry.barThickness = entry.labelsAbove ? 12 : view.barThickness;
  // Com o nome acima, sobra entre as barras só o texto e um respiro.
  const rowHeight = entry.labelsAbove
    ? entry.barThickness + textHeight + 9
    : Math.max(view.barThickness + 12, textHeight + 10);
  entry.topSpace = entry.labelsAbove
    ? Math.max(0, textHeight + LABEL_GAP - Math.floor((rowHeight - entry.barThickness) / 2))
    : 0;
  const box = canvas.parentElement;
  if (box?.style) box.style.height = `${view.names.length * rowHeight + entry.topSpace + AXIS_SPACE}px`;
}

function applyLayout(entry, chart = entry.chart) {
  chart.data.labels = entry.labelsAbove ? entry.labels.map(() => '') : entry.labels;
  chart.data.datasets.forEach((dataset) => { dataset.maxBarThickness = entry.barThickness; });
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

// Frequência média no fim de cada barra.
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

// Nome acima da barra, nas telas estreitas.
function labelAbovePlugin(entry) {
  return {
    id: 'labelAbove',
    afterDatasetsDraw(chart) {
      if (!entry.labelsAbove) return;
      const { x, y } = chart.scales;
      drawText(chart, (ctx) => {
        ctx.font = `600 ${LABEL_SIZE}px ${FONT_FAMILY}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        entry.labels.forEach((lines, index) => {
          const bottom = y.getPixelForValue(index) - entry.barThickness / 2 - LABEL_GAP;
          lines.forEach((line, position) => {
            ctx.fillText(line, x.left, bottom - (lines.length - 1 - position) * LABEL_LINE);
          });
        });
      });
    }
  };
}

// Valor dentro de cada trecho da barra, quando cabe.
function segmentTextPlugin(entry) {
  return {
    id: 'segmentText',
    afterDatasetsDraw(chart) {
      const { x, y } = chart.scales;
      drawText(chart, (ctx) => {
        ctx.fillStyle = SEGMENT_TEXT;
        ctx.textAlign = 'center';
        entry.view.names.forEach((_name, index) => {
          let start = 0;
          entry.view.datasets.forEach(({ data }) => {
            const left = x.getPixelForValue(start);
            start += data[index];
            const right = x.getPixelForValue(start);
            const text = formatNumber(data[index]);
            if (right - left < ctx.measureText(text).width + 8) return;
            ctx.fillText(text, (left + right) / 2, y.getPixelForValue(index));
          });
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
    interaction: { mode: 'index', intersect: false, axis: 'y' },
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

function chartConfig(entry) {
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
      layout: { padding: () => ({ top: entry.topSpace, right: entry.view.endSpace }) },
      onResize: (chart, size) => {
        // A altura muda junto com as quebras de linha; só a largura importa aqui.
        if (!size.width || size.width === entry.width) return;
        layoutRows(entry, size.width);
        applyLayout(entry, chart);
      }
    },
    plugins: [entry.view.endTexts ? endTextPlugin(entry) : segmentTextPlugin(entry), labelAbovePlugin(entry)]
  };
}

function barStyle({ datasets }) {
  return {
    borderRadius: 4,
    borderColor: COLORS.card,
    borderWidth: { right: datasets.length > 1 ? SEGMENT_GAP : 0 }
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
  layoutRows(entry, canvasWidth(canvas));

  if (isNew) {
    const config = chartConfig(entry);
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
  applyLayout(entry);
  view.datasets.forEach((dataset, index) => Object.assign(chart.data.datasets[index], dataset));
  if (animate && !prefersReducedMotion()) chart.update('filter');
  else updateWithoutAnimation(chart);
}

function encounterView(encounters) {
  return {
    barThickness: 28,
    endSpace: 16,
    names: encounters.map((item) => item.encontro),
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
    labelsAboveWhenNarrow: true,
    barThickness: 22,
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
        layoutRows(entry, canvasWidth(entry.canvas));
        applyLayout(entry);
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
  drawChart(Chart, 'encounterChart', encounterView(byEncounter), animate);
  drawChart(Chart, 'turmaChart', groupView('Situação por turma', byTurma), animate);
  drawChart(Chart, 'municipioChart', groupView('Situação por município', byMunicipio), animate);
  drawChart(Chart, 'educadorChart', groupView('Situação por educador(a)', byEducador), animate);
  remeasureWhenFontsLoad();
}
