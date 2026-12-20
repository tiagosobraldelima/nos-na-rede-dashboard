import test from 'node:test';
import assert from 'node:assert/strict';
import { renderCharts, wrapLabel } from '../src/charts.js';

const ids = ['encounterChart', 'turmaChart', 'municipioChart', 'educadorChart'];
const created = [];
const classes = new Set();
const elements = {
  chartsEmpty: { hidden: true, textContent: '' },
  chartsGrid: { classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name) } }
};
ids.forEach((id) => {
  elements[id] = {
    id,
    attributes: {},
    parentElement: { clientWidth: 600, style: {} },
    setAttribute(name, value) { this.attributes[name] = value; }
  };
});
globalThis.document = { getElementById: (id) => elements[id] ?? null };
globalThis.Chart = class {
  constructor(canvas, config) {
    Object.assign(this, { canvas, data: config.data, options: config.options, updates: [] });
    created.push(this);
  }

  update(mode) { this.updates.push(mode); }
};

const group = (nome, aptos) => ({
  nome, cursistas: aptos + 1, aptos, acompanhamento: 0, naoAptos: 1, frequenciaMedia: 61.5
});

function model(options, aptos = 3, turmas = 2) {
  const groups = Array.from({ length: turmas }, (_, index) => group(`Turma ${index}`, aptos));
  return {
    options,
    summary: { totalCursistas: aptos + 1, aptos, acompanhamento: 0, naoAptos: 1 },
    breakdowns: {
      byEncounter: [{ encontro: '1º encontro', presencas: aptos, faltas: 1, dispensas: 0, semRegistro: 0 }],
      byTurma: groups,
      byMunicipio: groups,
      byEducador: groups
    }
  };
}

test('wrapLabel breaks long names without losing text', () => {
  const measure = (value) => value.length;
  assert.deepEqual(
    wrapLabel('AL-UNIÃO DOS PALMARES+SANTANA DO MUNDAÚ', 22, measure),
    ['AL-UNIÃO DOS PALMARES+', 'SANTANA DO MUNDAÚ']
  );
  assert.deepEqual(wrapLabel('-', 22, measure), ['-']);
  assert.deepEqual(wrapLabel('A + B', 22, measure), ['A + B']);
});

test('renderCharts reuses instances and only animates filter changes', () => {
  const firstLoad = {};
  renderCharts(model(firstLoad));
  assert.equal(created.length, 4);
  assert.ok(created.every((chart) => chart.options.animation === false && chart.updates[0] === 'filter'));
  assert.ok(created.every((chart) => Object.keys(chart.options.scales).length === 2));
  assert.ok(created.every((chart) => chart.data.datasets.every((dataset) => dataset.type !== 'line')));
  assert.equal(elements.turmaChart.attributes.role, 'img');
  assert.match(elements.turmaChart.attributes['aria-label'], /Turma 1.*61,5%/);

  const secondLoad = {};
  renderCharts(model(secondLoad));
  assert.ok(created.every((chart) => chart.updates.length === 1), 'dados iguais não redesenham');

  const heightBefore = Number.parseInt(elements.turmaChart.parentElement.style.height, 10);
  renderCharts(model(secondLoad, 5, 8));
  assert.ok(created.every((chart) => chart.updates.at(-1) === 'filter' && chart.updates.length === 2));
  assert.ok(Number.parseInt(elements.turmaChart.parentElement.style.height, 10) > heightBefore);

  renderCharts(model({}, 6, 8));
  assert.ok(created.every((chart) => chart.updates.at(-1) === 'none'), 'recarga não anima');
  assert.equal(created.length, 4);
});

test('narrow screens move long names above the bars and shorten the chart', () => {
  const longNames = model({}, 3, 8);
  longNames.breakdowns.byTurma.forEach((item) => { item.nome += ' UNIÃO DOS PALMARES+SANTANA DO MUNDAÚ'; });
  renderCharts(longNames);
  const chart = created.find(({ canvas }) => canvas.id === 'turmaChart');
  const { style } = elements.turmaChart.parentElement;
  const wide = Number.parseInt(style.height, 10);
  const wideLabels = chart.data.labels;
  assert.equal(wideLabels[0][0].startsWith('Turma 0'), true);

  chart.options.onResize(chart, { width: 342 });
  assert.equal(chart.data.labels[0], '');
  assert.equal(chart.data.labels.length, 8);
  assert.ok(Number.parseInt(style.height, 10) < wide);

  chart.options.onResize(chart, { width: 600 });
  assert.deepEqual(chart.data.labels, wideLabels);
  assert.equal(Number.parseInt(style.height, 10), wide);
});

test('renderCharts respects reduced motion', () => {
  const options = {};
  renderCharts(model(options, 7));
  globalThis.matchMedia = () => ({ matches: true });
  renderCharts(model(options, 8));
  delete globalThis.matchMedia;
  assert.ok(created.every((chart) => chart.updates.at(-1) === 'none'));
});

test('renderCharts shows and clears the empty state', () => {
  renderCharts({ options: {}, summary: { totalCursistas: 0 }, breakdowns: {} });
  assert.equal(elements.chartsEmpty.hidden, false);
  assert.match(elements.chartsEmpty.textContent, /Nenhum cursista/);
  assert.ok(classes.has('is-empty'));

  renderCharts(model({}, 2));
  assert.equal(elements.chartsEmpty.hidden, true);
  assert.ok(!classes.has('is-empty'));
});
