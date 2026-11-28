import test from 'node:test';
import assert from 'node:assert/strict';
import { processarPropostaMuteExperimental } from '../../src/aplicacao/processar-proposta-mute-experimental.js';
import { avaliarConcessao } from '../../src/dominio/acesso/avaliar-concessao.js';
import { criarAcessoPorContexto } from '../../src/aplicacao/acesso-concessoes.js';
import { criarAdministracaoConcessoes } from '../../src/aplicacao/administrar-acesso-concessoes.js';
import { filtrarCamposAutorizados } from '../../src/aplicacao/acesso-campos.js';
import { criarMesaSimulada } from '../../src/integracoes/mesa-simulada.js';
import { criarPersistenciaAcessoSQLite } from '../../src/integracoes/persistencia-acesso-sqlite.js';
import { DatabaseSync } from 'node:sqlite';
import { RepositorioPessoasEquipesMemoria } from '../../src/aplicacao/pessoas-equipes-memoria.js';
import { criarParticipanteEvento, adicionarPapelParticipante } from '../../src/dominio/eventos/participante-evento.js';
import { RepositorioEventosMemoria } from '../../src/aplicacao/eventos-memoria.js';
import { criarPapel } from '../../src/dominio/pessoas/papel.js';
import { validarEnvelopeResposta } from '../../src/harness/validar-envelope-resposta.js';
import { criarPlanoAcoes } from '../../src/harness/criar-plano-acoes.js';
import { executarFilaSimulada } from '../../src/harness/executar-fila-simulada.js';
import { executarMuteEnvio } from '../../src/aplicacao/executar-mute-envio.js';

function preparar() {
  const alvo = { mesa: 'm1', canal: 'c1', saida: 'a1' };
  const pedido = { versao: 'harness.v1', pedido_id: 'p1', retrato_id: 'r1', catalogo_versao: 'v1' };
  const catalogo = { versao: 'v1', operacoes: [{ id: 'mute_envio' }] };
  const resposta = { ...pedido, tipo: 'proposta', acoes: [{ posicao: 1, operacao_id: 'mute_envio', parametros: { ...alvo, mute: true }, trecho: 'silencie o envio' }], esclarecimento: null, erro: null };
  const mesa = criarMesaSimulada([{ alvo, mute: false, suportado: true }]);
  const regras = [{ papel: 'musico', permissao: 'mute_envio', contexto: 'evento', escopo: alvo }];
  const acesso = { permite: async ({ ator, operacao, alvo: destino }) => avaliarConcessao({ papeis: ator === 'ana' ? ['musico'] : [], regras, permissao: operacao, contexto: 'evento', alvo: destino }) };
  return { alvo, pedido, catalogo, resposta, mesa, acesso, ator: 'ana', consentimento: true };
}

test('resposta simulada percorre harness, ACL e mesa em memória', async () => {
  const c = preparar();
  assert.deepEqual(await processarPropostaMuteExperimental(c), { estado: 'aplicado_simulado' });
  assert.equal(c.mesa.consultarParaTeste(c.alvo).mute, true);
});

test('nega por falta de consentimento ou concessão sem efeito', async () => {
  const c = preparar();
  assert.equal((await processarPropostaMuteExperimental({ ...c, consentimento: false })).estado, 'sem_consentimento');
  assert.equal((await processarPropostaMuteExperimental({ ...c, ator: 'outra' })).estado, 'negado');
  assert.equal(c.mesa.consultarParaTeste(c.alvo).mute, false);
});

test('rejeita correlação, parâmetros e operações inválidas sem efeito', async () => {
  for (const alterar of [
    (r) => { r.pedido_id = 'incorreto'; },
    (r) => { delete r.acoes[0].parametros.saida; },
    (r) => { r.acoes[0].parametros.mute = 'true'; },
    (r) => { r.acoes[0].parametros.comando = 'extra'; },
    (r) => { delete r.acoes[0].trecho; },
    (r) => { r.acoes[0].operacao_id = 'shell'; },
  ]) {
    const c = preparar();
    alterar(c.resposta);
    assert.equal((await processarPropostaMuteExperimental(c)).estado, 'resposta_invalida');
    assert.equal(c.mesa.consultarParaTeste(c.alvo).mute, false);
  }
});

test('não aplica lote múltiplo ou esclarecimento neste experimento', async () => {
  const c = preparar();
  c.resposta.acoes.push({ ...c.resposta.acoes[0], posicao: 2 });
  assert.equal((await processarPropostaMuteExperimental(c)).estado, 'nao_executavel');
  assert.equal(c.mesa.consultarParaTeste(c.alvo).mute, false);
  c.resposta = { ...c.resposta, tipo: 'esclarecimento', acoes: [], esclarecimento: { pergunta: 'Qual?', opcoes: [] } };
  assert.equal((await processarPropostaMuteExperimental(c)).estado, 'nao_executavel');
});

