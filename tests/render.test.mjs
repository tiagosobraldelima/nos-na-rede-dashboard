import test from 'node:test';
import assert from 'node:assert/strict';
import { CERTIFICATION_STATUS } from '../src/config.js';
import {
  populateFilters,
  readFilters,
  renderKpis,
  renderLoadState,
  renderProfileAnalytics,
  renderReportSummary,
  renderRiskList,
  renderStudentTable,
  readRiskPageSize,
  readTablePageSize
} from '../src/render.js';

class FakeClassList {
  constructor() {
    this.classes = new Set();
  }

  add(...classes) {
    classes.forEach((className) => this.classes.add(className));
  }

  remove(...classes) {
    classes.forEach((className) => this.classes.delete(className));
  }

  contains(className) {
    return this.classes.has(className);
  }
}

class FakeElement {
  constructor(id, tagName = 'div') {
    this.id = id;
    this.tagName = tagName.toUpperCase();
    this.innerHTML = '';
    this.textContent = '';
    this.value = '';
    this.listeners = {};
    this.classList = new FakeClassList();
  }

  addEventListener(event, callback) {
    this.listeners[event] = callback;
  }

  dispatch(event) {
    this.listeners[event]?.({ target: this });
  }
}

function setupDocument() {
  const elements = new Map();
  const ids = [
    'loadStatus',
    'lastUpdated',
    'filterTurma',
    'filterMunicipio',
    'filterEducador',
    'filterGenero',
    'filterRacaEtnia',
    'filterVinculoProfissional',
    'filterSituacao',
    'filterStatusInscricao',
    'filterBusca',
    'kpiGrid',
    'reportSummary',
    'profileSummary',
    'profileStatus',
    'profileTable',
    'riskList',
    'riskDisplayStatus',
    'riskPageSize',
    'studentTable',
    'tableDisplayStatus',
    'tablePageSize',
    'resetFilters'
  ];

  ids.forEach((id) => elements.set(id, new FakeElement(id)));
  globalThis.document = {
    getElementById(id) {
      return elements.get(id) ?? null;
    }
  };

  return elements;
}

test('populateFilters preserves valid selections and readFilters returns the current state', () => {
  setupDocument();
  const model = {
    students: [{
      nome: 'Ana Teste',
      turma: 'Turma B',
      municipio: 'Maceió',
      educador: 'Educadora',
      situacao: CERTIFICATION_STATUS.naoApto,
      statusInscricao: 'INSCRITO',
      perfil: {
        genero: 'Mulher cisgênero',
        racaEtnia: 'Parda',
        vinculoProfissional: 'Contrato'
      }
    }],
    options: {
      turmas: ['Turma A', 'Turma B'],
      municipios: ['Maceió'],
      educadores: ['Educadora'],
      generos: ['Mulher cisgênero'],
      racasEtnias: ['Parda'],
      vinculosProfissionais: ['Contrato'],
      statusInscricao: ['INSCRITO']
    }
  };

  populateFilters(model, {
    turma: 'Turma B',
    municipio: 'Maceió',
    educador: 'Educadora',
    genero: 'Mulher cisgênero',
    racaEtnia: 'Parda',
    vinculoProfissional: 'Contrato',
    situacao: CERTIFICATION_STATUS.naoApto,
    statusInscricao: 'INSCRITO',
    busca: 'ana'
  });

  assert.match(document.getElementById('filterTurma').innerHTML, /value="Todos"/);
  assert.equal(document.getElementById('filterTurma').value, 'Turma B');
  assert.equal(document.getElementById('filterMunicipio').value, 'Maceió');
  assert.deepEqual(readFilters(), {
    turma: 'Turma B',
    municipio: 'Maceió',
    educador: 'Educadora',
    genero: 'Mulher cisgênero',
    racaEtnia: 'Parda',
    vinculoProfissional: 'Contrato',
    encontro: 'Todos',
    situacao: CERTIFICATION_STATUS.naoApto,
    statusInscricao: 'INSCRITO',
    busca: 'ana'
  });
});

