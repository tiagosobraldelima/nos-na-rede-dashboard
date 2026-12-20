import { element, escapeHtml, formatDateTime, normalizeSearch } from './dom.js';

const FILTER_IDS = {
  turma: 'filterTurma',
  municipio: 'filterMunicipio',
  educador: 'filterEducador',
  genero: 'filterGenero',
  racaEtnia: 'filterRacaEtnia',
  vinculoProfissional: 'filterVinculoProfissional',
  situacao: 'filterSituacao',
  statusInscricao: 'filterStatusInscricao',
  busca: 'filterBusca'
};

function setSelectOptions(id, options, selectedValue) {
  const select = element(id);
  if (!select) return;

  const values = ['Todos', ...options.filter(Boolean)];
  const selected = values.includes(selectedValue) ? selectedValue : 'Todos';
  select.innerHTML = values
    .map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`)
    .join('');
  select.value = selected;
  return selected;
}

const STUDENT_SEARCH_KEY_CACHE = new WeakMap();

function getStudentSearchKey(student) {
  let key = STUDENT_SEARCH_KEY_CACHE.get(student);
  if (key === undefined) {
    key = normalizeSearch([
      student.nome,
      student.cpf,
      student.inscricao,
      student.turma,
      student.municipio,
      student.educador
    ].join(' '));
    STUDENT_SEARCH_KEY_CACHE.set(student, key);
  }
  return key;
}

function studentMatchesFilter(student, filters = {}, ignoredKey = '', buscaNormalized = '') {
  const checks = {
    turma: () => !filters.turma || filters.turma === 'Todos' || student.turma === filters.turma,
    municipio: () => !filters.municipio || filters.municipio === 'Todos' || student.municipio === filters.municipio,
    educador: () => !filters.educador || filters.educador === 'Todos' || student.educador === filters.educador,
    genero: () => !filters.genero || filters.genero === 'Todos' || student.perfil?.genero === filters.genero,
    racaEtnia: () => !filters.racaEtnia || filters.racaEtnia === 'Todos' || student.perfil?.racaEtnia === filters.racaEtnia,
    vinculoProfissional: () => (
      !filters.vinculoProfissional
      || filters.vinculoProfissional === 'Todos'
      || student.perfil?.vinculoProfissional === filters.vinculoProfissional
    ),
    situacao: () => !filters.situacao || filters.situacao === 'Todos' || student.situacao === filters.situacao,
    statusInscricao: () => (
      !filters.statusInscricao
      || filters.statusInscricao === 'Todos'
      || student.statusInscricao === filters.statusInscricao
    ),
    busca: () => !buscaNormalized || getStudentSearchKey(student).includes(buscaNormalized)
  };

  return Object.entries(checks).every(([key, check]) => key === ignoredKey || check());
}

function optionsFor(model, filters, ignoredKey, selector, buscaNormalized = '') {
  return [...new Set((model.students ?? [])
    .filter((student) => studentMatchesFilter(student, filters, ignoredKey, buscaNormalized))
    .map(selector)
    .filter(Boolean))]
    .sort((a, b) => String(a).localeCompare(String(b), 'pt-BR'));
}

export function populateFilters(model, currentFilters = {}) {
  const normalizedFilters = {
    turma: currentFilters.turma ?? 'Todos',
    municipio: currentFilters.municipio ?? 'Todos',
    educador: currentFilters.educador ?? 'Todos',
    genero: currentFilters.genero ?? 'Todos',
    racaEtnia: currentFilters.racaEtnia ?? 'Todos',
    vinculoProfissional: currentFilters.vinculoProfissional ?? 'Todos',
    situacao: currentFilters.situacao ?? 'Todos',
    statusInscricao: currentFilters.statusInscricao ?? 'Todos',
    busca: currentFilters.busca ?? ''
  };
  const buscaNormalized = normalizeSearch(normalizedFilters.busca);

  setSelectOptions(FILTER_IDS.turma, optionsFor(model, normalizedFilters, 'turma', (student) => student.turma, buscaNormalized), normalizedFilters.turma);
  setSelectOptions(FILTER_IDS.municipio, optionsFor(model, normalizedFilters, 'municipio', (student) => student.municipio, buscaNormalized), normalizedFilters.municipio);
  setSelectOptions(FILTER_IDS.educador, optionsFor(model, normalizedFilters, 'educador', (student) => student.educador, buscaNormalized), normalizedFilters.educador);
  setSelectOptions(FILTER_IDS.genero, optionsFor(model, normalizedFilters, 'genero', (student) => student.perfil?.genero, buscaNormalized), normalizedFilters.genero);
  setSelectOptions(FILTER_IDS.racaEtnia, optionsFor(model, normalizedFilters, 'racaEtnia', (student) => student.perfil?.racaEtnia, buscaNormalized), normalizedFilters.racaEtnia);
  setSelectOptions(
    FILTER_IDS.vinculoProfissional,
    optionsFor(model, normalizedFilters, 'vinculoProfissional', (student) => student.perfil?.vinculoProfissional, buscaNormalized),
    normalizedFilters.vinculoProfissional
  );
  setSelectOptions(
    FILTER_IDS.situacao,
    optionsFor(model, normalizedFilters, 'situacao', (student) => student.situacao, buscaNormalized),
    normalizedFilters.situacao
  );
  setSelectOptions(
    FILTER_IDS.statusInscricao,
    optionsFor(model, normalizedFilters, 'statusInscricao', (student) => student.statusInscricao, buscaNormalized),
    normalizedFilters.statusInscricao
  );

  const busca = element(FILTER_IDS.busca);
  if (busca) busca.value = normalizedFilters.busca;
}

export function renderLoadState({ status, message, updatedAt } = {}) {
  const statusElement = element('loadStatus');
  const updatedElement = element('lastUpdated');
  const timestamp = formatDateTime(updatedAt);

  if (statusElement) {
    statusElement.classList.remove('is-loading', 'is-ok', 'is-error');
    if (status) statusElement.classList.add(`is-${status}`);
  }

  if (updatedElement) {
    updatedElement.textContent = [message, timestamp].filter(Boolean).join(' • ');
  }
}

export function readFilters() {
  return {
    turma: element(FILTER_IDS.turma)?.value || 'Todos',
    municipio: element(FILTER_IDS.municipio)?.value || 'Todos',
    educador: element(FILTER_IDS.educador)?.value || 'Todos',
    genero: element(FILTER_IDS.genero)?.value || 'Todos',
    racaEtnia: element(FILTER_IDS.racaEtnia)?.value || 'Todos',
    vinculoProfissional: element(FILTER_IDS.vinculoProfissional)?.value || 'Todos',
    encontro: 'Todos',
    situacao: element(FILTER_IDS.situacao)?.value || 'Todos',
    statusInscricao: element(FILTER_IDS.statusInscricao)?.value || 'Todos',
    busca: element(FILTER_IDS.busca)?.value || ''
  };
}

export function bindFilterEvents(callback) {
  for (const id of Object.values(FILTER_IDS)) {
    const input = element(id);
    if (!input) continue;
    input.addEventListener(id === FILTER_IDS.busca ? 'input' : 'change', callback);
  }

  const resetButton = element('resetFilters');
  if (resetButton) {
    resetButton.addEventListener('click', () => {
      for (const [key, id] of Object.entries(FILTER_IDS)) {
        const input = element(id);
        if (!input) continue;
        input.value = key === 'busca' ? '' : 'Todos';
      }
      callback();
    });
  }
}
