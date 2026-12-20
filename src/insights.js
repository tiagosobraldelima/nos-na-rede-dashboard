import { MIN_VALID_PERIODS } from './config.js';
import { element, escapeHtml, formatNumber, formatPercent } from './dom.js';

function plural(value, singular, pluralForm) {
  return Number(value) === 1 ? singular : pluralForm;
}

function count(value, singular, pluralForm) {
  return `${formatNumber(value)} ${plural(value, singular, pluralForm)}`;
}

function figureList(className, figures) {
  return `
    <dl class="${className}">
      ${figures.map(([label, value, helper]) => `
        <div>
          <dt>${escapeHtml(label)}</dt>
          <dd>${escapeHtml(value)}${helper ? ` <small>${escapeHtml(helper)}</small>` : ''}</dd>
        </div>
      `).join('')}
    </dl>
  `;
}

export function renderKpis(summary = {}) {
  const target = element('kpiGrid');
  if (!target) return;

  const total = summary.totalCursistas ?? 0;
  const semMargem = summary.naoPodemMaisFaltar ?? 0;
  const situations = [
    {
      tone: 'ok',
      label: `Já atingiram ${MIN_VALID_PERIODS} períodos`,
      value: summary.aptos,
      percent: summary.percentualAptos,
      helper: summary.aptosCertificacao === undefined
        ? 'Frequência mínima garantida'
        : `Até 3 faltas: ${formatNumber(summary.aptosCertificacao)}`
    },
    {
      tone: 'attention',
      label: 'Em acompanhamento',
      value: summary.acompanhamento,
      percent: summary.percentualAcompanhamento,
      helper: semMargem
        ? `Em risco: ${formatNumber(semMargem)} ${plural(semMargem, 'não pode', 'não podem')} mais faltar`
        : `Ainda sem os ${MIN_VALID_PERIODS} períodos`
    },
    {
      tone: 'lost',
      label: 'Não aptos',
      value: summary.naoAptos,
      percent: summary.percentualNaoAptos,
      helper: `Não alcançam mais ${MIN_VALID_PERIODS} períodos`
    }
  ];

  target.innerHTML = `
    <article class="panel kpi-panel">
      <h2>Situação para certificação</h2>
      <ul class="situations">
        ${situations.map(({ tone, label, value, percent, helper }) => `
          <li class="situation is-${tone}">
            <h3>${escapeHtml(label)}</h3>
            <p class="situation-value">
              <strong>${formatNumber(value)}</strong>
              <span>${formatPercent(percent ?? 0)}</span>
            </p>
            <p class="situation-helper">${escapeHtml(helper)}</p>
          </li>
        `).join('')}
      </ul>
    </article>
    <article class="panel kpi-panel">
      <h2>Frequência e abrangência</h2>
      ${figureList('figure-grid', [
    ['Total de cursistas', formatNumber(total)],
    ['Taxa de frequência', formatPercent(summary.percentualGeralFrequencia ?? 0)],
    ['Presenças', formatNumber(summary.presencas)],
    ['Faltas', formatNumber(summary.faltas)],
    ['Turmas', formatNumber(summary.totalTurmas)],
    ['Municípios', formatNumber(summary.totalMunicipios)],
    ['Educadores(as)', formatNumber(summary.totalEducadores)],
    ['Desistentes', formatNumber(summary.desistentes), `(${formatPercent(summary.percentualDesistentes ?? 0)})`]
  ])}
    </article>
  `;
}

function joinClauses(clauses) {
  if (clauses.length < 2) return clauses.join('');
  return `${clauses.slice(0, -1).join(', ')} e ${clauses.at(-1)}`;
}

// O resumo é lido por leitores de tela a cada mudança; sem isto, a recarga de 60 s o repetiria.
const lastSummary = new WeakMap();

function setIfChanged(target, html) {
  if (lastSummary.get(target) === html) return;
  lastSummary.set(target, html);
  target.innerHTML = html;
}

export function renderReportSummary(summary = {}) {
  const target = element('reportSummary');
  if (!target) return;

  const total = summary.totalCursistas ?? 0;
  if (!total) {
    setIfChanged(target, '<p>Nenhum cursista corresponde aos filtros aplicados.</p>');
    return;
  }

  const clauses = [
    [summary.aptos, `já atingiu os ${MIN_VALID_PERIODS} períodos exigidos`, `já atingiram os ${MIN_VALID_PERIODS} períodos exigidos`],
    [summary.acompanhamento, 'está em acompanhamento', 'estão em acompanhamento'],
    [summary.naoAptos, 'não está apto', 'não estão aptos']
  ]
    .filter(([value]) => value > 0)
    .map(([value, singular, pluralForm]) => count(value, singular, pluralForm));

  setIfChanged(target, `
    <p>O recorte reúne <strong>${count(total, 'cursista', 'cursistas')}</strong> em
    ${count(summary.totalTurmas, 'turma', 'turmas')}, com ${count(summary.totalEducadores, 'educador(a)', 'educadores(as)')}
    e <strong>${formatPercent(summary.percentualGeralFrequencia ?? 0)}</strong> de frequência${clauses.length ? `: ${joinClauses(clauses)}` : ''}.</p>
  `);
}

export function renderProfileAnalytics(profileAnalytics, loadIssue = '') {
  const summaryTarget = element('profileSummary');
  const statusTarget = element('profileStatus');
  if (!summaryTarget) return;

  const analytics = profileAnalytics ?? {};
  const coverage = analytics.coverage ?? {};
  const unavailable = loadIssue || analytics.available === false;

  if (statusTarget) {
    statusTarget.textContent = unavailable
      ? (loadIssue || 'Dados complementares indisponíveis no momento. A análise principal permanece ativa.')
      : `Proteção aplicada: grupos com menos de ${formatNumber(analytics.minGroupSize ?? 5)} cursistas foram agrupados.`;
    statusTarget.classList.remove('is-error');
    if (unavailable) statusTarget.classList.add('is-error');
  }

  summaryTarget.innerHTML = figureList('figure-grid profile-figures', [
    ['Registros complementares', formatNumber(coverage.totalProfiles), `${formatNumber(coverage.profileOnly)} sem vínculo com a base de presenças`],
    ['Perfis vinculados', formatNumber(coverage.matched), `${formatPercent(coverage.percentMatched ?? 0)} da base de presenças`],
    ['Sem perfil vinculado', formatNumber(coverage.unmatchedAttendance), 'Na base de presenças'],
    ['Grupos protegidos', formatNumber(analytics.smallGroupsCollapsed), 'Agrupados por privacidade']
  ]);
}
