import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { criarAcessoPorContexto } from '../../src/aplicacao/acesso-concessoes.js';
import { executarMuteEnvio } from '../../src/aplicacao/executar-mute-envio.js';
import { avaliarConcessao } from '../../src/dominio/acesso/avaliar-concessao.js';
import { executarFilaSimulada } from '../../src/harness/executar-fila-simulada.js';
import { validarSemanticaLote } from '../../src/harness/validar-semantica-lote.js';
import { preflightLoteProposto } from '../../src/harness/preflight-lote-proposto.js';
import { criarMesaSimulada } from '../../src/integracoes/mesa-simulada.js';
import { criarPersistenciaAcessoSQLite } from '../../src/integracoes/persistencia-acesso-sqlite.js';

const ALVO = Object.freeze({ mesa: 'mesa-1', canal: 'canal-1', saida: 'saida-1' });
const ESCOPO = 'instalacao-1';
const PEDIDO = Object.freeze({
  versao: 'harness.v1',
  pedido_id: 'pedido-1',
  texto: 'silencie o envio do canal 1',
  origem: 'texto',
  origem_voz: null,
  provedor: 'provedor-simulado',
  consentimento_id: 'consentimento-1',
  retrato_id: 'retrato-1',
  catalogo_versao: 'catalogo-1',
});

function referencia(tipo, id) {
  return { tipo, id, escopo: ESCOPO };
}

function acao(posicao, mute = true, canalId = ALVO.canal) {
  return {
    posicao,
    operacao_id: 'mute_envio',
    parametros: {
      mesa: referencia('modelo.equipamento_mesa', ALVO.mesa),
      canal: referencia('modelo.canal', canalId),
      saida: referencia('modelo.saida_digital', ALVO.saida),
      mute,
    },
    trecho: mute === true ? 'silencie o envio' : 'ative o envio',
  };
}

function extrairAlvoDoEscopoFixture(parametros) {
  const referencias = [parametros.mesa, parametros.canal, parametros.saida];
  if (referencias.some(referencia => referencia.escopo !== ESCOPO)) return null;
  return { mesa: parametros.mesa.id, canal: parametros.canal.id, saida: parametros.saida.id };
}

function criarEntrada({ acoes = [acao(1)], ambigua = false, canaisAdicionais = [] } = {}) {
  const entidades = [
    {
      ref: referencia('modelo.equipamento_mesa', ALVO.mesa),
      fonte: { origem: 'cadastro', revisao: 'rev-mesa-1', observado_em: null },
      atributos: { codigo: ALVO.mesa },
      relacoes: [],
    },
    {
      ref: referencia('modelo.canal', ALVO.canal),
      fonte: { origem: 'cadastro', revisao: 'rev-canal-1', observado_em: null },
      atributos: { codigo: '1' },
      relacoes: [],
    },
    {
      ref: referencia('modelo.saida_digital', ALVO.saida),
      fonte: { origem: 'cadastro', revisao: 'rev-saida-1', observado_em: null },
      atributos: { codigo: ALVO.saida },
      relacoes: [],
    },
  ];
  for (const canalId of canaisAdicionais) {
    entidades.push({
      ref: referencia('modelo.canal', canalId),
      fonte: { origem: 'cadastro', revisao: `rev-${canalId}`, observado_em: null },
      atributos: { codigo: canalId },
      relacoes: [],
    });
  }
  if (ambigua) {
    const canalAmbiguo = {
      ...structuredClone(entidades[1]),
      ref: referencia('modelo.canal', 'canal-ambiguo'),
    };
    entidades.push(canalAmbiguo, structuredClone(canalAmbiguo));
  }

  return {
    pedido: PEDIDO,
    contexto: {
      versao: 'harness.v1',
      retrato_id: PEDIDO.retrato_id,
      gerado_em: '2026-11-28T12:00:00Z',
      completude: 'completa_no_escopo',
      escopo: ESCOPO,
      entidades,
      observacoes: [],
    },
    catalogo: {
      versao: PEDIDO.catalogo_versao,
      completude: 'completa_no_escopo',
      operacoes: [{
        id: 'mute_envio',
        descricao: 'Alterar mute de um envio.',
        parametros: [
          { nome: 'mesa', tipo: 'referencia', obrigatorio: true, restricoes: { tipo: 'modelo.equipamento_mesa' } },
          { nome: 'canal', tipo: 'referencia', obrigatorio: true, restricoes: { tipo: 'modelo.canal' } },
          { nome: 'saida', tipo: 'referencia', obrigatorio: true, restricoes: { tipo: 'modelo.saida_digital' } },
          { nome: 'mute', tipo: 'booleano', obrigatorio: true, restricoes: {} },
        ],
        efeito: 'mesa',
        capacidade: 'envio.mute',
        confirmacao: 'politica_local',
        revisao_exigida: true,
      }],
    },
    resultado: {
      versao: PEDIDO.versao,
      pedido_id: PEDIDO.pedido_id,
      retrato_id: PEDIDO.retrato_id,
      catalogo_versao: PEDIDO.catalogo_versao,
      tipo: 'proposta',
      acoes,
      esclarecimento: null,
      erro: null,
    },
  };
}

