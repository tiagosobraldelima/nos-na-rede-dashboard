export const SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQoGnE2RG9yDysuCwJubfxoJcbbdC8yfeguHrKOXwxyiIGAKxy71hvp8Uow4-3gucHLQlBOqp24NdaU/pub?gid=1700106572&single=true&output=csv';
export const COMPLEMENTARY_PROFILE_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vR1Zb8Ljbb9fB7BFQpC85FOPQ0QtJARSNt2y8hpbTlV4yrKJFmbuNEBVeThbS-JMSCkTIID2Qe6Kc6J/pub?gid=973871607&single=true&output=csv';

export const TOTAL_ENCOUNTERS = 5;
export const PERIODS_PER_ENCOUNTER = 2;
export const TOTAL_PERIODS = TOTAL_ENCOUNTERS * PERIODS_PER_ENCOUNTER;
export const MIN_VALID_PERIODS = 7;
export const PROFILE_PRIVACY_MIN_GROUP = 5;
export const REFRESH_INTERVAL_MS = 60_000;

export const CERTIFICATION_STATUS = {
  apto: 'Apto pelo critério de frequência',
  acompanhamento: 'Em acompanhamento',
  naoApto: 'Não apto pelo critério de frequência'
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
