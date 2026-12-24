import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { consultarEventoAtual } from '../../src/aplicacao/casos-de-uso/eventos/consultar-evento-atual.js';
import { criarComposicaoOperacoesMesa } from '../../src/aplicacao/operacoes/acesso-operacoes-mesa.js';
import { criarOperacoesComuns } from '../../src/composicao/terminal.js';
import { TERMINAL } from '../fixtures/terminal.js';
import { semearPerfisIniciais } from '../../src/aplicacao/operacoes/perfis-iniciais.js';
import { instanteLocal } from '../../src/dominio/eventos/ocorrencia.js';
import { criarFachadaOperacoes } from '../../src/interfaces/dispatch-operacoes.js';
import { abrirBancoJsonTeste, criarBancoJsonTeste } from '../fixtures/banco-local-json.js';

const FUSO = 'America/Sao_Paulo';

function preparar(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-calendario-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const arquivo = path.join(dir, 'banco.json');
  let agora;
  const ir = (local) => { agora = instanteLocal(local, FUSO); };
  ir('2026-12-26T10:00');
  const relogio = { agora: () => agora, fuso: () => FUSO };
  const banco = criarBancoJsonTeste(arquivo, { relogio });
  banco.pessoas.cadastrarPessoa({ id: 'ana', nome: 'Ana' });
  banco.eventos.criarEvento({ id: 'culto', nome: 'Culto' });
  banco.eventos.criarEvento({ id: 'ensaio', nome: 'Ensaio' });
  return {
    arquivo, banco, ir, reabrir: () => abrirBancoJsonTeste(arquivo, { relogio }),
    documento: () => JSON.parse(readFileSync(arquivo, 'utf8')), texto: () => readFileSync(arquivo, 'utf8'),
  };
}

const marcar = (banco) => banco.calendario.criarOcorrencia(
  { id: 'domingo', evento: 'culto', inicio: '2026-12-27T18:00', fim: '2026-12-27T20:00' });

test('CAL-05 e CAL-06: criar evento não o torna atual e a ocorrência sobrevive à reabertura', (t) => {
  const c = preparar(t);
  assert.deepEqual(consultarEventoAtual(c.banco), { estado: 'recuperado', origem: 'padrao' });
  marcar(c.banco);
  c.ir('2026-12-27T19:00');
  const r = consultarEventoAtual(c.reabrir());
  assert.deepEqual([r.origem, r.evento.id, r.ocorrencia],
    ['ocorrencia', 'culto', { id: 'domingo', inicio: '2026-12-27T18:00', fim: '2026-12-27T20:00' }]);
  assert.equal(c.banco.calendario.encerrar({}).estado, 'evento_encerrado');
  assert.equal(consultarEventoAtual(c.reabrir()).origem, 'padrao');
});

test('CAL-02: recusas não alteram o arquivo', (t) => {
  const c = preparar(t);
  marcar(c.banco);
  const antes = c.texto();
  const { calendario } = c.banco;
  const base = { id: 'x', evento: 'culto', inicio: '2026-12-28T18:00', fim: '2026-12-28T20:00' };
  for (const [recusa, motivo] of [
    [() => calendario.criarOcorrencia({ ...base, evento: 'nenhum' }), /evento_nao_encontrado/],
    [() => calendario.criarOcorrencia({ ...base, inicio: '2026-12-27T19:00' }), /ocorrencia_sobreposta/],
    [() => calendario.alterarOcorrencia({ id: 'domingo', revisao: 9, fim: '2026-12-27T21:00' }), /conflito_revisao/],
    [() => calendario.removerOcorrencia({ id: 'domingo', revisao: 9 }), /conflito_revisao/],
    [() => calendario.selecionar('nenhum'), /evento_nao_encontrado/],
    [() => calendario.definirLimite({ horas: 0, revisao: 0 }), /horas_invalidas/],
    [() => calendario.definirLimite({ horas: 5, revisao: 1 }), /conflito_revisao/],
  ]) assert.throws(recusa, motivo);
  assert.equal(c.texto(), antes);
});

test('PU-40: limite padrão de 3 h, configurável, e a escrita não revive a seleção vencida', (t) => {
  const c = preparar(t);
  const { calendario } = c.banco;
  assert.deepEqual(calendario.consultarLimite(), { horas: 3, revisao: 0, origem: 'padrao' });
  calendario.selecionar('ensaio');
  c.ir('2026-12-26T14:00');
  assert.equal(consultarEventoAtual(c.banco).origem, 'padrao');
  assert.equal(calendario.definirLimite({ horas: 8, revisao: 0 }).estado, 'limite_salvo');
  assert.equal(c.documento().cadastros.selecaoEvento, null);
  assert.equal(consultarEventoAtual(c.reabrir()).origem, 'padrao');
  assert.equal(calendario.definirLimite({ horas: 8, revisao: 1 }).estado, 'inalterado');
  calendario.selecionar('ensaio');
  c.ir('2026-12-26T21:59');
  assert.equal(consultarEventoAtual(c.banco).origem, 'manual');
});