function prepararAmbiente(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const acl = criarPersistenciaAcessoSQLite(db);
  const regra = { papel: 'operador', permissao: 'mute_envio', contexto: 'evento-1', escopo: ALVO };
  acl.conceder(regra);

  const contextoConfiavel = Object.freeze({ id: 'contexto-confiavel' });
  const chamadas = { autorizar: 0, consultarAcl: 0, despachar: 0, alvosAutorizados: [] };
  const acesso = criarAcessoPorContexto(contextoConfiavel, {
    resolverIdentidade: async (contexto) => contexto === contextoConfiavel
      ? { ator: 'operador-1', contexto: 'evento-1' }
      : null,
    mapearPermissao: async (operacao) => operacao === 'mute_envio' ? operacao : null,
    carregarPolitica: async ({ contexto }) => {
      chamadas.consultarAcl += 1;
      return {
        papeis: ['operador'],
        regras: acl.listar({ papeis: ['operador'], contexto }),
      };
    },
  });

  const mesaInterna = criarMesaSimulada([{ alvo: ALVO, mute: false, suportado: true }]);
  const chamadasMesa = { observar: 0, aplicar: 0 };
  const mesa = {
    observar: async (alvo) => {
      chamadasMesa.observar += 1;
      return mesaInterna.observar(alvo);
    },
    aplicarMute: async (pedido) => {
      chamadasMesa.aplicar += 1;
      return mesaInterna.aplicarMute(pedido);
    },
    consultarParaTeste: (alvo) => mesaInterna.consultarParaTeste(alvo),
  };
  async function executar(entrada) {
    const preflight = preflightLoteProposto(entrada);
    const semantica = preflight.valido ? validarSemanticaLote({ preflight, catalogo: entrada.catalogo }) : { estado: 'incompleto' };
    const fila = await executarFilaSimulada(semantica.estado === 'valido_no_recorte' ? preflight : { valido: false }, {
      autorizarAcao: async (item) => {
        chamadas.autorizar += 1;
        const alvo = extrairAlvoDoEscopoFixture(item.parametros);
        if (alvo === null) {
          chamadas.alvosAutorizados.push(null);
          return false;
        }
        chamadas.alvosAutorizados.push(alvo);
        return acesso.permite({ operacao: item.operacao_id, alvo });
      },
      despachantes: {
        mute_envio: async (item) => {
          chamadas.despachar += 1;
          const parametros = item.parametros;
          const aplicado = await executarMuteEnvio({
            ator: 'operador-1',
            alvo: { mesa: parametros.mesa.id, canal: parametros.canal.id, saida: parametros.saida.id },
            mute: parametros.mute,
            acesso,
            mesa,
          });
          return aplicado.estado === 'aplicado_simulado'
            ? { estado: 'concluido', retorno: aplicado }
            : { estado: aplicado.estado === 'negado' ? 'negado' : 'falha' };
        },
      },
    });
    return { preflight, fila };
  }

  return { acl, chamadas, chamadasMesa, executar, mesa };
}

test('preflight e fila autorizam e executam uma ação válida na ACL SQLite e mesa simulada', async (t) => {
  const ambiente = prepararAmbiente(t);
  const { preflight, fila } = await ambiente.executar(criarEntrada());

  assert.equal(preflight.valido, true);
  assert.equal(fila.estado, 'concluido');
  assert.equal(fila.resultados.length, 1);
  assert.equal(ambiente.chamadas.autorizar, 1);
  assert.equal(ambiente.chamadas.consultarAcl, 3); // fila e duas verificações no caso de uso.
  assert.equal(ambiente.chamadas.despachar, 1);
  assert.deepEqual(ambiente.chamadasMesa, { observar: 1, aplicar: 1 });
  assert.equal(ambiente.mesa.consultarParaTeste(ALVO).mute, true);
  assert.equal(ambiente.acl.revisaoAtual(), 1);
});