test('identidade e concessões vêm de contexto confiável, não da resposta', async () => {
  const c = preparar();
  const contexto = { origem: 'teste' };
  const atoresConsultados = [];
  const acesso = criarAcessoPorContexto(contexto, {
    resolverIdentidade: async (valor) => valor === contexto ? { ator: 'ana', contexto: 'evento' } : null,
    mapearPermissao: async (operacao) => operacao === 'mute_envio' ? operacao : null,
    carregarPolitica: async ({ ator }) => { atoresConsultados.push(ator); return { papeis: ['musico'], regras: [{ papel: 'musico', permissao: 'mute_envio', contexto: 'evento', escopo: c.alvo }] }; },
  });
  c.resposta.ator = 'admin-forjado';
  assert.equal((await processarPropostaMuteExperimental({ ...c, ator: 'admin-forjado', acesso })).estado, 'aplicado_simulado');
  assert.deepEqual(atoresConsultados, ['ana', 'ana']);
  assert.equal(c.mesa.consultarParaTeste(c.alvo).mute, true);
});

test('revogação em SQLite após leitura e antes da revalidação impede escrita', async (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const c = preparar();
  const repo = criarPersistenciaAcessoSQLite(db);
  const regra = { papel: 'musico', permissao: 'mute_envio', contexto: 'evento', escopo: c.alvo };
  repo.conceder(regra);
  const acesso = criarAcessoPorContexto({}, {
    resolverIdentidade: async () => ({ ator: 'ana', contexto: 'evento' }),
    mapearPermissao: async (op) => op === 'mute_envio' ? op : null,
    carregarPolitica: async ({ contexto }) => ({ papeis: ['musico'], regras: repo.listar({ papeis: ['musico'], contexto }) }),
  });
  const observar = c.mesa.observar;
  c.mesa.observar = async (alvo) => { const retrato = await observar(alvo); repo.revogar(regra); return retrato; };
  assert.equal((await processarPropostaMuteExperimental({ ...c, acesso })).estado, 'negado');
  assert.equal(c.mesa.consultarParaTeste(c.alvo).mute, false);
});

test('concessão administrativa autorizada habilita operação simulada e revogação a bloqueia', async (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const c = preparar();
  const repo = criarPersistenciaAcessoSQLite(db);
  const regra = { papel: 'musico', permissao: 'mute_envio', contexto: 'evento', escopo: c.alvo };
  const admin = criarAdministracaoConcessoes({ id: 'admin-fixture' }, { repositorio: repo, autorizarAdministracao: async ({ contextoConfiavel }) => contextoConfiavel.id === 'admin-fixture' });
  const acesso = criarAcessoPorContexto({}, {
    resolverIdentidade: async () => ({ ator: 'ana', contexto: 'evento' }),
    mapearPermissao: async (op) => op === 'mute_envio' ? op : null,
    carregarPolitica: async ({ contexto }) => ({ papeis: ['musico'], regras: repo.listar({ papeis: ['musico'], contexto }) }),
  });
  assert.equal((await processarPropostaMuteExperimental({ ...c, acesso })).estado, 'negado');
  assert.equal((await admin.conceder(regra)).estado, 'alterada');
  assert.equal((await processarPropostaMuteExperimental({ ...c, acesso })).estado, 'aplicado_simulado');
  assert.equal((await admin.revogar(regra)).estado, 'alterada');
  c.resposta.acoes[0].parametros.mute = false;
  assert.equal((await processarPropostaMuteExperimental({ ...c, acesso })).estado, 'negado');
  assert.equal(c.mesa.consultarParaTeste(c.alvo).mute, true);
});

test('revogação após última verificação caracteriza janela ainda não resolvida', async (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const c = preparar();
  const repo = criarPersistenciaAcessoSQLite(db);
  const regra = { papel: 'musico', permissao: 'mute_envio', contexto: 'evento', escopo: c.alvo };
  repo.conceder(regra);
  const base = criarAcessoPorContexto({}, {
    resolverIdentidade: async () => ({ ator: 'ana', contexto: 'evento' }),
    mapearPermissao: async (op) => op === 'mute_envio' ? op : null,
    carregarPolitica: async ({ contexto }) => ({ papeis: ['musico'], regras: repo.listar({ papeis: ['musico'], contexto }) }),
  });
  let verificacoes = 0;
  const acesso = { permite: async (solicitacao) => { const concedido = await base.permite(solicitacao); if (++verificacoes === 2) repo.revogar(regra); return concedido; } };
  assert.equal((await processarPropostaMuteExperimental({ ...c, acesso })).estado, 'aplicado_simulado');
  assert.equal(c.mesa.consultarParaTeste(c.alvo).mute, true);
  assert.deepEqual(repo.listar({ papeis: ['musico'], contexto: 'evento' }), []);
});

