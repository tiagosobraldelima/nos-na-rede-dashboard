// Planilha pública reduzida: só as colunas usadas pelo painel, sem CPF, e-mail ou telefone.
export const SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRMq562YxfihMGBIc_OtnDpO5Bz-AsA9WD2WTnxCoHV8-UpNC5JbfMfMkDWqNoaznRjhMIXe4gV8JSA/pub?gid=0&single=true&output=csv';
export const COMPLEMENTARY_PROFILE_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRMq562YxfihMGBIc_OtnDpO5Bz-AsA9WD2WTnxCoHV8-UpNC5JbfMfMkDWqNoaznRjhMIXe4gV8JSA/pub?gid=1001&single=true&output=csv';

export const TOTAL_ENCOUNTERS = 5;
export const PERIODS_PER_ENCOUNTER = 2;
export const TOTAL_PERIODS = TOTAL_ENCOUNTERS * PERIODS_PER_ENCOUNTER;
export const MIN_VALID_PERIODS = 7;
export const PROFILE_PRIVACY_MIN_GROUP = 5;
export const REFRESH_INTERVAL_MS = 60_000;

export const CERTIFICATION_STATUS = {
  apto: 'Apto',
  acompanhamento: 'Em acompanhamento',
  naoApto: 'Não apto'
};

export const PERIOD_STATUS = {
  presente: 'PRESENTE',
  ausente: 'AUSENTE',
  dispensado: 'DISPENSADO',
  atestado: 'ATESTADO MÉDICO',
  semRegistro: 'SEM REGISTRO'
};

// Paleta do site oficial (brasilia.fiocruz.br/nosnarede). Espelha css/base.css.
// green/yellow/red indicam situação e sempre aparecem com rótulo.
export const COLORS = {
  ink: '#1a1a1a',
  muted: '#666666',
  blue: '#00a3d3',
  blueStrong: '#00627d',
  pink: '#eb5d98',
  yellow: '#ffcf00',
  orange: '#ff6b35',
  red: '#e53935',
  green: '#43a047',
  footer: '#585858',
  card: '#ffffff',
  line: '#d9dbe1'
};
