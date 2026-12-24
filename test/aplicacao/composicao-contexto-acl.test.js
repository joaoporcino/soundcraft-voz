import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { criarBancoLocalSQLite } from '../../src/integracoes/banco-local-sqlite.js';
import { criarComposicaoContextoAcl } from '../../src/aplicacao/operacoes/contexto-acl.js';
import { criarComposicaoOperacoesMesa } from '../../src/aplicacao/operacoes/acesso-operacoes-mesa.js';
import { semearPerfisIniciais } from '../../src/aplicacao/operacoes/perfis-iniciais.js';

const MESA = 'mesa-x';
const destinos = [
  { id: 'aux-baixo', rotulo: 'retorno do baixista' },
  { id: 'aux-canto', rotulo: 'retorno da cantora' },
  { id: 'principal', rotulo: 'master' },
];
const canais = [
  { id: 'ch-violao', rotulo: 'violão' },
  { id: 'ch-voz', rotulo: 'voz guia' },
  { id: 'ch-bumbo', rotulo: 'bumbo' },
];
const concedidos = canais.slice(0, 2);
const envios = ['aux-baixo', 'aux-canto'].flatMap((saida) => concedidos.map(({ id }) => ({ mesa: MESA, canal: id, saida })));
const CATALOGO = ['ajustar_nivel', 'definir_mute', 'desfazer_ajuste'];

function preparar(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-contexto-acl-'));
  const banco = criarBancoLocalSQLite(path.join(dir, 'banco.sqlite'), { criar: true });
  t.after(() => {
    banco.fechar();
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ }
  });
  for (const id of ['musico-bia', 'so-mute']) banco.pessoas.cadastrarPapel({ id, codigo: id, nome: id });
  for (const id of ['ana', 'carla', 'bia', 'davi', 'eva']) banco.pessoas.cadastrarPessoa({ id, nome: id });
  semearPerfisIniciais({
    banco, contexto: 'ev', envios,
    canais: concedidos.map(({ id }) => ({ mesa: MESA, canal: id })),
    retornosDosMusicos: [{ papel: 'musico-bia', alvos: envios.filter(({ saida }) => saida === 'aux-baixo') }],
  });
  banco.acesso.conceder({
    papel: 'so-mute', permissao: 'mute_envio_mesa', contexto: 'ev',
    escopo: { mesa: MESA, canal: 'ch-voz', saida: 'aux-canto' },
  });
  const participante = (pessoa, papeis) => ({ id: `p-${pessoa}`, evento: 'ev', pessoa, papeis });
  banco.eventos.criarEvento({
    id: 'ev',
    participantes: [
      participante('ana', ['administrador']), participante('carla', ['dirigente']),
      participante('bia', ['musico-bia']), participante('davi', []), participante('eva', ['so-mute']),
    ],
  });
  banco.eventos.registrarUltimoEvento('ev');
  const projetar = (operador, extras = {}, bancoUsado = banco) => {
    const operacoesMesa = criarComposicaoOperacoesMesa({ banco, mesa: undefined, operador });
    return criarComposicaoContextoAcl({ banco: bancoUsado, operacoesMesa })
      .projetar({ pedido: 'aumenta um pouco o violão', mesa: MESA, destinos, canais, ...extras });
  };
  return { banco, projetar };
}

/** Nenhum rótulo não concedido nem ID local aparece no que pode sair. */
function semVazamento(projecao, rotulosNegados) {
  const corpo = JSON.stringify(projecao);
  const locais = [MESA, 'aux-', 'principal', 'ch-', 'mesa_', '_mesa', 'musico-bia', 'administrador', 'dirigente', '"ev"'];
  for (const trecho of [...locais, ...rotulosNegados]) assert.equal(corpo.includes(trecho), false, trecho);
}

