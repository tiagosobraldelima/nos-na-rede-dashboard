import { element, escapeHtml, formatNumber, formatPercent } from './dom.js';

export function renderKpis(summary = {}) {
  const target = element('kpiGrid');
  if (!target) return;

  const sections = [
    {
      title: '',
      icon: '',
      cards: [
        ['Total de Cursistas', summary.totalCursistas, 'Participantes no recorte', 'fa-user-graduate', 'pink'],
        ['Total de Presenças', summary.presencas, '', 'fa-user-check', 'cyan'],
        ['Total de Faltas', summary.faltas, '', 'fa-user-xmark', 'red'],
        ['Taxa de frequência', formatPercent(summary.percentualGeralFrequencia), '', 'fa-percent', 'yellow']
      ]
    },
    {
      title: 'Situação para certificação',
      icon: 'fa-certificate',
      cards: [
        ['Aptos a certificar', summary.aptosCertificacao ?? summary.aptos, '0 a 3 faltas contabilizadas', 'fa-circle-check', 'green', 'success'],
        ['Não podem mais faltar', summary.naoPodemMaisFaltar ?? 0, 'Críticos: 2 ou 3 faltas contabilizadas', 'fa-triangle-exclamation', 'yellow', 'warning'],
        ['Sem possibilidade', summary.naoAptos, 'Já perderam o direito ao certificado', 'fa-ban', 'red', 'danger']
      ]
    },
    {
      title: 'Cobertura e status',
      icon: 'fa-chart-pie',
      cards: [
        ['Municípios', summary.totalMunicipios, 'Abrangência territorial', 'fa-map-location-dot', 'blue'],
        ['Turmas', summary.totalTurmas, 'Turmas ativas no recorte', 'fa-layer-group', 'cyan'],
        ['Educadores(as)', summary.totalEducadores, 'Educadores no recorte', 'fa-person-chalkboard', 'green'],
        ['Desistentes', summary.desistentes ?? 0, `${formatPercent(summary.percentualDesistentes ?? 0)} do total`, 'fa-user-slash', 'muted']
      ]
    }
  ];

  target.innerHTML = sections.map((section) => `
    ${section.title ? `<h2 class="kpi-section-title"><i class="fa-solid ${escapeHtml(section.icon)}"></i>${escapeHtml(section.title)}</h2>` : ''}
    <div class="kpi-section">
      ${section.cards.map(([label, value, helper, icon, color, tone]) => `
        <article class="kpi-card ${tone ? `kpi-card-${escapeHtml(tone)}` : ''}">
          <div>
            <strong>${typeof value === 'number' ? formatNumber(value) : escapeHtml(value)}</strong>
            <p>${escapeHtml(label)}</p>
            ${helper ? `<small>${escapeHtml(helper)}</small>` : ''}
          </div>
          <span class="kpi-icon ${escapeHtml(color)}"><i class="fa-solid ${escapeHtml(icon)}"></i></span>
        </article>
      `).join('')}
    </div>
  `).join('');
}

export function renderReportSummary(summary = {}) {
  const target = element('reportSummary');
  if (!target) return;

  const total = formatNumber(summary.totalCursistas);
  const turmas = formatNumber(summary.totalTurmas);
  const educadores = formatNumber(summary.totalEducadores);
  const frequencia = formatPercent(summary.percentualGeralFrequencia);
  const aptos = formatNumber(summary.aptos);
  const acompanhamento = formatNumber(summary.acompanhamento);
  const naoAptos = formatNumber(summary.naoAptos);
  const percentualAptos = formatPercent(summary.percentualAptos);
  const percentualNaoAptos = formatPercent(summary.percentualNaoAptos);

  target.innerHTML = `
    <article class="report-card">
      <span class="report-label">Recorte atual</span>
      <strong>${total} cursistas</strong>
      <p>${turmas} turmas acompanhadas por ${educadores} educador(es).</p>
    </article>
    <article class="report-card">
      <span class="report-label">Frequência geral</span>
      <strong>${frequencia}</strong>
      <p>Percentual calculado sobre os 10 períodos presenciais previstos por cursista.</p>
    </article>
    <article class="report-card">
      <span class="report-label">Certificação presencial</span>
      <strong>${aptos} aptos</strong>
      <p>${acompanhamento} em acompanhamento e ${naoAptos} não aptos (${percentualAptos} aptos; ${percentualNaoAptos} não aptos).</p>
    </article>
  `;
}

export function renderProfileAnalytics(profileAnalytics = {}, loadIssue = '') {
  const summaryTarget = element('profileSummary');
  const statusTarget = element('profileStatus');
  if (!summaryTarget) return;

  const coverage = profileAnalytics.coverage ?? {};
  const unavailable = loadIssue || profileAnalytics.available === false;

  if (statusTarget) {
    statusTarget.textContent = unavailable
      ? (loadIssue || 'Dados complementares indisponíveis no momento. A análise principal permanece ativa.')
      : `Proteção aplicada: grupos com menos de ${formatNumber(profileAnalytics.minGroupSize ?? 5)} cursistas foram agrupados.`;
    statusTarget.classList.remove('is-error');
    if (unavailable) statusTarget.classList.add('is-error');
  }

  const cards = [
    ['Perfis vinculados', coverage.matched ?? 0, `${formatPercent(coverage.percentMatched ?? 0)} da base de presenças`, 'fa-id-card-clip', 'cyan'],
    ['Sem perfil vinculado', coverage.unmatchedAttendance ?? 0, 'Na base de presenças', 'fa-link-slash', 'yellow'],
    ['Registros complementares', coverage.totalProfiles ?? 0, `${formatNumber(coverage.profileOnly ?? 0)} sem vínculo no recorte`, 'fa-table-list', 'blue'],
    ['Grupos protegidos', profileAnalytics.smallGroupsCollapsed ?? 0, 'Agrupados por privacidade', 'fa-shield-heart', 'pink']
  ];

  summaryTarget.innerHTML = cards.map(([label, value, helper, icon, color]) => `
    <article class="profile-card">
      <span class="profile-icon ${escapeHtml(color)}"><i class="fa-solid ${escapeHtml(icon)}"></i></span>
      <div>
        <strong>${formatNumber(value)}</strong>
        <p>${escapeHtml(label)}</p>
        <small>${escapeHtml(helper)}</small>
      </div>
    </article>
  `).join('');
}
