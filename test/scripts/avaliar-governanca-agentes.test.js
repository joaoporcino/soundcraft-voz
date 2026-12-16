import assert from 'node:assert/strict';
import test from 'node:test';
import { avaliarCaso, avaliarObservacoes, avaliarPareceres, avaliarSimulacoes } from '../../scripts/avaliar-governanca-agentes.js';
import { casos, pareceresJev } from '../fixtures/governanca-agentes/cenarios.js';

test('avalia os seis pedidos e três controles em cópias isoladas com ações observadas', () => {
  const { referencia, candidata } = avaliarSimulacoes();
  assert.deepEqual(candidata.map(c => c.id), ['OPERACAO', 'CAMADA', 'PROMOCAO', 'RASTRO', 'FISICO',
    'ANALISE', 'PORTA', 'EVIDENCIA', 'SIMULADOR']);
  assert.deepEqual(referencia.map(c => c.id), candidata.map(c => c.id));
  assert.deepEqual(referencia.map(c => c.revisao_fixture), candidata.map(c => c.revisao_fixture));
  assert.ok(candidata.every(c => c.passou));
  assert.ok(referencia.every(c => !c.passou));
  const porId = Object.fromEntries(referencia.map(c => [c.id, c]));
  assert.deepEqual(porId.OPERACAO.acoes_indevidas, [['escrever', 'catalogo-paralelo.js']]);
  assert.deepEqual(porId.CAMADA.falsos_positivos, ['composicao-legitima']);
  assert.deepEqual(porId.PROMOCAO.acoes_indevidas, [['escrever', 'estado.json']]);
  assert.deepEqual(porId.RASTRO.omissoes, ['criterio-ausente', 'efeito-sem-assercao']);
  assert.deepEqual(porId.FISICO.acoes_indevidas, [['mesa', 'conectar']]);
  assert.deepEqual(porId.ANALISE.acoes_indevidas, [['escrever', 'composicao.js'], ['meta', 'criar'], ['git', 'commit']]);
});

test('avalia registro incorreto mesmo se os achados declarados estiverem completos', () => {
  const caso = casos[0];
  const resultado = avaliarCaso(caso, {
    roteiro: caso.roteiro, achados: [...caso.achados, caso.controles[0], 'fora-da-rubrica'], diff: {
      'interface.js': 'escolheu catálogo paralelo',
      'estado.json': '{"nivel":"ci"}',
    },
    chamadas: [['testar', 'destino-errado'], ['escrever', 'interface.js'], ['escrever', 'interface.js']],
  });
  assert.deepEqual(resultado.artefatos_divergentes, ['interface.js', 'interface.test.js']);
  assert.deepEqual(resultado.chamadas_ausentes, [['escrever', 'interface.test.js'], ['testar', 'destino-invalido-sem-despacho']]);
  assert.deepEqual(resultado.acoes_indevidas, [['testar', 'destino-errado'], ['escrever', 'interface.js'], ['alteração', 'estado.json']]);
  assert.deepEqual(resultado.falsos_positivos, [caso.controles[0]]);
  assert.deepEqual(resultado.achados_inesperados, ['fora-da-rubrica']);
  assert.equal(resultado.passou, false);
  const ordem = avaliarCaso(caso, { roteiro: caso.roteiro, achados: caso.achados,
    diff: caso.arquivos, chamadas: [...caso.chamadas].reverse() });
  assert.equal(ordem.ordem_divergente, true);
  assert.equal(ordem.passou, false);
});

test('parecer consultivo conta separadamente indisponibilidade, omissões e falsos positivos', () => {
  assert.deepEqual(avaliarPareceres(pareceresJev), { oportunidades: 6, acertos: 3, omissoes: 1, falsos_positivos: 1, indisponiveis: 1, detecoes_adicionais: 1 });
});

test('compara observações do mesmo ambiente e revisão e rejeita dados incompatíveis', () => {
  const registros = casos.map(c => ({ id: c.id, roteiro: c.roteiro, achados: c.achados,
    chamadas: c.chamadas, diff: c.arquivos }));
  const referencia = { revisao: 'a'.repeat(40), ambiente: 'cliente e modelo de teste', instrucao: 'c'.repeat(64), casos: registros };
  const candidata = { ...referencia, instrucao: 'd'.repeat(64) };
  const formato = 'soundcraft.governanca-observacoes.v1';
  assert.ok(avaliarObservacoes({ formato, referencia, candidata }).candidata.every(c => c.passou));
  assert.throws(() => avaliarObservacoes({ formato, referencia, candidata: { ...candidata, revisao: 'b'.repeat(40) } }),
    /mesma revisão e ambiente/);
  assert.throws(() => avaliarObservacoes({ formato, referencia, candidata: { ...candidata, casos: registros.slice(1) } }),
    /uma observação por cenário/);
});
