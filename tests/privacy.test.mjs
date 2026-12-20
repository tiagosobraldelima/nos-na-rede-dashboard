import test from 'node:test';
import assert from 'node:assert/strict';
import { applyFilters, buildAttendanceModel } from '../src/attendanceModel.js';

test('a busca não localiza cursista pelo CPF', () => {
  const model = buildAttendanceModel([
    { nome: 'ANA', cpf: '12345678901', n_inscricao: '555', turma: 'A', n_encontro: '1º', turno_1: 'PRESENTE', turno_2: 'PRESENTE' }
  ]);
  assert.equal(applyFilters(model, { busca: '12345678901' }).students.length, 0);
  assert.equal(applyFilters(model, { busca: '555' }).students.length, 1);
  assert.equal(applyFilters(model, { busca: 'ana' }).students.length, 1);
});
