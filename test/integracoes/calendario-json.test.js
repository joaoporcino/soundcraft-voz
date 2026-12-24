import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { papeisDaPessoa } from '../../src/aplicacao/operacoes/acesso-local-persistido.js';
import { consultarEventoAtual, eventoEmUso, idEventoAtual } from '../../src/aplicacao/casos-de-uso/eventos/consultar-evento-atual.js';
import { criarComposicaoOperacoesMesa } from '../../src/aplicacao/operacoes/acesso-operacoes-mesa.js';
import { criarOperacoesComuns } from '../../src/composicao/terminal.js';
import { TERMINAL } from '../fixtures/terminal.js';
import { semearPerfisIniciais } from '../../src/aplicacao/operacoes/perfis-iniciais.js';
import { instanteLocal } from '../../src/dominio/eventos/ocorrencia.js';
import { criarFachadaOperacoes } from '../../src/interfaces/dispatch-operacoes.js';
import { abrirBancoJsonTeste, criarBancoJsonTeste } from '../fixtures/banco-local-json.js';

const PADRAO = { estado: 'recuperado', origem: 'padrao', evento: {
  id: 'evento-padrao', nome: 'Evento sem nome', participantes: [], usosEquipamento: [],
} };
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
  assert.deepEqual(consultarEventoAtual(c.banco), PADRAO);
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
  assert.deepEqual(consultarEventoAtual(c.reabrir()), PADRAO);
  assert.equal(c.texto(), antes);
  marcar(c.reabrir());
  assert.equal(c.documento().cadastros.ultimoEvento, null);

  for (const extra of [{ selecaoEvento: { evento: 'removido', selecionadoEm: '2026-12-26T10:00:00Z', ultimoPedidoEm: '2026-12-26T10:00:00Z' } },
    { ocorrencias: [{ id: 'o', evento: 'removido' }] }]) {
    writeFileSync(c.arquivo, JSON.stringify({ ...documento, cadastros: { ...documento.cadastros, ...extra } }));
    assert.deepEqual(consultarEventoAtual(c.reabrir()), { estado: 'falha_leitura' });
    assert.throws(() => eventoEmUso(c.reabrir()), /falha_leitura/);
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

test('evento padrão conserva a revisão ao esvaziar e ao reabrir, inclusive na sessão do serviço', (t) => {
  const c = preparar(t);
  const evento = 'evento-padrao';
  const ler = () => c.reabrir().eventos.consultarEventoComRevisao(evento);
  const antes = c.texto();
  const { revisao } = ler();
  assert.deepEqual(ler().evento, PADRAO.evento);
  assert.equal(eventoEmUso(c.banco), evento);
  assert.equal(idEventoAtual(c.banco), undefined);
  assert.equal(c.texto(), antes);
  const etapas = (acao, dados) => c.banco.etapas.executar(acao, { evento, id: 'coral', ...dados }, () => true);
  const criar = ({ encarnacao, contador }) => etapas('criar', { nome: 'Coral', acesso: 'liberado',
    encarnacao, revisao: contador });
  assert.deepEqual(criar(revisao).revisao, { ...revisao, contador: revisao.contador + 1 });
  const { eventos, calendario } = c.banco;
  eventos.adicionarParticipante(evento, { id: 'p', pessoa: 'ana' });
  eventos.adicionarUsoEquipamento(evento, { id: 'u', equipamento: 'mesa-topologia', participante: 'p' });
  assert.equal(etapas('trocar', {}).estado, 'etapa_trocada');
  const gravado = c.reabrir();
  assert.equal(gravado.etapas.atual(evento).id, 'coral');
  assert.deepEqual(gravado.eventos.listarEventos().map(({ id }) => id), ['culto', 'ensaio']);
  const conteudo = ler();
  assert.equal(conteudo.evento.participantes[0].pessoa, 'ana');
  assert.equal(conteudo.evento.usosEquipamento[0].participante, 'p');
  assert.equal(c.documento().cadastros.eventos.find(({ id }) => id === evento).etapas[0].id, 'coral');
  calendario.selecionar('culto');
  assert.equal(eventoEmUso(c.banco), 'culto');
  calendario.encerrar({ evento: 'culto' });
  assert.deepEqual(ler(), conteudo);
  assert.equal(c.reabrir().etapas.atual(evento).id, 'passagem-de-som');
  etapas('trocar', {});
  calendario.iniciarSessaoServico();
  const vazio = ler();
  assert.deepEqual(vazio, { evento: PADRAO.evento, revisao: { ...revisao, contador: conteudo.revisao.contador + 1 } });
  const { cadastros } = c.documento();
  assert.equal(cadastros.eventos.some(({ id }) => id === evento), false);
  assert.equal(cadastros.etapaAtual, undefined);
  assert.ok(cadastros.sessaoServico);
  assert.deepEqual(c.reabrir().etapas.listar(evento).map(({ id }) => id), ['passagem-de-som']);
  const depois = c.texto();
  assert.equal(criar(conteudo.revisao).motivo, 'conflito_revisao');
  assert.equal(calendario.encerrar({ evento }).estado, 'inalterado');
  assert.equal(c.texto(), depois);
  assert.equal(criar(vazio.revisao).estado, 'alterada');
  assert.equal(calendario.encerrar({ evento }).estado, 'evento_encerrado');
  assert.deepEqual(ler(), { evento: PADRAO.evento, revisao: { ...revisao, contador: vazio.revisao.contador + 2 } });
});

test('papéis habituais somam aos da escala só no padrão e a última proteção vale nos eventos definidos', (t) => {
  const c = preparar(t);
  const { eventos, pessoas } = c.banco;
  const padrao = 'evento-padrao';
  const papeis = (evento, pessoa = 'ana') => papeisDaPessoa(c.reabrir(), { evento, pessoa });
  for (const id of ['cantor', 'dirigente', 'administrador']) pessoas.cadastrarPapel({ id, codigo: id, nome: id });
  pessoas.associarOpcaoPapel('ana', 'dirigente');
  assert.deepEqual(papeis(padrao), ['dirigente']);
  assert.deepEqual(papeis('culto'), []);
  assert.deepEqual(papeis(padrao, 'ausente'), []);
  const participante = { id: 'p', pessoa: 'ana', papeis: ['cantor', 'dirigente', 'administrador'] };
  eventos.adicionarParticipante(padrao, participante);
  assert.deepEqual(papeis(padrao), participante.papeis);
  assert.equal(eventos.pessoaEhUltimaComPapel('ana', 'administrador'), false);
  pessoas.inativarPessoa('ana');
  assert.deepEqual(papeis(padrao), []);
  pessoas.reativarPessoa('ana');
  eventos.adicionarParticipante('culto', { ...participante, papeis: ['administrador'] });
  assert.deepEqual(papeis('culto'), ['administrador']);
  assert.equal(eventos.pessoaEhUltimaComPapel('ana', 'administrador'), true);
  const antes = c.texto();
  const retirar = (evento) => eventos.removerPapelParticipante(evento, 'p', 'administrador', { proteger: true });
  assert.throws(() => retirar('culto'), /ultimo_administrador/);
  assert.equal(c.texto(), antes);
  retirar(padrao);
  assert.deepEqual(papeis(padrao), ['cantor', 'dirigente']);
  eventos.adicionarPapelParticipante(padrao, 'p', 'administrador');
  eventos.removerParticipante(padrao, 'p', { protegerPapel: 'administrador' });
  assert.deepEqual(papeis(padrao), ['dirigente']);
  assert.equal(c.documento().cadastros.eventos.some(({ id }) => id === padrao), false);
});