test('integra concessão armazenada em SQLite temporário ao fluxo simulado', async (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const c = preparar();
  const repositorio = criarPersistenciaAcessoSQLite(db);
  const regra = { papel: 'musico', permissao: 'mute_envio', contexto: 'evento', escopo: c.alvo };
  repositorio.conceder(regra);
  const acesso = criarAcessoPorContexto({ id: 'contexto-ficticio' }, {
    resolverIdentidade: async () => ({ ator: 'ana', contexto: 'evento' }),
    mapearPermissao: async (op) => op === 'mute_envio' ? op : null,
    carregarPolitica: async ({ contexto }) => ({ papeis: ['musico'], regras: repositorio.listar({ papeis: ['musico'], contexto }) }),
  });
  assert.equal((await processarPropostaMuteExperimental({ ...c, acesso })).estado, 'aplicado_simulado');
  repositorio.revogar(regra);
  c.resposta.acoes[0].parametros.mute = false;
  assert.equal((await processarPropostaMuteExperimental({ ...c, acesso })).estado, 'negado');
  assert.equal(c.mesa.consultarParaTeste(c.alvo).mute, true);
});

test('projeção de consulta usa concessões persistidas sem divulgar campos ausentes', (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const repo = criarPersistenciaAcessoSQLite(db);
  const alvo = { entidade: 'pessoa-1' };
  repo.conceder({ papel: 'musico', permissao: 'ler:nome', contexto: 'evento', escopo: alvo });
  const regras = repo.listar({ papeis: ['musico'], contexto: 'evento' });
  const dados = { nome: 'Ana', contato: 'privado' };
  const resultado = filtrarCamposAutorizados({
    dados, campos: ['nome', 'contato'], contextoConfiavel: { ator: 'ana' },
    avaliarCampo: ({ campo }) => avaliarConcessao({ papeis: ['musico'], regras, permissao: `ler:${campo}`, contexto: 'evento', alvo }),
  });
  assert.deepEqual(resultado, { nome: 'Ana' });
  assert.deepEqual(dados, { nome: 'Ana', contato: 'privado' });
});

test('cadastro de pessoa e equipe não concede automaticamente acesso ao evento', async () => {
  const c = preparar();
  const cadastros = new RepositorioPessoasEquipesMemoria({ papeis: ['musico'] });
  const pessoa = cadastros.criarPessoa({ id: 'ana', nome: 'Ana', papeis: ['musico'], equipamentos: [] });
  const equipe = cadastros.criarEquipe({ id: 'equipe', codigo: 'E', nome: 'Equipe', integrantes: [{ pessoa: pessoa.id, papeis: ['musico'] }] });
  let participante = criarParticipanteEvento({ id: 'participante-ana', evento: 'evento', pessoa: pessoa.id, papeis: [] });
  const regras = [{ papel: 'musico', permissao: 'mute_envio', contexto: 'evento', escopo: c.alvo }];
  const acesso = criarAcessoPorContexto({ origem: 'fixture' }, {
    resolverIdentidade: async () => ({ ator: pessoa.id, contexto: 'evento' }),
    mapearPermissao: async (op) => op === 'mute_envio' ? op : null,
    carregarPolitica: async () => ({ papeis: participante.papeis, regras }),
  });
  assert.equal(equipe.integrantes[0].pessoa, pessoa.id);
  assert.equal((await processarPropostaMuteExperimental({ ...c, acesso })).estado, 'negado');
  assert.equal(c.mesa.consultarParaTeste(c.alvo).mute, false);
  participante = adicionarPapelParticipante(participante, 'musico'); // Atribuição fictícia no evento, separada da equipe.
  assert.equal((await processarPropostaMuteExperimental({ ...c, acesso })).estado, 'aplicado_simulado');
});

test('participante carregado do evento fornece papéis efetivos ao fluxo simulado', async () => {
  const c = preparar();
  const papel = criarPapel({ id: 'musico', codigo: 'M', nome: 'Músico' });
  const eventos = new RepositorioEventosMemoria({ pessoas: ['ana'], papeis: [papel.id] });
  eventos.criarEvento({ id: 'evento', codigo: 'E1', nome: 'Evento', participantes: [{ id: 'p1', pessoa: 'ana', papeis: [papel.id] }], usosEquipamento: [] });
  const acesso = criarAcessoPorContexto({}, {
    resolverIdentidade: async () => ({ ator: 'ana', contexto: 'evento' }),
    mapearPermissao: async (op) => op === 'mute_envio' ? op : null,
    carregarPolitica: async ({ ator, contexto }) => {
      const evento = eventos.consultarEvento(contexto);
      const participantes = evento.participantes.filter((p) => p.pessoa === ator);
      if (participantes.length !== 1) return null;
      return { papeis: participantes[0].papeis, regras: [{ papel: 'musico', permissao: 'mute_envio', contexto, escopo: c.alvo }] };
    },
  });
  assert.equal((await processarPropostaMuteExperimental({ ...c, acesso })).estado, 'aplicado_simulado');
  assert.equal(c.mesa.consultarParaTeste(c.alvo).mute, true);
});

