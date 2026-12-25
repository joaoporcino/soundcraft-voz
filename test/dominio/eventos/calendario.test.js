import test from 'node:test';
import assert from 'node:assert/strict';
import {
  exigirOcorrenciaRemovivel, instanteLocal, novaOcorrencia, ocorrenciaAlterada, ocorrenciasNoPeriodo,
} from '../../../src/dominio/eventos/ocorrencia.js';
import {
  encerrarEventoAtual, encerrarSessaoServico, expiracaoSelecao, iniciarSessaoServico, marcarPedido,
  resolverEventoAtual, selecionarEvento,
} from '../../../src/dominio/eventos/resolver-evento-atual.js';

const FUSO = 'America/Sao_Paulo';
const MINUTO = 60_000;
const HORA = 3_600_000;
const em = (local) => instanteLocal(local, FUSO);

const vazio = () => ({ ocorrencias: [], selecaoEvento: null, limiteHoras: 3 });
function marcar(dados, id, evento, inicio, fim, agora = em('2026-12-01T00:00')) {
  const ocorrencia = novaOcorrencia({ id, evento, inicio, fim },
    { ocorrencias: dados.ocorrencias, eventoExiste: true, agora, fuso: FUSO });
  return { ...dados, ocorrencias: [...dados.ocorrencias, ocorrencia] };
}
const culto = () => marcar(vazio(), 'domingo', 'culto', '2026-12-27T18:00', '2026-12-27T20:00');
const atual = (dados, agora, fuso = FUSO) => resolverEventoAtual(dados, agora, fuso);
const origem = (dados, local) => atual(dados, em(local)).origem;
const selecionar = (dados, evento, agora) => {
  const { estado, selecaoEvento } = selecionarEvento(dados, evento, agora, FUSO);
  return { estado, dados: { ...dados, selecaoEvento: estado === 'inalterado' ? dados.selecaoEvento : selecaoEvento } };
};
const encerrar = (dados, agora, pedido = {}) => {
  const r = encerrarEventoAtual(dados, pedido, agora, FUSO);
  return { ...r, dados: r.estado === 'inalterado' ? dados
    : { ...dados, ocorrencias: r.ocorrencias, selecaoEvento: null } };
};

test('CAL-02: período, data, horário, ID, evento e fim no passado são recusados', () => {
  const dados = culto();
  const criar = (extra, eventoExiste = true) => () => novaOcorrencia(
    { id: 'x', evento: 'culto', inicio: '2026-12-28T18:00', fim: '2026-12-28T20:00', ...extra },
    { ocorrencias: dados.ocorrencias, eventoExiste, agora: em('2026-12-26T12:00'), fuso: FUSO });
  assert.throws(criar({}, false), /evento_nao_encontrado/);
  assert.throws(criar({ id: 'domingo' }), /ocorrencia_ja_existe/);
  assert.throws(criar({ inicio: '2026-02-30T18:00' }), /data_invalida/);
  assert.throws(criar({ inicio: '2026-12-28 18:00' }), /data_invalida/);
  assert.throws(criar({ fim: '2026-12-28T24:00' }), /data_invalida/);
  assert.throws(criar({ fim: '2026-12-28T18:00' }), /periodo_invalido/);
  assert.throws(criar({ fim: '2026-12-28T17:00' }), /periodo_invalido/);
  assert.throws(criar({ inicio: '2026-12-20T18:00', fim: '2026-12-20T20:00' }), /ocorrencia_no_passado/);
  // Início passado com fim futuro vale na hora, e a vigência começa na gravação.
  const emCurso = criar({ inicio: '2026-12-26T11:00', fim: '2026-12-26T13:00' })();
  assert.equal(emCurso.vigenteDesde, new Date(em('2026-12-26T12:00')).toISOString());
  // 2018-11-04 à meia-noite não existiu em São Paulo (horário de verão).
  assert.throws(() => instanteLocal('2018-11-04T00:30', FUSO), /horario_inexistente/);
  assert.equal(new Date(instanteLocal('2018-02-17T23:30', FUSO)).toISOString(), '2018-02-18T01:30:00.000Z');
});

test('CAL-03: adjacentes são aceitas, sobrepostas recusadas e a encerrada por pedido libera o horário', () => {
  const dados = marcar(culto(), 'depois', 'ensaio', '2026-12-27T20:00', '2026-12-27T21:00');
  assert.throws(() => marcar(dados, 'x', 'culto', '2026-12-27T19:00', '2026-12-27T21:00'), /ocorrencia_sobreposta/);
  assert.throws(() => marcar(dados, 'x', 'ensaio', '2026-12-27T17:00', '2026-12-27T18:01'), /ocorrencia_sobreposta/);
  const { dados: depois } = encerrar(dados, em('2026-12-27T19:00'));
  marcar(depois, 'x', 'ensaio', '2026-12-27T19:00', '2026-12-27T20:00', em('2026-12-27T19:00'));
});

