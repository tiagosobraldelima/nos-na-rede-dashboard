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
      helper: 'Frequência mínima garantida',
      extra: ['Até 3 faltas', summary.aptosCertificacao]
    },
    {
      tone: 'attention',
      label: 'Em acompanhamento',
      value: summary.acompanhamento,
      percent: summary.percentualAcompanhamento,
      helper: semMargem
        ? `Em risco: ${formatNumber(semMargem)} ${plural(semMargem, 'não pode', 'não podem')} mais faltar`
        : `Em risco: ainda sem os ${MIN_VALID_PERIODS} períodos`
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
    <h2 class="kpi-title">Situação para certificação</h2>
    <div class="certification">
      ${situations.map(({ tone, label, value, percent, helper, extra }) => `
        <article class="certification-card is-${tone}">
          <h3>${escapeHtml(label)}</h3>
          <p class="certification-value">
            <strong>${formatNumber(value)}</strong>
            <span>de ${formatNumber(total)} (${formatPercent(percent ?? 0)})</span>
          </p>
          <p class="certification-helper">${escapeHtml(helper)}</p>
          ${extra && extra[1] !== undefined ? `
            <p class="certification-extra">${escapeHtml(extra[0])}: <strong>${formatNumber(extra[1])}</strong></p>
          ` : ''}
        </article>
      `).join('')}
    </div>
    ${figureList('figure-strip', [
    ['Total de cursistas', formatNumber(total)],
    ['Taxa de frequência', formatPercent(summary.percentualGeralFrequencia ?? 0)],
    ['Presenças', formatNumber(summary.presencas)],
    ['Faltas', formatNumber(summary.faltas)],
    ['Municípios', formatNumber(summary.totalMunicipios)],
    ['Turmas', formatNumber(summary.totalTurmas)],
    ['Educadores(as)', formatNumber(summary.totalEducadores)],
    ['Desistentes', formatNumber(summary.desistentes), `(${formatPercent(summary.percentualDesistentes ?? 0)})`]
  ])}
  `;
}

function joinClauses(clauses) {
  if (clauses.length < 2) return clauses.join('');
  return `${clauses.slice(0, -1).join(', ')} e ${clauses.at(-1)}`;
}

export function renderReportSummary(summary = {}) {
  const target = element('reportSummary');
  if (!target) return;

  const total = summary.totalCursistas ?? 0;
  if (!total) {
    target.innerHTML = '<p>Nenhum cursista corresponde aos filtros aplicados.</p>';
    return;
  }

  const clauses = [
    [summary.aptos, `já atingiu os ${MIN_VALID_PERIODS} períodos exigidos`, `já atingiram os ${MIN_VALID_PERIODS} períodos exigidos`],
    [summary.acompanhamento, 'está em acompanhamento', 'estão em acompanhamento'],
    [summary.naoAptos, 'não está apto', 'não estão aptos']
  ]
    .filter(([value]) => value > 0)
    .map(([value, singular, pluralForm]) => count(value, singular, pluralForm));

  target.innerHTML = `
    <p>O recorte reúne <strong>${count(total, 'cursista', 'cursistas')}</strong> em
    ${count(summary.totalTurmas, 'turma', 'turmas')}, com ${count(summary.totalEducadores, 'educador(a)', 'educadores(as)')}
    e <strong>${formatPercent(summary.percentualGeralFrequencia ?? 0)}</strong> de frequência${clauses.length ? `: ${joinClauses(clauses)}` : ''}.</p>
  `;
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

  summaryTarget.innerHTML = figureList('profile-figures', [
    ['Perfis vinculados', formatNumber(coverage.matched), `${formatPercent(coverage.percentMatched ?? 0)} da base de presenças`],
    ['Sem perfil vinculado', formatNumber(coverage.unmatchedAttendance), 'na base de presenças'],
    ['Registros complementares', formatNumber(coverage.totalProfiles), `${formatNumber(coverage.profileOnly)} sem vínculo no recorte`],
    ['Grupos protegidos', formatNumber(analytics.smallGroupsCollapsed), 'agrupados por privacidade']
  ]);
}