test('referência ambígua na ação posterior impede autorização e qualquer efeito', async (t) => {
  const ambiente = prepararAmbiente(t);
  const entrada = criarEntrada({ acoes: [acao(1), acao(2, false, 'canal-ambiguo')], ambigua: true });
  const { preflight, fila } = await ambiente.executar(entrada);

  assert.deepEqual(preflight, {
    valido: false, erro: 'referencia_ambigua', posicao: 2, parametro: 'canal',
  });
  assert.equal(fila.estado, 'invalido');
  assert.equal(ambiente.chamadas.autorizar, 0);
  assert.equal(ambiente.chamadas.consultarAcl, 0);
  assert.equal(ambiente.chamadas.despachar, 0);
  assert.deepEqual(ambiente.chamadasMesa, { observar: 0, aplicar: 0 });
  assert.equal(ambiente.mesa.consultarParaTeste(ALVO).mute, false);
});

test('parâmetro inválido na ação posterior bloqueia o lote inteiro antes da execução', async (t) => {
  const ambiente = prepararAmbiente(t);
  const entrada = criarEntrada({ acoes: [acao(1), acao(2, 'true')] });
  const { preflight, fila } = await ambiente.executar(entrada);

  assert.deepEqual(preflight, { valido: false, erro: 'tipo_parametro_invalido', posicao: 2 });
  assert.equal(Object.hasOwn(preflight, 'plano'), false);
  assert.equal(fila.estado, 'invalido');
  assert.equal(ambiente.chamadas.autorizar, 0);
  assert.equal(ambiente.chamadas.consultarAcl, 0);
  assert.equal(ambiente.chamadas.despachar, 0);
  assert.deepEqual(ambiente.chamadasMesa, { observar: 0, aplicar: 0 });
  assert.equal(ambiente.mesa.consultarParaTeste(ALVO).mute, false);
});

test('restrição declarada no catálogo impede lote antes da primeira ação', async (t) => {
  const ambiente = prepararAmbiente(t);
  const entrada = criarEntrada({ acoes: [acao(1), acao(2, false)] });
  entrada.catalogo.operacoes[0].parametros.find((p) => p.nome === 'mute').restricoes = { enum: [true] };
  const { preflight, fila } = await ambiente.executar(entrada);
  assert.equal(preflight.valido, true); // A verificação estrutural não avalia o enum.
  assert.equal(validarSemanticaLote({ preflight, catalogo: entrada.catalogo }).estado, 'invalido');
  assert.equal(fila.estado, 'invalido');
  assert.equal(ambiente.chamadas.autorizar, 0);
  assert.equal(ambiente.chamadas.despachar, 0);
  assert.equal(ambiente.mesa.consultarParaTeste(ALVO).mute, false);
});

test('escopo SQLite autoriza a primeira ação e recusa o canal fora do escopo na segunda', async (t) => {
  const ambiente = prepararAmbiente(t);
  const entrada = criarEntrada({
    acoes: [acao(1), acao(2, false, 'canal-2')],
    canaisAdicionais: ['canal-2'],
  });
  const { preflight, fila } = await ambiente.executar(entrada);

  assert.equal(preflight.valido, true);
  assert.equal(fila.estado, 'recusado');
  assert.equal(fila.resultados.length, 1);
  assert.deepEqual(ambiente.chamadas.alvosAutorizados, [
    ALVO,
    { mesa: ALVO.mesa, canal: 'canal-2', saida: ALVO.saida },
  ]);
  assert.equal(ambiente.chamadas.autorizar, 2);
  assert.equal(ambiente.chamadas.consultarAcl, 4);
  assert.equal(ambiente.chamadas.despachar, 1);
  assert.deepEqual(ambiente.chamadasMesa, { observar: 1, aplicar: 1 });
  assert.equal(ambiente.mesa.consultarParaTeste(ALVO).mute, true);
});

test('referência com ID repetido em escopo diferente é recusada antes da autorização ACL e do efeito', async (t) => {
  const ambiente = prepararAmbiente(t);
  const entrada = criarEntrada();
  const canalConfiavel = entrada.contexto.entidades.find(entidade => entidade.ref.id === ALVO.canal);
  const canalOutroEscopo = structuredClone(canalConfiavel);
  canalOutroEscopo.ref.escopo = 'instalacao-fora-da-fixture';
  entrada.contexto.entidades.push(canalOutroEscopo);
  entrada.resultado.acoes[0].parametros.canal.escopo = 'instalacao-fora-da-fixture';

  const { preflight, fila } = await ambiente.executar(entrada);

  assert.equal(preflight.valido, true);
  assert.equal(fila.estado, 'recusado');
  assert.equal(fila.parou_em.etapa, 'autorizacao');
  assert.deepEqual(ambiente.chamadas.alvosAutorizados, [null]);
  assert.equal(ambiente.chamadas.autorizar, 1);
  assert.equal(ambiente.chamadas.consultarAcl, 0);
  assert.equal(ambiente.chamadas.despachar, 0);
  assert.deepEqual(ambiente.chamadasMesa, { observar: 0, aplicar: 0 });
  assert.equal(ambiente.mesa.consultarParaTeste(ALVO).mute, false);
});
