import test from 'node:test';
import assert from 'node:assert/strict';
import { renderKpis, renderProfileAnalytics, renderReportSummary } from '../src/insights.js';

function setup(...ids) {
  const elements = Object.fromEntries(ids.map((id) => [id, {
    innerHTML: '',
    textContent: '',
    classList: { add() {}, remove() {} }
  }]));
  globalThis.document = { getElementById: (id) => elements[id] ?? null };
  return elements;
}

const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/ ([.,:])/g, '$1').trim();

test('renderKpis shows one certification rule', () => {
  const { kpiGrid } = setup('kpiGrid');
  renderKpis({
    totalCursistas: 371, aptos: 206, aptosCertificacao: 207, acompanhamento: 1, naoAptos: 164,
    percentualAptos: 55.5, percentualNaoAptos: 44.2, naoPodemMaisFaltar: 1, desistentes: 6
  });

  const content = text(kpiGrid.innerHTML);
  assert.match(content, /Já atingiram 7 períodos 206 55,5%/);
  assert.match(content, /Frequência mínima garantida/);
  assert.doesNotMatch(content, /Até 3 faltas|207/);
  assert.match(content, /1 não pode mais faltar/);
  assert.match(content, /Não aptos 164/);
  assert.doesNotMatch(content, /Aptos a certificar|undefined|NaN/);
});

test('renderReportSummary writes one sentence with singular forms', () => {
  const { reportSummary } = setup('reportSummary');
  renderReportSummary({
    totalCursistas: 1, totalTurmas: 1, totalEducadores: 1, percentualGeralFrequencia: 80,
    aptos: 1, acompanhamento: 0, naoAptos: 0
  });
  assert.equal(
    text(reportSummary.innerHTML),
    'O recorte reúne 1 cursista em 1 turma, com 1 educador(a) e 80% de frequência: 1 já atingiu os 7 períodos exigidos.'
  );
});

test('renderReportSummary handles an empty cut', () => {
  const { reportSummary } = setup('reportSummary');
  renderReportSummary({ totalCursistas: 0 });
  assert.equal(text(reportSummary.innerHTML), 'Nenhum cursista corresponde aos filtros aplicados.');
});

test('renderProfileAnalytics tolerates missing analytics', () => {
  const { profileSummary } = setup('profileSummary', 'profileStatus');
  renderProfileAnalytics(null);
  assert.match(profileSummary.innerHTML, /Perfis vinculados/);
});
