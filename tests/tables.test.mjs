import test from 'node:test';
import assert from 'node:assert/strict';
import { CERTIFICATION_STATUS } from '../src/config.js';
import {
  nextSort,
  renderRiskList,
  renderStudentTable,
  setTableSort,
  sortStudents
} from '../src/tables.js';

const student = (nome, extra = {}) => ({
  nome,
  turma: 'Turma A',
  municipio: 'Maceió',
  educador: 'Educadora',
  presencas: 0,
  faltas: 0,
  dispensas: 0,
  periodosValidos: 0,
  percentualFrequencia: 0,
  situacao: CERTIFICATION_STATUS.acompanhamento,
  observacao: 'Atenção: teste',
  ...extra
});
const names = (students) => students.map(({ nome }) => nome);

function setupDocument(values = {}) {
  const elements = {};
  for (const id of ['riskTitle', 'riskHighNote', 'riskList', 'riskDisplayStatus', 'riskPageSize', 'studentTable', 'tableDisplayStatus', 'tablePageSize']) {
    elements[id] = { innerHTML: '', textContent: '', value: values[id] ?? '10' };
  }
  globalThis.document = { getElementById: (id) => elements[id] ?? null };
  return elements;
}

const renderedNames = (html) => [...html.matchAll(/cell-name">([^<]*)</g)].map((match) => match[1]);

test('sortStudents orders text by pt-BR rules and keeps the input untouched', () => {
  const students = [student('Zélia'), student('Érica'), student('eva'), student('Ana')];

  assert.deepEqual(names(sortStudents(students, { key: 'nome', direction: 'asc' })), ['Ana', 'Érica', 'eva', 'Zélia']);
  assert.deepEqual(names(sortStudents(students, { key: 'nome', direction: 'desc' })), ['Zélia', 'eva', 'Érica', 'Ana']);
  assert.deepEqual(names(sortStudents(students)), ['Zélia', 'Érica', 'eva', 'Ana']);
  assert.deepEqual(names(students), ['Zélia', 'Érica', 'eva', 'Ana']);
});

test('sortStudents orders numbers as numbers and breaks ties by name in both directions', () => {
  const students = [
    student('Carla', { faltas: 10 }),
    student('Bruno', { faltas: 9 }),
    student('Ana', { faltas: 10 }),
    student('Davi', { faltas: 2 })
  ];

  assert.deepEqual(names(sortStudents(students, { key: 'faltas', direction: 'asc' })), ['Davi', 'Bruno', 'Ana', 'Carla']);
  assert.deepEqual(names(sortStudents(students, { key: 'faltas', direction: 'desc' })), ['Ana', 'Carla', 'Bruno', 'Davi']);
});

test('sortStudents keeps missing text last in both directions', () => {
  const students = [student('A', { turma: '' }), student('B', { turma: 'Turma 10' }), student('C', { turma: 'Turma 2' })];

  assert.deepEqual(names(sortStudents(students, { key: 'turma', direction: 'asc' })), ['C', 'B', 'A']);
  assert.deepEqual(names(sortStudents(students, { key: 'turma', direction: 'desc' })), ['B', 'C', 'A']);
});

test('sortStudents orders situation by its visible label', () => {
  const students = [
    student('A', { situacao: CERTIFICATION_STATUS.naoApto }),
    student('B', { situacao: CERTIFICATION_STATUS.apto }),
    student('C')
  ];
  assert.deepEqual(names(sortStudents(students, { key: 'situacao', direction: 'asc' })), ['B', 'C', 'A']);
});

test('nextSort toggles the direction and restarts ascending on another column', () => {
  const first = nextSort(null, 'faltas');
  assert.deepEqual(first, { key: 'faltas', direction: 'asc' });
  const second = nextSort(first, 'faltas');
  assert.deepEqual(second, { key: 'faltas', direction: 'desc' });
  assert.equal(nextSort(second, 'faltas').direction, 'asc');
  assert.deepEqual(nextSort(second, 'nome'), { key: 'nome', direction: 'asc' });
});

test('participant sort covers every record before the row limit and survives new renders', (t) => {
  const elements = setupDocument({ tablePageSize: '2' });
  t.after(() => setTableSort('table', null));
  const students = [1, 2, 3, 4].map((faltas) => student(`P${faltas}`, { faltas, periodosValidos: faltas }));

  renderStudentTable(students);
  assert.deepEqual(renderedNames(elements.studentTable.innerHTML), ['P1', 'P2']);

  setTableSort('table', { key: 'faltas', direction: 'desc' });
  assert.deepEqual(renderedNames(elements.studentTable.innerHTML), ['P4', 'P3']);
  assert.match(elements.tableDisplayStatus.textContent, /Exibindo 2 de 4 .*por faltas, em ordem decrescente/);

  renderStudentTable([...students, student('P5', { faltas: 5 })]);
  assert.deepEqual(renderedNames(elements.studentTable.innerHTML), ['P5', 'P4']);

  setTableSort('table', null);
  assert.match(elements.tableDisplayStatus.textContent, /por prioridade\./);
});

test('risk list labels the two risk levels and sorts apart from the participant table', (t) => {
  const elements = setupDocument();
  t.after(() => setTableSort('risk', null));
  const students = [
    student('Bia', { situacao: CERTIFICATION_STATUS.naoApto }),
    student('Ana', { periodosValidos: 3, observacao: 'Risco alto: precisa validar todos os períodos restantes.' }),
    student('Fora')
  ];

  renderRiskList(students);
  renderStudentTable(students);
  assert.deepEqual(renderedNames(elements.riskList.innerHTML), ['Bia', 'Ana']);
  assert.match(elements.riskList.innerHTML, />Não apto</);
  assert.match(elements.riskList.innerHTML, />Risco alto</);

  const participantHtml = elements.studentTable.innerHTML;
  setTableSort('risk', { key: 'nome', direction: 'asc' });
  assert.deepEqual(renderedNames(elements.riskList.innerHTML), ['Ana', 'Bia']);
  assert.equal(elements.studentTable.innerHTML, participantHtml);
});

test('risk list title, note, count and empty state follow who is listed', () => {
  const elements = setupDocument();
  const naoApto = student('Bia', { situacao: CERTIFICATION_STATUS.naoApto });
  const riscoAlto = student('Ana', { observacao: 'Risco alto: precisa validar todos os períodos restantes.' });

  renderRiskList([naoApto, riscoAlto]);
  assert.equal(elements.riskTitle.textContent, 'Participantes não aptos ou em risco');
  assert.equal(elements.riskHighNote.hidden, false);
  assert.match(elements.riskDisplayStatus.textContent, /2 de 2 participantes não aptos ou em risco, por prioridade\./);

  renderRiskList([naoApto]);
  assert.equal(elements.riskTitle.textContent, 'Participantes não aptos');
  assert.equal(elements.riskHighNote.hidden, true);
  assert.match(elements.riskDisplayStatus.textContent, /1 de 1 participantes não aptos, por prioridade\./);

  renderRiskList([]);
  assert.equal(elements.riskTitle.textContent, 'Participantes não aptos');
  assert.equal(elements.riskHighNote.hidden, true);
  assert.match(elements.riskList.innerHTML, /Nenhum participante não apto ou em risco/);
  assert.equal(elements.riskDisplayStatus.textContent, 'Exibindo 0 de 0 participantes não aptos.');
});
