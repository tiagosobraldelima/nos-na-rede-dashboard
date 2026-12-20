import test from 'node:test';
import assert from 'node:assert/strict';
import { activeFiltersHtml, getActiveFilters, renderActiveFilters } from '../src/filters.js';

const NEUTRAL = {
  turma: 'Todos',
  municipio: 'Todos',
  educador: 'Todos',
  genero: 'Todos',
  racaEtnia: 'Todos',
  vinculoProfissional: 'Todos',
  encontro: 'Todos',
  situacao: 'Todos',
  statusInscricao: 'Todos',
  busca: ''
};

function installDom() {
  const elements = new Map([
    'activeFilters', 'resetFilters', 'toggleFiltersLabel', 'toggleMoreFiltersLabel'
  ].map((id) => [id, { innerHTML: '', textContent: '', hidden: false }]));
  globalThis.document = { getElementById: (id) => elements.get(id) ?? null };
  return elements;
}

test('getActiveFilters ignores neutral values and blank searches', () => {
  assert.deepEqual(getActiveFilters(NEUTRAL), []);
  assert.deepEqual(getActiveFilters({ ...NEUTRAL, busca: '   ' }), []);
  assert.deepEqual(getActiveFilters(), []);
});

test('getActiveFilters returns labelled selections, with the search last', () => {
  assert.deepEqual(getActiveFilters({ ...NEUTRAL, busca: ' todos ', genero: 'Outro', turma: 'Turma B' }), [
    { key: 'turma', label: 'Turma', value: 'Turma B' },
    { key: 'genero', label: 'Identidade de gênero', value: 'Outro' },
    { key: 'busca', label: 'Busca', value: 'todos' }
  ]);
  assert.equal(getActiveFilters({ ...NEUTRAL, busca: 'Todos' }).length, 1);
});

test('activeFiltersHtml escapes values in text and attributes', () => {
  const html = activeFiltersHtml([{ key: 'busca', label: 'Busca', value: '"><img src=x>' }]);
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /data-filter-key="busca"/);
  assert.match(html, /aria-label="Remover filtro Busca: &quot;&gt;&lt;img src=x&gt;"/);
});

test('renderActiveFilters updates tags, counters and the reset button', () => {
  const elements = installDom();

  renderActiveFilters({ ...NEUTRAL, turma: 'Turma B', genero: 'Outro' });
  assert.match(elements.get('activeFilters').innerHTML, /Turma: Turma B/);
  assert.equal(elements.get('resetFilters').hidden, false);
  assert.equal(elements.get('toggleFiltersLabel').textContent, 'Filtros (2)');
  assert.equal(elements.get('toggleMoreFiltersLabel').textContent, 'Mais filtros (1)');

  renderActiveFilters(NEUTRAL);
  assert.equal(elements.get('activeFilters').innerHTML, '');
  assert.equal(elements.get('activeFilters').hidden, true);
  assert.equal(elements.get('resetFilters').hidden, true);
  assert.equal(elements.get('toggleFiltersLabel').textContent, 'Filtros');
  assert.equal(elements.get('toggleMoreFiltersLabel').textContent, 'Mais filtros');
});
