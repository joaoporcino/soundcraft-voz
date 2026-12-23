import test from 'node:test';
import assert from 'node:assert/strict';
import { exigirNomeEventoUnico, normalizarNomeEvento, validarNomeEvento } from '../../../src/dominio/eventos/nome-evento.js';

test('o nome do evento é obrigatório, limitado e preservado como informado', () => {
  assert.equal(validarNomeEvento('Cantata de Natal'), 'Cantata de Natal');
  assert.equal(validarNomeEvento('a'.repeat(80)).length, 80);
  for (const invalido of [undefined, null, 7, '', '   ', ' Culto', 'Culto ', 'a'.repeat(81), 'Cul\nto']) {
    assert.throws(() => validarNomeEvento(invalido), { message: 'nome_invalido' }, JSON.stringify(invalido));
  }
});

test('a unicidade do nome ignora acentos, caixa e espaços repetidos', () => {
  assert.equal(normalizarNomeEvento('Celebração  de Páscoa'), 'celebracao de pascoa');
  const outros = [{ id: 'antigo' }, { id: 'pascoa', nome: 'Celebração de Páscoa' }];
  assert.throws(() => exigirNomeEventoUnico('CELEBRACAO DE  PASCOA', outros), { message: 'nome_duplicado' });
  assert.equal(exigirNomeEventoUnico('Celebração de Natal', outros), 'Celebração de Natal');
});
