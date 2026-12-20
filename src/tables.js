import { CERTIFICATION_STATUS } from './config.js';
import { element, escapeHtml, formatNumber, formatPercent } from './dom.js';

const TABLE_PAGE_SIZE_ID = 'tablePageSize';

const RISK_PAGE_SIZE_ID = 'riskPageSize';

function readPageSize(id) {
  const value = element(id)?.value ?? '10';
  if (value === 'all') return 'all';
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 10;
}

export function readRiskPageSize() {
  return readPageSize(RISK_PAGE_SIZE_ID);
}

export function renderRiskList(students = [], pageSize = readRiskPageSize()) {
  const target = element('riskList');
  if (!target) return;

  const riskStudents = students
    .filter((student) => (
      student.situacao === CERTIFICATION_STATUS.naoApto
      || String(student.observacao ?? '').startsWith('Risco alto')
    ))
    .sort((a, b) => (
      (a.periodosValidos - b.periodosValidos)
      || (b.faltas - a.faltas)
      || String(a.nome).localeCompare(String(b.nome))
    ));

  if (riskStudents.length === 0) {
    target.innerHTML = '<tr><td colspan="7">Nenhum participante em risco nos filtros atuais.</td></tr>';
    const riskStatus = element('riskDisplayStatus');
    if (riskStatus) {
      riskStatus.textContent = 'Exibindo 0 de 0 participantes em atenção prioritária no recorte atual.';
    }
    return;
  }

  const visibleRiskStudents = pageSize === 'all'
    ? riskStudents
    : riskStudents.slice(0, pageSize);

  target.innerHTML = visibleRiskStudents.map((student) => `
    <tr>
      <td data-label="Nome"><strong>${escapeHtml(student.nome)}</strong></td>
      <td data-label="Turma">${escapeHtml(student.turma)}</td>
      <td data-label="Município">${escapeHtml(student.municipio)}</td>
      <td data-label="Educador(a)">${escapeHtml(student.educador)}</td>
      <td data-label="Válidos" class="numeric-cell">${formatNumber(student.periodosValidos)}</td>
      <td data-label="Faltas" class="numeric-cell"><span class="count-pill count-pill-red">${formatNumber(student.faltas)}</span></td>
      <td data-label="Observação"><span class="observation-alert"><i class="fa-solid fa-triangle-exclamation"></i> ${escapeHtml(student.observacao)}</span></td>
    </tr>
  `).join('');

  const riskStatus = element('riskDisplayStatus');
  if (riskStatus) {
    riskStatus.textContent = `Exibindo ${formatNumber(visibleRiskStudents.length)} de ${formatNumber(riskStudents.length)} participantes em atenção prioritária no recorte atual.`;
  }
}

export function readTablePageSize() {
  return readPageSize(TABLE_PAGE_SIZE_ID);
}

export function renderStudentTable(students = [], pageSize = readTablePageSize()) {
  const target = element('studentTable');
  if (!target) return;

  if (students.length === 0) {
    target.innerHTML = '<tr><td colspan="10">Nenhum participante encontrado para os filtros atuais.</td></tr>';
    const tableStatus = element('tableDisplayStatus');
    if (tableStatus) {
      tableStatus.textContent = 'Exibindo 0 de 0 participantes do recorte atual.';
    }
    return;
  }

  const statusPriority = {
    [CERTIFICATION_STATUS.naoApto]: 0,
    [CERTIFICATION_STATUS.acompanhamento]: 1,
    [CERTIFICATION_STATUS.apto]: 2
  };
  const sortedStudents = [...students].sort((a, b) => (
    (statusPriority[a.situacao] ?? 9) - (statusPriority[b.situacao] ?? 9)
    || a.periodosValidos - b.periodosValidos
    || b.faltas - a.faltas
    || String(a.nome).localeCompare(String(b.nome))
  ));

  const visibleStudents = pageSize === 'all'
    ? sortedStudents
    : sortedStudents.slice(0, pageSize);

  target.innerHTML = visibleStudents.map((student) => `
    <tr>
      <td data-label="Nome">${escapeHtml(student.nome)}</td>
      <td data-label="Turma">${escapeHtml(student.turma)}</td>
      <td data-label="Município">${escapeHtml(student.municipio)}</td>
      <td data-label="Educador(a)">${escapeHtml(student.educador)}</td>
      <td data-label="Presenças">${formatNumber(student.presencas)}</td>
      <td data-label="Faltas"><span class="count-pill count-pill-red">${formatNumber(student.faltas)}</span></td>
      <td data-label="Dispensas">${formatNumber(student.dispensas)}</td>
      <td data-label="Válidos">${formatNumber(student.periodosValidos)}</td>
      <td data-label="% frequência">${formatPercent(student.percentualFrequencia)}</td>
      <td data-label="Situação"><span class="status-badge participant-status-badge ${statusClass(student.situacao)}"><i class="fa-solid ${statusIcon(student.situacao)}"></i>${escapeHtml(statusText(student))}</span></td>
    </tr>
  `).join('');

  const tableStatus = element('tableDisplayStatus');
  if (tableStatus) {
    tableStatus.textContent = `Exibindo ${formatNumber(visibleStudents.length)} de ${formatNumber(sortedStudents.length)} participantes do recorte atual.`;
  }
}

function statusClass(situacao) {
  if (situacao === CERTIFICATION_STATUS.apto) return 'status-ok';
  if (situacao === CERTIFICATION_STATUS.naoApto) return 'status-danger';
  return 'status-watch';
}

function statusIcon(situacao) {
  if (situacao === CERTIFICATION_STATUS.apto) return 'fa-circle-check';
  if (situacao === CERTIFICATION_STATUS.naoApto) return 'fa-triangle-exclamation';
  return 'fa-clock';
}

function statusText(student) {
  if (student.situacao === CERTIFICATION_STATUS.naoApto && student.observacao) {
    return student.observacao;
  }
  return student.situacao;
}

export function bindTableEvents(callback) {
  const tablePageSize = element(TABLE_PAGE_SIZE_ID);
  if (tablePageSize) {
    tablePageSize.addEventListener('change', callback);
  }

  const riskPageSize = element(RISK_PAGE_SIZE_ID);
  if (riskPageSize) {
    riskPageSize.addEventListener('change', callback);
  }
}