test('CAL-04: padrão antes do início, ocorrência no início e padrão no fim, na meia-noite e em outro fuso', () => {
  const dados = culto();
  assert.equal(origem(dados, '2026-12-27T17:59'), 'padrao');
  assert.equal(origem(dados, '2026-12-27T18:00'), 'ocorrencia');
  assert.equal(origem(dados, '2026-12-27T19:59'), 'ocorrencia');
  assert.equal(origem(dados, '2026-12-27T20:00'), 'padrao');
  const vigilia = marcar(vazio(), 'v', 'vigilia', '2026-12-31T23:00', '2027-01-01T01:00');
  for (const fuso of ['Asia/Tokyo', 'America/Sao_Paulo']) {
    const inicio = instanteLocal('2026-12-31T23:00', fuso);
    assert.equal(atual(vigilia, inicio - MINUTO, fuso).origem, 'padrao');
    assert.equal(atual(vigilia, inicio, fuso).evento, 'vigilia');
    assert.equal(atual(vigilia, inicio + 2 * HORA - MINUTO, fuso).origem, 'ocorrencia');
    assert.equal(atual(vigilia, inicio + 2 * HORA, fuso).origem, 'padrao');
  }
});

test('CAL-07: encerrar leva ao padrão a partir de ocorrência e de manual, e a ocorrência não volta', () => {
  const marcada = encerrar(culto(), em('2026-12-27T19:30'));
  assert.deepEqual([marcada.estado, marcada.anterior], ['evento_encerrado', { evento: 'culto', origem: 'ocorrencia' }]);
  assert.equal(origem(marcada.dados, '2026-12-27T19:31'), 'padrao');
  const { dados } = selecionar(vazio(), 'ensaio', em('2026-12-22T10:00'));
  assert.throws(() => encerrar(dados, em('2026-12-22T10:01'), { evento: 'culto' }), /evento_divergente/);
  const manual = encerrar(dados, em('2026-12-22T10:01'), { evento: 'ensaio' });
  assert.equal(origem(manual.dados, '2026-12-22T10:02'), 'padrao');
  assert.equal(encerrar(manual.dados, em('2026-12-22T10:02'), { evento: 'ensaio' }).estado, 'inalterado');
});

test('CAL-08: a seleção vence no limite, o pedido aceito a renova e o atrasado não a revive', () => {
  const inicio = em('2026-12-22T10:00');
  let { dados } = selecionar(vazio(), 'ensaio', inicio);
  assert.equal(atual(dados, inicio + 3 * HORA - 1).origem, 'manual');
  assert.equal(atual(dados, inicio + 3 * HORA).descarte, 'vencida');
  assert.equal(marcarPedido(dados, inicio + 3 * HORA, FUSO), null);
  const renovada = marcarPedido(dados, inicio + 2 * HORA, FUSO);
  assert.equal(renovada.selecionadoEm, dados.selecaoEvento.selecionadoEm);
  dados = { ...dados, selecaoEvento: renovada };
  assert.equal(atual(dados, inicio + 5 * HORA - 1).origem, 'manual');
  assert.equal(expiracaoSelecao(dados, FUSO), new Date(inicio + 5 * HORA).toISOString());
  assert.equal(atual({ ...dados, limiteHoras: 1 }, inicio + 3 * HORA).origem, 'padrao');
});

test('CAL-10 e PU-41: a ocorrência que começa assume a seleção manual, que não volta', () => {
  const { dados } = selecionar(culto(), 'ensaio', em('2026-12-27T17:00'));
  const r = atual(dados, em('2026-12-27T18:00'));
  assert.deepEqual([r.origem, r.evento, r.descarte], ['ocorrencia', 'culto', 'substituida']);
  assert.equal(origem(dados, '2026-12-27T20:00'), 'padrao');
  const mesmo = selecionar(culto(), 'culto', em('2026-12-27T17:00')).dados;
  assert.equal(origem(mesmo, '2026-12-27T18:00'), 'ocorrencia');
});

