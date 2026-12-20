import { CERTIFICATION_STATUS } from './config.js';
import { element, escapeHtml, formatNumber, formatPercent } from './dom.js';
import { describePriorityList, getPriorityStudents, sortStudentsForTable } from './reports.js';

const TABLE_PAGE_SIZE_ID = 'tablePageSize';
const RISK_PAGE_SIZE_ID = 'riskPageSize';

const STATUS_VIEW = {
  [CERTIFICATION_STATUS.apto]: { className: 'status-ok', icon: 'fa-circle-check' },
  [CERTIFICATION_STATUS.acompanhamento]: { className: 'status-watch', icon: 'fa-clock' },
  [CERTIFICATION_STATUS.naoApto]: { className: 'status-danger', icon: 'fa-circle-xmark' }
};

function statusView(student) {
  return {
    label: student.situacao || 'Não informado',
    ...(STATUS_VIEW[student.situacao] ?? STATUS_VIEW[CERTIFICATION_STATUS.acompanhamento])
  };
}

function riskView(student) {
  return student.situacao === CERTIFICATION_STATUS.naoApto
    ? statusView(student)
    : { label: 'Risco alto', className: 'status-watch', icon: 'fa-triangle-exclamation' };
}

// Colunas ordenáveis. Os rótulos de situação, em ordem alfabética, também vão do menos ao mais grave.
const COLUMNS = {
  nome: { label: 'nome', value: (student) => student.nome },
  turma: { label: 'turma', value: (student) => student.turma },
  municipio: { label: 'município', value: (student) => student.municipio },
  educador: { label: 'educador(a)', value: (student) => student.educador },
  presencas: { label: 'presenças', numeric: true, value: (student) => student.presencas },
  faltas: { label: 'faltas', numeric: true, value: (student) => student.faltas },
  dispensas: { label: 'dispensas', numeric: true, value: (student) => student.dispensas },
  periodosValidos: { label: 'válidos', numeric: true, value: (student) => student.periodosValidos },
  percentualFrequencia: { label: 'frequência', numeric: true, value: (student) => student.percentualFrequencia },
  situacao: { label: 'situação', value: (student) => statusView(student).label },
  risco: { label: 'situação', value: (student) => riskView(student).label }
};

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });

function compareText(a, b, factor = 1) {
  const left = String(a ?? '').trim();
  const right = String(b ?? '').trim();
  // Sem informação fica sempre no fim, nas duas direções.
  if (!left || !right) return Number(!left) - Number(!right);
  return collator.compare(left, right) * factor;
}

/** Ordena uma cópia. Sem `sort`, devolve a ordem recebida (prioridade de risco). */
export function sortStudents(students = [], sort = null) {
  const column = COLUMNS[sort?.key];
  if (!column) return [...students];

  const factor = sort.direction === 'desc' ? -1 : 1;
  return [...students].sort((a, b) => {
    const difference = column.numeric
      ? ((Number(column.value(a)) || 0) - (Number(column.value(b)) || 0)) * factor
      : compareText(column.value(a), column.value(b), factor);
    return difference || compareText(a.nome, b.nome);
  });
}

export function nextSort(current, key) {
  return {
    key,
    direction: current?.key === key && current.direction === 'asc' ? 'desc' : 'asc'
  };
}

// A ordenação escolhida fica aqui, e não no DOM, para valer após filtros e recargas.
const views = {
  risk: { prefix: 'risk', sort: null, students: [], render: renderRiskList },
  table: { prefix: 'table', sort: null, students: [], render: renderStudentTable }
};

function syncSortControls({ prefix, sort }) {
  element(`${prefix}Head`)?.querySelectorAll?.('[data-sort-key]').forEach((button) => {
    const direction = button.dataset.sortKey === sort?.key ? sort.direction : '';
    const header = button.closest('th');
    if (direction) {
      header.setAttribute('aria-sort', direction === 'asc' ? 'ascending' : 'descending');
    } else {
      header.removeAttribute('aria-sort');
    }
    const icon = { asc: 'fa-sort-up', desc: 'fa-sort-down' }[direction] ?? 'fa-sort';
    button.querySelector('i').className = `fa-solid ${icon}`;
  });

  const select = element(`${prefix}Sort`);
  if (select) select.value = sort?.key ?? '';

  const directionButton = element(`${prefix}SortDirection`);
  if (directionButton) {
    directionButton.hidden = !sort;
    directionButton.innerHTML = sort?.direction === 'desc'
      ? '<i class="fa-solid fa-arrow-down-wide-short" aria-hidden="true"></i> Decrescente'
      : '<i class="fa-solid fa-arrow-up-short-wide" aria-hidden="true"></i> Crescente';
  }

  const resetButton = element(`${prefix}SortReset`);
  if (resetButton) resetButton.hidden = !sort;
}

export function setTableSort(name, sort) {
  const view = views[name];
  view.sort = sort;
  syncSortControls(view);
  view.render(view.students);
}

function bindSortControls(name) {
  const view = views[name];
  const { prefix } = view;

  element(`${prefix}Head`)?.addEventListener('click', (event) => {
    const key = event.target.closest('[data-sort-key]')?.dataset.sortKey;
    if (key) setTableSort(name, nextSort(view.sort, key));
  });
  element(`${prefix}Sort`)?.addEventListener('change', (event) => {
    const key = event.target.value;
    setTableSort(name, key ? { key, direction: 'asc' } : null);
  });
  element(`${prefix}SortDirection`)?.addEventListener('click', () => {
    if (view.sort) setTableSort(name, nextSort(view.sort, view.sort.key));
  });
  element(`${prefix}SortReset`)?.addEventListener('click', () => {
    setTableSort(name, null);
    // O botão some ao ser usado: leva o foco de volta ao cabeçalho da tabela.
    element(`${prefix}Head`)?.querySelector?.('button')?.focus({ preventScroll: true });
  });
  // O navegador pode restaurar o seletor ao recarregar a página.
  syncSortControls(view);
}