test('populateFilters restricts turma options to the selected educator', () => {
  setupDocument();
  const model = {
    students: [
      { turma: 'Turma A', municipio: 'Maceió', educador: 'Educadora 1', perfil: {} },
      { turma: 'Turma B', municipio: 'Arapiraca', educador: 'Educadora 1', perfil: {} },
      { turma: 'Turma C', municipio: 'Penedo', educador: 'Educadora 2', perfil: {} }
    ],
    options: {
      turmas: ['Turma A', 'Turma B', 'Turma C'],
      municipios: ['Maceió'],
      educadores: ['Educadora 1', 'Educadora 2'],
      statusInscricao: ['INSCRITO']
    }
  };

  populateFilters(model, {
    educador: 'Educadora 1',
    turma: 'Todos'
  });

  const turmaSelect = document.getElementById('filterTurma');
  assert.match(turmaSelect.innerHTML, /Turma A/);
  assert.match(turmaSelect.innerHTML, /Turma B/);
  assert.doesNotMatch(turmaSelect.innerHTML, /Turma C/);
  assert.equal(turmaSelect.value, 'Todos');
  const municipioSelect = document.getElementById('filterMunicipio');
  assert.match(municipioSelect.innerHTML, /Maceió/);
  assert.match(municipioSelect.innerHTML, /Arapiraca/);
  assert.doesNotMatch(municipioSelect.innerHTML, /Penedo/);
});

test('populateFilters restricts educator options to the selected turma', () => {
  setupDocument();
  const model = {
    students: [
      { turma: 'Turma A', municipio: 'Maceió', educador: 'Educadora 1', perfil: {} },
      { turma: 'Turma B', municipio: 'Maceió', educador: 'Educadora 1', perfil: {} },
      { turma: 'Turma C', municipio: 'Penedo', educador: 'Educadora 2', perfil: {} }
    ],
    options: {
      turmas: ['Turma A', 'Turma B', 'Turma C'],
      municipios: ['Maceió'],
      educadores: ['Educadora 1', 'Educadora 2'],
      statusInscricao: ['INSCRITO']
    }
  };

  populateFilters(model, {
    turma: 'Turma C',
    educador: 'Educadora 1'
  });

  const educadorSelect = document.getElementById('filterEducador');
  assert.match(educadorSelect.innerHTML, /Educadora 2/);
  assert.doesNotMatch(educadorSelect.innerHTML, /Educadora 1/);
  assert.equal(educadorSelect.value, 'Todos');
});

test('populateFilters hides missing values that are not useful as filter options', () => {
  setupDocument();
  populateFilters({
    students: [
      { nome: 'Ana', turma: 'A', municipio: 'Não Informado', educador: 'Maria' },
      { nome: 'Bia', turma: '-', municipio: '-', educador: 'Não Informado', statusInscricao: '-' }
    ]
  });

  const educador = document.getElementById('filterEducador').innerHTML;
  assert.match(educador, /Maria/);
  assert.doesNotMatch(educador, /Não Informado/);
  for (const id of ['filterTurma', 'filterMunicipio', 'filterStatusInscricao']) {
    assert.doesNotMatch(document.getElementById(id).innerHTML, />-</);
  }
  assert.match(document.getElementById('filterMunicipio').innerHTML, /Não Informado/);
});