test('CAL-08: o despacho renova no pedido aceito, não na recusa', async (t) => {
  const c = preparar(t);
  c.banco.calendario.selecionar('ensaio');
  const fachada = criarFachadaOperacoes(criarOperacoesComuns());
  const ultimo = () => c.documento().cadastros.selecaoEvento.ultimoPedidoEm;
  const respostas = [];
  const pedir = (operacao, parametros = {}, terminal = TERMINAL) => fachada.despachar('cli', { operacao, parametros, ator: {} },
    { cadastros: c.banco, terminal, publicar: (r) => respostas.push(r) });
  const inicial = ultimo();

  c.ir('2026-12-26T11:00');
  await pedir('evento_consultar', { id: 'nenhum' });
  await pedir('evento_listar', {}, null);
  await pedir('acl_consultar', { papel: 'x' });
  assert.equal(ultimo(), inicial);

  await pedir('evento_atual');
  assert.equal(ultimo(), new Date(instanteLocal('2026-12-26T11:00', FUSO)).toISOString());
  assert.equal(respostas.at(-1).expiraEm, new Date(instanteLocal('2026-12-26T14:00', FUSO)).toISOString());

  c.ir('2026-12-26T14:00');
  const antes = c.texto();
  await pedir('evento_atual');
  assert.equal(respostas.at(-1).origem, 'padrao');
  assert.equal(c.texto(), antes);
});

test('CAL-11 e CAL-15: a troca de origem troca o contexto da ACL e o pedido pendente passa a ser negado', async (t) => {
  const c = preparar(t);
  const mesa = 'mesa-topologia';
  c.banco.eventos.adicionarParticipante('culto', { id: 'culto-ana', pessoa: 'ana', papeis: [] });
  c.banco.pessoas.cadastrarPapel({ id: 'dirigente', codigo: 'dirigente', nome: 'Dirigente' });
  c.banco.eventos.adicionarUsoEquipamento('culto', { id: 'culto-mesa', equipamento: mesa });
  c.banco.eventos.restaurarPapelOperador('culto', 'ana', 'dirigente');
  const alvo = { mesa, canal: 'ch.0', saida: 'aux.0' };
  semearPerfisIniciais({ banco: c.banco, contexto: 'culto', envios: [alvo], canais: [] });
  marcar(c.banco);
  c.ir('2026-12-27T19:59');
  const acesso = criarComposicaoOperacoesMesa({ banco: c.banco, operador: 'ana' }).fabricaAcesso();
  const permite = () => acesso.permite({ operacao: 'mute_envio_mesa', alvo });
  assert.equal(await permite(), true);
  c.ir('2026-12-27T20:00');
  assert.equal(await permite(), false);
});

test('CAL-12 e CAL-14: documento anterior resolve como padrão sem escrita e referência inválida falha', (t) => {
  const c = preparar(t);
  const documento = c.documento();
  documento.cadastros.ultimoEvento = 'culto';
  writeFileSync(c.arquivo, JSON.stringify(documento));
  const antes = c.texto();
  assert.deepEqual(consultarEventoAtual(c.reabrir()), { estado: 'recuperado', origem: 'padrao' });
  assert.equal(c.texto(), antes);
  marcar(c.reabrir());
  assert.equal(c.documento().cadastros.ultimoEvento, null);

  for (const extra of [{ selecaoEvento: { evento: 'removido', selecionadoEm: '2026-12-26T10:00:00Z', ultimoPedidoEm: '2026-12-26T10:00:00Z' } },
    { ocorrencias: [{ id: 'o', evento: 'removido' }] }]) {
    writeFileSync(c.arquivo, JSON.stringify({ ...documento, cadastros: { ...documento.cadastros, ...extra } }));
    assert.deepEqual(consultarEventoAtual(c.reabrir()), { estado: 'falha_leitura' });
  }
});

test('excluir o evento remove as ocorrências e a seleção na mesma escrita', (t) => {
  const c = preparar(t);
  marcar(c.banco);
  c.banco.calendario.selecionar('culto');
  c.banco.eventos.excluirEvento('culto');
  const { ocorrencias, selecaoEvento } = c.documento().cadastros;
  assert.deepEqual([ocorrencias, selecaoEvento], [[], null]);
});

test('evento com etapa trocada e seleção vencida ainda pode ser excluído', (t) => {
  const c = preparar(t);
  const { etapas, eventos, calendario } = c.banco;
  const executar = (acao, dados) => {
    const { encarnacao, contador: revisao } = etapas.executar('listar', { evento: 'ensaio' }, () => true).revisao;
    return etapas.executar(acao, { evento: 'ensaio', id: 'coral', encarnacao, revisao, ...dados }, () => true).estado;
  };
  calendario.selecionar('ensaio');
  assert.equal(executar('criar', { nome: 'Coral', acesso: 'restrito' }), 'alterada');
  assert.equal(etapas.executar('trocar', { id: 'coral' }, () => true).estado, 'etapa_trocada');
  c.ir('2026-12-26T14:00');
  assert.equal(executar('excluir'), 'alterada');
  assert.equal(eventos.excluirEvento('ensaio'), true);
  const { etapaAtual, eventos: restantes } = c.documento().cadastros;
  assert.deepEqual([etapaAtual, restantes.map(({ id }) => id)], [undefined, ['culto']]);
});