test('PU-45: a seleção durante a ocorrência troca o evento e acaba no fim dela ou ao encerrar', () => {
  const base = marcar(culto(), 'noite', 'vigilia', '2026-12-27T20:00', '2026-12-27T22:00');
  const proprio = selecionar(base, 'culto', em('2026-12-27T18:30'));
  assert.deepEqual([proprio.estado, proprio.dados.selecaoEvento], ['inalterado', null]);

  const troca = selecionar(base, 'ensaio', em('2026-12-27T19:00'));
  assert.equal(troca.estado, 'evento_selecionado');
  const r = atual(troca.dados, em('2026-12-27T19:59'));
  assert.deepEqual([r.origem, r.evento], ['manual', 'ensaio']);
  // O fim da ocorrência vence a seleção antes do limite e dá lugar à próxima.
  assert.equal(expiracaoSelecao(troca.dados, FUSO), new Date(em('2026-12-27T20:00')).toISOString());
  const proxima = atual(troca.dados, em('2026-12-27T20:00'));
  assert.deepEqual([proxima.origem, proxima.evento], ['ocorrencia', 'vigilia']);
  const sozinha = selecionar(culto(), 'ensaio', em('2026-12-27T19:00')).dados;
  assert.equal(origem(sozinha, '2026-12-27T20:00'), 'padrao');
  assert.equal(atual(sozinha, em('2026-12-27T20:00')).descarte, 'fim_da_ocorrencia');

  const encerrada = encerrar(troca.dados, em('2026-12-27T19:10'));
  assert.equal(encerrada.anterior.origem, 'manual');
  assert.equal(origem(encerrada.dados, '2026-12-27T19:11'), 'padrao');

  const volta = selecionar(troca.dados, 'culto', em('2026-12-27T19:15'));
  assert.equal(volta.estado, 'evento_selecionado');
  assert.equal(origem(volta.dados, '2026-12-27T19:16'), 'ocorrencia');
});

test('CAL-09, regra de domínio: o serviço descarta a seleção ao encerrar ou após queda, não a anterior', () => {
  const selecaoEvento = { evento: 'ensaio' };
  const primeira = iniciarSessaoServico({ selecaoEvento, sessaoServico: null }, 0);
  assert.equal(primeira.selecaoEvento, selecaoEvento);
  assert.equal(iniciarSessaoServico({ selecaoEvento, sessaoServico: primeira.sessaoServico }, 1).selecaoEvento, null);
  assert.deepEqual(encerrarSessaoServico(primeira, true), { selecaoEvento: null, sessaoServico: null });
  assert.deepEqual(encerrarSessaoServico(primeira, false), { selecaoEvento, sessaoServico: null });
});

test('alterar, remover e listar respeitam a situação e a revisão', () => {
  const dados = culto();
  const contexto = (local) => ({ ocorrencias: dados.ocorrencias, agora: em(local), fuso: FUSO, eventoExiste: true });
  const alterar = (pedido, local) => () => ocorrenciaAlterada({ id: 'domingo', revisao: 1, ...pedido }, contexto(local));
  assert.throws(alterar({ id: 'x', fim: '2026-12-27T21:00' }, '2026-12-27T19:00'), /ocorrencia_nao_encontrada/);
  assert.throws(alterar({ revisao: 2, fim: '2026-12-27T21:00' }, '2026-12-27T19:00'), /conflito_revisao/);
  assert.throws(alterar({}, '2026-12-27T19:00'), /dados_invalidos/);
  assert.throws(alterar({ inicio: '2026-12-27T17:00' }, '2026-12-27T19:00'), /ocorrencia_em_andamento/);
  assert.throws(alterar({ fim: '2026-12-27T19:00' }, '2026-12-27T19:00'), /ocorrencia_no_passado/);
  assert.throws(alterar({ fim: '2026-12-27T21:00' }, '2026-12-27T20:00'), /ocorrencia_encerrada/);
  assert.equal(alterar({ fim: '2026-12-27T20:00' }, '2026-12-27T19:00')(), dados.ocorrencias[0]);
  const estendida = alterar({ fim: '2026-12-27T21:00' }, '2026-12-27T19:00')();
  assert.deepEqual([estendida.revisao, estendida.vigenteDesde], [2, dados.ocorrencias[0].vigenteDesde]);
  assert.throws(() => exigirOcorrenciaRemovivel({ id: 'domingo', revisao: 1 }, contexto('2026-12-27T19:00')),
    /ocorrencia_em_andamento/);
  exigirOcorrenciaRemovivel({ id: 'domingo', revisao: 1 }, contexto('2026-12-28T19:00'));

  const listar = (filtro) => ocorrenciasNoPeriodo(filtro, contexto('2026-12-27T19:00'));
  assert.deepEqual(listar({ de: '2026-12-27', ate: '2026-12-27' }).map((o) => [o.id, o.situacao]),
    [['domingo', 'em_andamento']]);
  assert.deepEqual(listar({ de: '2026-12-28', ate: '2026-12-28' }), []);
  assert.throws(() => listar({ de: '2026-12-28', ate: '2026-12-27' }), /periodo_invalido/);
  assert.throws(() => listar({ de: '27/12/2026', ate: '2026-12-27' }), /data_invalida/);
});