test('populateFilters restricts profile options using the current analytical cut', () => {
  setupDocument();
  const model = {
    students: [
      {
        turma: 'Turma A',
        municipio: 'Maceió',
        educador: 'Educadora 1',
        situacao: CERTIFICATION_STATUS.acompanhamento,
        statusInscricao: 'INSCRITO',
        perfil: {
          genero: 'Mulher cisgênero',
          racaEtnia: 'Parda',
          vinculoProfissional: 'Contrato'
        }
      },
      {
        turma: 'Turma B',
        municipio: 'Penedo',
        educador: 'Educadora 2',
        situacao: CERTIFICATION_STATUS.acompanhamento,
        statusInscricao: 'INSCRITO',
        perfil: {
          genero: 'Homem cisgênero',
          racaEtnia: 'Branca',
          vinculoProfissional: 'Estatutário'
        }
      }
    ],
    options: {}
  };

  populateFilters(model, {
    educador: 'Educadora 1',
    turma: 'Todos'
  });

  assert.match(document.getElementById('filterGenero').innerHTML, /Mulher cisgênero/);
  assert.doesNotMatch(document.getElementById('filterGenero').innerHTML, /Homem cisgênero/);
  assert.match(document.getElementById('filterRacaEtnia').innerHTML, /Parda/);
  assert.doesNotMatch(document.getElementById('filterRacaEtnia').innerHTML, /Branca/);
  assert.match(document.getElementById('filterVinculoProfissional').innerHTML, /Contrato/);
  assert.doesNotMatch(document.getElementById('filterVinculoProfissional').innerHTML, /Estatutário/);
});

test('render helpers escape text and render empty states', () => {
  setupDocument();

  renderKpis({
    totalCursistas: 1,
    totalTurmas: 1,
    totalMunicipios: 1,
    totalEducadores: 1,
    periodosPorCursista: 10,
    periodosPrevistosTotal: 10,
    presencas: 7,
    faltas: 2,
    dispensas: 1,
    percentualGeralFrequencia: 80,
    aptos: 1,
    acompanhamento: 0,
    naoAptos: 0,
    percentualAptos: 100,
    percentualAcompanhamento: 0,
    percentualNaoAptos: 0
  });
  assert.match(document.getElementById('kpiGrid').innerHTML, /Total de cursistas/);
  assert.match(document.getElementById('kpiGrid').innerHTML, /80%/);

  renderRiskList([]);
  assert.match(document.getElementById('riskList').innerHTML, /Nenhum participante/);

  renderRiskList([{
    nome: 'Maria Teste',
    turma: 'Turma A',
    municipio: 'Maceió',
    educador: 'Educadora',
    periodosValidos: 0,
    faltas: 6,
    situacao: CERTIFICATION_STATUS.naoApto,
    observacao: 'Não apto: <b>atenção</b>'
  }]);
  assert.match(document.getElementById('riskList').innerHTML, /<tr>/);
  assert.match(document.getElementById('riskList').innerHTML, /count-pill-red/);
  assert.match(document.getElementById('riskList').innerHTML, /&lt;b&gt;atenção&lt;\/b&gt;/);

  renderStudentTable([{
    nome: '<script>bad</script>',
    turma: 'Turma A',
    municipio: 'Maceió',
    educador: 'Educadora',
    presencas: 1,
    faltas: 2,
    dispensas: 3,
    periodosValidos: 4,
    percentualFrequencia: 40,
    situacao: CERTIFICATION_STATUS.acompanhamento,
    observacao: 'Risco alto: <b>atenção</b>'
  }]);
  assert.match(document.getElementById('studentTable').innerHTML, /&lt;script&gt;bad&lt;\/script&gt;/);
  assert.doesNotMatch(document.getElementById('studentTable').innerHTML, /&lt;b&gt;atenção&lt;\/b&gt;/);
});

test('renderStudentTable respects the selected row limit without changing the filtered total', () => {
  const elements = setupDocument();
  elements.get('tablePageSize').value = '10';
  const students = Array.from({ length: 12 }, (_, index) => ({
    nome: `Cursista ${String(index + 1).padStart(2, '0')}`,
    turma: 'Turma A',
    municipio: 'Maceió',
    educador: 'Educadora',
    presencas: 1,
    faltas: index,
    dispensas: 0,
    periodosValidos: index,
    percentualFrequencia: 10,
    situacao: CERTIFICATION_STATUS.acompanhamento,
    observacao: 'Atenção'
  }));

  assert.equal(readTablePageSize(), 10);
  renderStudentTable(students);

  const html = document.getElementById('studentTable').innerHTML;
  assert.equal((html.match(/<tr>/g) ?? []).length, 10);
  assert.match(document.getElementById('tableDisplayStatus').textContent, /Exibindo 10 de 12/);

  elements.get('tablePageSize').value = 'all';
  assert.equal(readTablePageSize(), 'all');
  renderStudentTable(students);
  assert.equal((document.getElementById('studentTable').innerHTML.match(/<tr>/g) ?? []).length, 12);
});