test('lote simulado de duas ações percorre plano, autorização, SQLite e mesa na ordem', async (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const c = preparar();
  c.resposta.acoes.push({ posicao: 2, operacao_id: 'mute_envio', parametros: { ...c.alvo, mute: false }, trecho: 'reative' });
  assert.equal(validarEnvelopeResposta(c.pedido, c.catalogo, c.resposta).valido, true);
  const repo = criarPersistenciaAcessoSQLite(db);
  repo.conceder({ papel: 'musico', permissao: 'mute_envio', contexto: 'evento', escopo: c.alvo });
  const acesso = criarAcessoPorContexto({}, {
    resolverIdentidade: async () => ({ ator: 'ana', contexto: 'evento' }),
    mapearPermissao: async (op) => op === 'mute_envio' ? op : null,
    carregarPolitica: async ({ contexto }) => ({ papeis: ['musico'], regras: repo.listar({ papeis: ['musico'], contexto }) }),
  });
  const efeitos = [];
  const resultado = await executarFilaSimulada(criarPlanoAcoes(c.resposta.acoes), {
    autorizarAcao: async (acao) => acesso.permite({ operacao: acao.operacao_id, alvo: c.alvo }),
    despachantes: { mute_envio: async (acao) => {
      const { mesa, canal, saida, mute } = acao.parametros;
      const estado = await executarMuteEnvio({ ator: 'ana', alvo: { mesa, canal, saida }, mute, acesso, mesa: c.mesa });
      efeitos.push(c.mesa.consultarParaTeste(c.alvo).mute);
      return estado.estado === 'aplicado_simulado' ? { estado: 'concluido', retorno: estado } : { estado: 'falha' };
    } },
  });
  assert.equal(resultado.estado, 'concluido');
  assert.deepEqual(efeitos, [true, false]);
  assert.equal(c.mesa.consultarParaTeste(c.alvo).mute, false);
});

test('fila conserva primeiro efeito e interrompe ao negar segunda ação', async (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const c = preparar();
  const outro = { ...c.alvo, saida: 'a2' };
  const mesa = criarMesaSimulada([{ alvo: c.alvo, mute: false, suportado: true }, { alvo: outro, mute: false, suportado: true }]);
  const repo = criarPersistenciaAcessoSQLite(db);
  repo.conceder({ papel: 'musico', permissao: 'mute_envio', contexto: 'evento', escopo: c.alvo });
  const acesso = criarAcessoPorContexto({}, {
    resolverIdentidade: async () => ({ ator: 'ana', contexto: 'evento' }),
    mapearPermissao: async (op) => op === 'mute_envio' ? op : null,
    carregarPolitica: async ({ contexto }) => ({ papeis: ['musico'], regras: repo.listar({ papeis: ['musico'], contexto }) }),
  });
  c.resposta.acoes.push({ posicao: 2, operacao_id: 'mute_envio', parametros: { ...outro, mute: true }, trecho: 'silencie outro' });
  assert.equal(validarEnvelopeResposta(c.pedido, c.catalogo, c.resposta).valido, true);
  const paraAlvo = ({ parametros }) => ({ mesa: parametros.mesa, canal: parametros.canal, saida: parametros.saida });
  const resultado = await executarFilaSimulada(criarPlanoAcoes(c.resposta.acoes), {
    autorizarAcao: async (acao) => acesso.permite({ operacao: acao.operacao_id, alvo: paraAlvo(acao) }),
    despachantes: { mute_envio: async (acao) => {
      const retorno = await executarMuteEnvio({ ator: 'ana', alvo: paraAlvo(acao), mute: acao.parametros.mute, acesso, mesa });
      return retorno.estado === 'aplicado_simulado' ? { estado: 'concluido', retorno } : { estado: 'falha' };
    } },
  });
  assert.equal(resultado.estado, 'recusado');
  assert.equal(resultado.resultados.length, 1);
  assert.equal(mesa.consultarParaTeste(c.alvo).mute, true);
  assert.equal(mesa.consultarParaTeste(outro).mute, false);
});
