import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { montarRetratoEvento } from '../../src/harness/retrato-evento.js';
import { criarPersistenciaEventosSQLite } from '../../src/integracoes/persistencia-eventos-sqlite.js';
import { criarPersistenciaEquipamentosSQLite } from '../../src/integracoes/persistencia-equipamentos-sqlite.js';
import { criarPersistenciaPessoasSQLite } from '../../src/integracoes/persistencia-pessoas-sqlite.js';
import { criarPersistenciaAcessoSQLite } from '../../src/integracoes/persistencia-acesso-sqlite.js';
import { criarAcessoPorContexto } from '../../src/aplicacao/operacoes/acesso-concessoes.js';

function dependencias(leitor, overrides = {}) {
  let revisao = 0;
  return {
    eventoId: 'evento-1', retratoId: 'retrato-1', geradoEm: '2026-11-28T10:00:00Z', escopo: 'evento-1', leitor,
    autorizarConsulta: async () => true,
    autorizarCampo: async () => true,
    lerRevisoes: async () => ({ fonte: 'rev-1', acl: 'rev-1' + revisao }),
    alterarRevisao() { revisao += 1; },
    ...overrides,
  };
}

test('monta somente a referência autorizada, sempre parcial e sem dados aninhados', async () => {
  let consultas = 0;
  let consultasAutorizadas = 0;
  let camposAutorizados = 0;
  const deps = dependencias({ async consultarEvento(id) {
    consultas += 1;
    return { id, nome: 'Segredo', participantes: [{ pessoa: 'privada' }], usosEquipamento: [{ equipamento: 'privado' }] };
  } }, {
    async autorizarConsulta(pedido) { assert.deepEqual(pedido, { eventoId: 'evento-1', escopo: 'evento-1' }); consultasAutorizadas += 1; return true; },
    async autorizarCampo(pedido) { assert.deepEqual(pedido, { eventoId: 'evento-1', escopo: 'evento-1', campo: 'id', acao: 'ler' }); camposAutorizados += 1; return true; },
  });
  const resultado = await montarRetratoEvento(deps);
  assert.deepEqual(resultado, {
    valido: true,
    revisoes: { fonte: 'rev-1', acl: 'rev-10' },
    contexto: {
      versao: 'harness.v1', retrato_id: 'retrato-1', gerado_em: '2026-11-28T10:00:00Z',
      completude: 'parcial', escopo: 'evento-1',
      entidades: [{
        ref: { tipo: 'modelo.evento', id: 'evento-1', escopo: 'evento-1' },
        fonte: { origem: 'cadastro', revisao: 'rev-1', observado_em: null },
        atributos: {}, relacoes: [],
      }],
      observacoes: [],
    },
  });
  assert.equal(consultas, 1);
  assert.equal(consultasAutorizadas, 2);
  assert.equal(camposAutorizados, 2);
  assert.equal(JSON.stringify(resultado).includes('privad'), false);
});

test('nega consulta ou identificador sem revelar nem consultar dados', async () => {
  let leituras = 0;
  const leitor = { async consultarEvento() { leituras += 1; return { id: 'evento-1', nome: 'secreto' }; } };
  for (const overrides of [
    { autorizarConsulta: async () => false },
    { autorizarCampo: async () => false },
  ]) {
    const resultado = await montarRetratoEvento(dependencias(leitor, overrides));
    assert.deepEqual(resultado, { valido: false, erro: 'negado' });
  }
  assert.equal(leituras, 0);
});

test('rejeita propriedades accessor sem executá-las', async () => {
  let acessos = 0;
  const deps = dependencias({ consultarEvento: () => ({ id: 'evento-1' }) });
  Object.defineProperty(deps, 'eventoId', { enumerable: true, get() { acessos++; return 'evento-1'; } });
  assert.deepEqual(await montarRetratoEvento(deps), { valido: false, erro: 'entrada_invalida' });
  assert.equal(acessos, 0);
});

test('captura o leitor antes das autorizações assíncronas', async () => {
  const leitor = { consultarEvento: () => ({ id: 'evento-1' }) };
  const deps = dependencias(leitor, { autorizarConsulta: async () => {
    leitor.consultarEvento = () => { throw new Error('substituído'); };
    return true;
  } });
  assert.equal((await montarRetratoEvento(deps)).valido, true);
});