test('renderRiskList respects the selected row limit without changing the filtered total', () => {
  const elements = setupDocument();
  elements.get('riskPageSize').value = '10';
  const students = Array.from({ length: 12 }, (_, index) => ({
    nome: `Cursista ${String(index + 1).padStart(2, '0')}`,
    turma: 'Turma A',
    municipio: 'Maceió',
    educador: 'Educadora',
    periodosValidos: index,
    faltas: 12 - index,
    situacao: CERTIFICATION_STATUS.naoApto,
    observacao: 'Não apto: não consegue mais atingir 7 períodos válidos.'
  }));

  assert.equal(readRiskPageSize(), 10);
  renderRiskList(students);

  const html = document.getElementById('riskList').innerHTML;
  assert.equal((html.match(/<tr>/g) ?? []).length, 10);
  assert.match(document.getElementById('riskDisplayStatus').textContent, /Exibindo 10 de 12/);

  elements.get('riskPageSize').value = 'all';
  assert.equal(readRiskPageSize(), 'all');
  renderRiskList(students);
  assert.equal((document.getElementById('riskList').innerHTML.match(/<tr>/g) ?? []).length, 12);
});

test('renderReportSummary explains the current filtered cut', () => {
  setupDocument();

  renderReportSummary({
    totalCursistas: 10,
    totalTurmas: 2,
    totalEducadores: 1,
    percentualGeralFrequencia: 70,
    aptos: 3,
    acompanhamento: 5,
    naoAptos: 2,
    percentualAptos: 30,
    percentualNaoAptos: 20
  });

  const html = document.getElementById('reportSummary').innerHTML;
  assert.match(html, /10 cursistas/);
  assert.match(html, /2 turmas/);
  assert.match(html, /70%/);
  assert.match(html, /3 já atingiram/);
  assert.match(html, /5 estão em acompanhamento/);
  assert.match(html, /2 não estão aptos/);
});

test('renderProfileAnalytics renders compact aggregate cards without a table', () => {
  setupDocument();

  renderProfileAnalytics({
    available: true,
    minGroupSize: 5,
    smallGroupsCollapsed: 2,
    coverage: {
      totalAttendance: 10,
      totalProfiles: 12,
      matched: 8,
      unmatchedAttendance: 2,
      profileOnly: 4,
      percentMatched: 80
    },
    rows: []
  });

  assert.match(document.getElementById('profileSummary').innerHTML, /Perfis vinculados/);
  assert.match(document.getElementById('profileSummary').innerHTML, /80%/);
  assert.match(document.getElementById('profileSummary').innerHTML, /Sem perfil vinculado/);
  assert.doesNotMatch(document.getElementById('profileSummary').innerHTML, /Grupos protegidos/);
  assert.equal(document.getElementById('profileStatus').textContent, '');
});

test('renderProfileAnalytics keeps dashboard usable when complementary data fails', () => {
  setupDocument();

  renderProfileAnalytics({
    available: false,
    minGroupSize: 5,
    coverage: {},
    rows: []
  }, 'Dados complementares indisponíveis no momento.');

  assert.match(document.getElementById('profileStatus').textContent, /indisponíveis/);
  assert.equal(document.getElementById('profileStatus').classList.contains('is-error'), true);
});

test('renderLoadState updates status classes and last updated timestamp', () => {
  setupDocument();

  renderLoadState({
    status: 'ok',
    message: 'Dados atualizados',
    updatedAt: new Date('2026-06-23T12:34:56')
  });

  assert.equal(document.getElementById('lastUpdated').textContent, 'Dados atualizados • 23/06/2026 12:34:56');
  assert.equal(document.getElementById('loadStatus').classList.contains('is-ok'), true);
});