function sortDescription(sort) {
  const column = COLUMNS[sort?.key];
  if (!column) return 'por prioridade';
  return `por ${column.label}, em ordem ${sort.direction === 'desc' ? 'decrescente' : 'crescente'}`;
}

function setText(id, text) {
  const target = element(id);
  // Só escreve quando muda, para o leitor de tela não repetir a cada recarga.
  if (target && target.textContent !== text) target.textContent = text;
}

function readPageSize(id) {
  const value = element(id)?.value ?? '10';
  if (value === 'all') return 'all';
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 10;
}

export function readRiskPageSize() {
  return readPageSize(RISK_PAGE_SIZE_ID);
}

export function readTablePageSize() {
  return readPageSize(TABLE_PAGE_SIZE_ID);
}

function limitRows(students, pageSize) {
  return pageSize === 'all' ? students : students.slice(0, pageSize);
}

function statusBadge({ label, className, icon }, title = '') {
  const titleAttribute = title ? ` title="${escapeHtml(title)}"` : '';
  return `<span class="status-tag ${className}"${titleAttribute}><i class="fa-solid ${icon}" aria-hidden="true"></i>${escapeHtml(label)}</span>`;
}

export function renderRiskList(students = [], pageSize = readRiskPageSize()) {
  views.risk.students = students;
  const target = element('riskList');
  if (!target) return;

  const { sort } = views.risk;
  const riskStudents = sortStudents(getPriorityStudents(students), sort);
  const { hasHighRisk, group, title } = describePriorityList(riskStudents);

  setText('riskTitle', title);
  const highRiskNote = element('riskHighNote');
  if (highRiskNote) highRiskNote.hidden = !hasHighRisk;

  if (riskStudents.length === 0) {
    target.innerHTML = '<tr><td colspan="7">Nenhum participante não apto ou em risco nos filtros atuais.</td></tr>';
    setText('riskDisplayStatus', `Exibindo 0 de 0 participantes ${group}.`);
    return;
  }

  const visibleStudents = limitRows(riskStudents, pageSize);
  target.innerHTML = visibleStudents.map((student) => `
    <tr>
      <td data-label="Nome" class="cell-name">${escapeHtml(student.nome)}</td>
      <td data-label="Turma">${escapeHtml(student.turma)}</td>
      <td data-label="Município">${escapeHtml(student.municipio)}</td>
      <td data-label="Educador(a)">${escapeHtml(student.educador)}</td>
      <td data-label="Válidos" class="cell-number">${formatNumber(student.periodosValidos)}</td>
      <td data-label="Faltas" class="cell-number"><span class="count-pill-red">${formatNumber(student.faltas)}</span></td>
      <td data-label="Situação" class="cell-status">${statusBadge(riskView(student), student.observacao)}</td>
    </tr>
  `).join('');

  setText(
    'riskDisplayStatus',
    `Exibindo ${formatNumber(visibleStudents.length)} de ${formatNumber(riskStudents.length)} participantes ${group}, ${sortDescription(sort)}.`
  );
}

export function renderStudentTable(students = [], pageSize = readTablePageSize()) {
  views.table.students = students;
  const target = element('studentTable');
  if (!target) return;

  if (students.length === 0) {
    target.innerHTML = '<tr><td colspan="10">Nenhum participante encontrado para os filtros atuais.</td></tr>';
    setText('tableDisplayStatus', 'Exibindo 0 de 0 participantes.');
    return;
  }

  const { sort } = views.table;
  const sortedStudents = sortStudents(sortStudentsForTable(students), sort);
  const visibleStudents = limitRows(sortedStudents, pageSize);

  target.innerHTML = visibleStudents.map((student) => `
    <tr>
      <td data-label="Nome" class="cell-name">${escapeHtml(student.nome)}</td>
      <td data-label="Turma">${escapeHtml(student.turma)}</td>
      <td data-label="Município">${escapeHtml(student.municipio)}</td>
      <td data-label="Educador(a)">${escapeHtml(student.educador)}</td>
      <td data-label="Presenças" class="cell-number">${formatNumber(student.presencas)}</td>
      <td data-label="Faltas" class="cell-number">${formatNumber(student.faltas)}</td>
      <td data-label="Dispensas" class="cell-number">${formatNumber(student.dispensas)}</td>
      <td data-label="Válidos" class="cell-number">${formatNumber(student.periodosValidos)}</td>
      <td data-label="Frequência" class="cell-number">${formatPercent(student.percentualFrequencia)}</td>
      <td data-label="Situação" class="cell-status">${statusBadge(statusView(student))}</td>
    </tr>
  `).join('');

  setText(
    'tableDisplayStatus',
    `Exibindo ${formatNumber(visibleStudents.length)} de ${formatNumber(sortedStudents.length)} participantes, ${sortDescription(sort)}.`
  );
}

export function bindTableEvents(callback) {
  element(TABLE_PAGE_SIZE_ID)?.addEventListener('change', callback);
  element(RISK_PAGE_SIZE_ID)?.addEventListener('change', callback);
  bindSortControls('risk');
  bindSortControls('table');
}