test('falha fechado para revisão alterada, leitor ausente e erro de autorização sem vazamento', async () => {
  let deps = dependencias({ async consultarEvento() { return { id: 'evento-1' }; } });
  const original = deps.lerRevisoes;
  let contagem = 0;
  deps.lerRevisoes = async (...args) => {
    contagem += 1;
    const valor = await original(...args);
    return contagem === 1 ? valor : { fonte: 'alterada', acl: 'alterada' };
  };
  assert.deepEqual(await montarRetratoEvento(deps), { valido: false, erro: 'conflito' });

  deps = dependencias({ async consultarEvento() { throw new Error('dado privado'); } });
  assert.deepEqual(await montarRetratoEvento(deps), { valido: false, erro: 'indisponivel' });
  assert.deepEqual(await montarRetratoEvento(dependencias({ consultarEvento: 'inválido' })),
    { valido: false, erro: 'entrada_invalida' });
  deps = dependencias({ async consultarEvento() { return { id: 'evento-1' }; } }, {
    autorizarCampo: async () => { throw new Error('segredo de política'); },
  });
  const resultado = await montarRetratoEvento(deps);
  assert.deepEqual(resultado, { valido: false, erro: 'indisponivel' });
  assert.equal(JSON.stringify(resultado).includes('segredo'), false);
});

test('consulta evento SQLite temporário e não projeta participantes nem usos', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    const pessoas = criarPersistenciaPessoasSQLite(db);
    pessoas.cadastrarPapel({ id: 'papel-1', codigo: 'op', nome: 'Operação' });
    pessoas.cadastrarPessoa({ id: 'pessoa-1', nome: 'Ana' });
    criarPersistenciaEquipamentosSQLite(db).cadastrarEquipamento({ id: 'eq-1', tipo: 'entrada', nome: 'Mic', portas: [
      { codigo: 'p1', nome: 'Porta 1', funcaoAudio: 'entrada' },
    ] });
    const eventos = criarPersistenciaEventosSQLite(db);
    eventos.criarEvento({ id: 'evento-1', participantes: [
      { id: 'part-1', evento: 'evento-1', pessoa: 'pessoa-1', papeis: ['papel-1'] },
    ], usosEquipamento: [{ id: 'uso-1', evento: 'evento-1', equipamento: 'eq-1', participante: 'part-1' }] });
    const resultado = await montarRetratoEvento(dependencias(eventos));
    assert.equal(resultado.valido, true);
    assert.deepEqual(resultado.contexto.entidades, [
      {
        ref: { tipo: 'modelo.evento', id: 'evento-1', escopo: 'evento-1' },
        fonte: { origem: 'cadastro', revisao: 'rev-1', observado_em: null },
        atributos: {}, relacoes: [],
      },
    ]);
    assert.equal(JSON.stringify(resultado).includes('part-1'), false);
    assert.equal(JSON.stringify(resultado).includes('uso-1'), false);
  } finally {
    db.close();
  }
});

test('usa concessões SQLite distintas para consulta e identificador', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    const eventos = criarPersistenciaEventosSQLite(db);
    eventos.criarEvento({ id: 'evento-1' });
    const acl = criarPersistenciaAcessoSQLite(db);
    const alvo = { evento: 'evento-1' };
    const regra = permissao => ({ papel: 'operador', permissao, contexto: 'evento', escopo: alvo });
    acl.conceder(regra('consulta_evento'));
    const acesso = criarAcessoPorContexto({}, {
      resolverIdentidade: async () => ({ ator: 'ana', contexto: 'evento' }),
      mapearPermissao: async operacao => operacao,
      carregarPolitica: async ({ contexto }) => ({ papeis: ['operador'], regras: acl.listar({ papeis: ['operador'], contexto }) }),
    });
    const deps = dependencias(eventos, {
      autorizarConsulta: () => acesso.permite({ operacao: 'consulta_evento', alvo }),
      autorizarCampo: () => acesso.permite({ operacao: 'ler_evento_id', alvo }),
    });
    assert.deepEqual(await montarRetratoEvento(deps), { valido: false, erro: 'negado' });
    acl.conceder(regra('ler_evento_id'));
    assert.equal((await montarRetratoEvento(deps)).valido, true);
    acl.revogar(regra('ler_evento_id'));
    assert.deepEqual(await montarRetratoEvento(deps), { valido: false, erro: 'negado' });
  } finally { db.close(); }
});