test('músico vê somente o próprio AUX', async (t) => {
  const { projetar } = preparar(t);
  const resultado = await projetar('bia', { proprio: 'aux-baixo' });
  assert.deepEqual(resultado.projecao, {
    pedido: 'aumenta um pouco o violão',
    destinos: [{ id: 'd1', rotulo: 'retorno do baixista', proprio: true }],
    canais: [{ id: 'c1', rotulo: 'violão' }, { id: 'c2', rotulo: 'voz guia' }],
    permitidos: [{ destino: 'd1', canais: ['c1', 'c2'], operacoes: CATALOGO }],
    plano: [],
  });
  assert.deepEqual(resultado.mapa, {
    mesa: MESA, destinos: { d1: 'aux-baixo' }, canais: { c1: 'ch-violao', c2: 'ch-voz' },
  });
  assert.deepEqual(resultado.catalogo.map(({ id }) => id), CATALOGO);
  semVazamento(resultado.projecao, ['cantora', 'master', 'bumbo']);
});

test('operador de mesa vê os auxiliares e a master', async (t) => {
  const { projetar } = preparar(t);
  const resultado = await projetar('ana');
  assert.deepEqual(resultado.projecao.destinos, [
    { id: 'd1', rotulo: 'retorno do baixista' },
    { id: 'd2', rotulo: 'retorno da cantora' },
    { id: 'd3', rotulo: 'master' },
  ]);
  assert.deepEqual(resultado.projecao.permitidos,
    ['d1', 'd2', 'd3'].map((destino) => ({ destino, canais: ['c1', 'c2', 'c3'], operacoes: CATALOGO })));
  assert.equal(resultado.mapa.destinos.d3, 'principal');
  assert.equal(resultado.mapa.canais.c3, 'ch-bumbo');
  semVazamento(resultado.projecao, []);
});

test('dirigente vê todos os auxiliares sem a master', async (t) => {
  const { projetar } = preparar(t);
  const resultado = await projetar('carla');
  assert.deepEqual(resultado.projecao.destinos.map(({ rotulo }) => rotulo), ['retorno do baixista', 'retorno da cantora']);
  assert.equal(resultado.mapa.canais.c3, 'ch-bumbo');
  semVazamento(resultado.projecao, ['master']);
});

test('concessão parcial limita o par e as operações e a marca de retorno próprio não concede', async (t) => {
  const { projetar } = preparar(t);
  const resultado = await projetar('eva', { proprio: 'aux-baixo' });
  assert.deepEqual(resultado.projecao.destinos, [{ id: 'd1', rotulo: 'retorno da cantora' }]);
  assert.deepEqual(resultado.projecao.canais, [{ id: 'c1', rotulo: 'voz guia' }]);
  assert.deepEqual(resultado.projecao.permitidos,
    [{ destino: 'd1', canais: ['c1'], operacoes: ['definir_mute', 'desfazer_ajuste'] }]);
  assert.deepEqual(resultado.catalogo.map(({ id }) => id), ['definir_mute', 'desfazer_ajuste']);
  semVazamento(resultado.projecao, ['baixista', 'master', '"violão"', 'bumbo']);
});

test('sem concessão, sem papel ou sem evento nada é projetado', async (t) => {
  const { banco, projetar } = preparar(t);
  const nada = { valido: false, erro: 'nada_concedido' };
  assert.deepEqual(await projetar('davi'), nada);
  assert.deepEqual(await projetar('desconhecido'), nada);
  assert.deepEqual(await projetar('bia', { mesa: 'outra' }), nada);
  const semEvento = { acesso: banco.acesso, eventos: { consultarUltimoEvento: () => undefined } };
  assert.deepEqual(await projetar('ana', {}, semEvento), { valido: false, erro: 'indisponivel' });
  assert.deepEqual(await projetar('ana', { mesa: '' }), { valido: false, erro: 'entrada_invalida' });
});

test('mudança da ACL durante a projeção recusa o contexto', async (t) => {
  const { banco, projetar } = preparar(t);
  let leituras = 0;
  const acesso = { revisaoAtual: () => banco.acesso.revisaoAtual() + leituras++ };
  assert.deepEqual(await projetar('ana', {}, { acesso, eventos: banco.eventos }), { valido: false, erro: 'conflito' });
});
