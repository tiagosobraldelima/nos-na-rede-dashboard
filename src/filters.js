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

const FILTER_LABELS = {
  turma: 'Turma',
  municipio: 'Município',
  educador: 'Educador(a)',
  situacao: 'Situação',
  genero: 'Identidade de gênero',
  racaEtnia: 'Raça/etnia',
  vinculoProfissional: 'Vínculo profissional',
  statusInscricao: 'Status de inscrição',
  busca: 'Busca'
};

const MORE_FILTER_KEYS = ['genero', 'racaEtnia', 'vinculoProfissional', 'statusInscricao'];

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

// Na planilha, "-" marca campo sem valor: não é opção de filtro.
const isRealOption = (value) => Boolean(value) && !/^[-–—\s]+$/.test(value);

function optionsFor(model, filters, ignoredKey, selector, buscaNormalized = '') {
  return [...new Set((model.students ?? [])
    .filter((student) => studentMatchesFilter(student, filters, ignoredKey, buscaNormalized))
    .map(selector)
    .filter(isRealOption))]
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

  // Quem está sem educador(a) continua nos totais; só não vira opção deste filtro.
  const educadorOptions = optionsFor(model, normalizedFilters, 'educador', (student) => student.educador, buscaNormalized)
    .filter((educador) => normalizeSearch(educador) !== 'NAO INFORMADO');

  setSelectOptions(FILTER_IDS.turma, optionsFor(model, normalizedFilters, 'turma', (student) => student.turma, buscaNormalized), normalizedFilters.turma);
  setSelectOptions(FILTER_IDS.municipio, optionsFor(model, normalizedFilters, 'municipio', (student) => student.municipio, buscaNormalized), normalizedFilters.municipio);
  setSelectOptions(FILTER_IDS.educador, educadorOptions, normalizedFilters.educador);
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

  renderActiveFilters(readFilters());
}

export function getActiveFilters(filters = {}) {
  return Object.entries(FILTER_LABELS)
    .map(([key, label]) => ({ key, label, value: String(filters[key] ?? '').trim() }))
    .filter(({ key, value }) => value && (key === 'busca' || value !== 'Todos'));
}

export function activeFiltersHtml(activeFilters) {
  return activeFilters.map(({ key, label, value }) => {
    const text = escapeHtml(`${label}: ${value}`);
    return `<li><button type="button" class="filter-tag" data-filter-key="${key}" title="${text}" aria-label="Remover filtro ${text}">`
      + `<span class="filter-tag-text">${text}</span><span aria-hidden="true">&times;</span></button></li>`;
  }).join('');
}

function withCount(text, count) {
  return count ? `${text} (${count})` : text;
}

let lastTagsHtml = null;

export function renderActiveFilters(filters = {}) {
  const list = element('activeFilters');
  if (!list) return;

  const active = getActiveFilters(filters);
  const html = activeFiltersHtml(active);
  // Sem mudança, não recria os botões: a recarga de 60 s não pode tirar o foco deles.
  if (html !== lastTagsHtml) {
    list.innerHTML = html;
    lastTagsHtml = html;
  }
  list.hidden = !active.length;

  const resetButton = element('resetFilters');
  if (resetButton) resetButton.hidden = !active.length;

  const toggleLabel = element('toggleFiltersLabel');
  if (toggleLabel) toggleLabel.textContent = withCount('Filtros', active.length);

  const moreLabel = element('toggleMoreFiltersLabel');
  if (moreLabel) {
    const moreCount = active.filter(({ key }) => MORE_FILTER_KEYS.includes(key)).length;
    moreLabel.textContent = withCount('Mais filtros', moreCount);
  }
}

function clearFilter(key) {
  const input = element(FILTER_IDS[key]);
  if (input) input.value = key === 'busca' ? '' : 'Todos';
}

// No celular o primeiro controle visível é o botão "Filtros"; no desktop, o select de turma.
function focusFirstFilterControl() {
  const toggle = element('toggleFilters');
  const target = toggle?.offsetParent ? toggle : element(FILTER_IDS.turma);
  target?.focus?.({ preventScroll: true });
}

function bindActiveFilters(callback) {
  const list = element('activeFilters');
  list?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-filter-key]');
    if (!button) return;

    const index = [...list.querySelectorAll('[data-filter-key]')].indexOf(button);
    clearFilter(button.dataset.filterKey);
    callback();

    const remaining = [...list.querySelectorAll('[data-filter-key]')];
    const next = remaining[index] ?? remaining.at(-1);
    if (next) next.focus({ preventScroll: true });
    else focusFirstFilterControl();
  });
}

function bindFilterPanels() {
  const toggle = element('toggleFilters');
  const panel = element('filtersPanel');
  if (toggle && panel) {
    toggle.addEventListener('click', () => {
      const isOpen = panel.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(isOpen));
    });
  }

  const moreToggle = element('toggleMoreFilters');
  const morePanel = element('moreFilters');
  if (moreToggle && morePanel) {
    moreToggle.addEventListener('click', () => {
      morePanel.hidden = !morePanel.hidden;
      moreToggle.setAttribute('aria-expanded', String(!morePanel.hidden));
    });
  }
}

// Publica a altura da barra fixa para quem precisa parar logo abaixo dela (cabeçalho da tabela).
function trackStickyOffset() {
  if (typeof ResizeObserver === 'undefined') return;
  const bar = document.querySelector?.('.filters-card');
  if (!bar) return;

  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--sticky-offset', `${bar.offsetHeight}px`);
  }).observe(bar);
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
      Object.keys(FILTER_IDS).forEach(clearFilter);
      callback();
      // O botão some quando não há filtro ativo; o foco precisa de outro destino.
      if (resetButton.hidden) focusFirstFilterControl();
    });
  }

  bindActiveFilters(callback);
  bindFilterPanels();
  trackStickyOffset();
}
