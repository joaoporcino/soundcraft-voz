import test from "node:test";
import assert from "node:assert/strict";
import { avaliarComandos, grupoDoComando, parametrosDoComando, resumirComandos } from "../../src/dominio/analise/comandos-voz.js";
import { criarRegistroOperacional, lerRegistroOperacional } from "../../src/dominio/analise/registro-operacional.js";

const em = (segundos) => new Date(Date.UTC(2026, 11, 30, 12, 0, segundos)).toISOString();
const acao = (resultado = "concluida", extras) => ({ posicao: 1, operacao: "ajustar_nivel", origem: "interprete", resultado,
  parametros: { canal: "canal-3", destino: "aux-1", variacao: 5 }, ...extras });
const linha = (extras = {}) => criarRegistroOperacional({
  tipo: "comando_voz", pedido_id: "p1", iniciado_em: em(0), evento_id: "culto", pessoa_id: "ana", tipo_pedido: "som",
  etapa_final: "execucao", resultado: "aplicado_simulado", acoes: [acao()],
  tempos_ms: { fala: 900, transcricao: 200, total: 1000 },
  chamadas: [{ provedor: "jev", modelo: "m", resultado: "interpretado", duracao_ms: 300, tokens_entrada: 10,
    custo: { valor: 0.5, moeda: "USD" } }],
  sinal: { nivel_dbfs: -20, saturado: false, perfil_audio: "original", limiar: "automatico" }, ...extras,
});

test("COMANDO-VOZ-REGISTRO: a linha v3 volta igual da leitura e a versão errada é recusada", () => {
  const registro = linha();
  assert.equal(registro.versao, "soundcraft.registro_operacional.v3");
  assert.deepEqual(lerRegistroOperacional(JSON.parse(JSON.stringify(registro))), registro);
  assert.throws(() => lerRegistroOperacional({ ...registro, versao: "soundcraft.registro_operacional.v2" }), /registro_invalido/);
  for (const invalido of [{ etapa_final: "outra" }, { tipo_pedido: "outro" }, { acoes: [acao("ok")] }, { tempos_ms: { total: -1 } }]) {
    assert.throws(() => linha(invalido), /registro_invalido/, JSON.stringify(invalido));
  }
});

test("COMANDO-VOZ-SEM-CONTEUDO: nome e texto livre não passam pelos parâmetros nem por campo extra", () => {
  assert.deepEqual(parametrosDoComando({
    mesa: "10.0.0.2", canal: "Violão da Ana", destino: "aux-1", nome: "maria", playlist: "louvor", grupo: "todos",
    estado: "tocando", modo: "maria", mute: true, "ganho-db": -3, trecho: "aumenta", valor: NaN,
  }), { destino: "aux-1", grupo: "todos", estado: "tocando", mute: true, "ganho-db": -3 });
  const texto = JSON.stringify(linha({ texto: "segredo", transcricao: "segredo", acoes: [acao("duvida", { trecho: "segredo" })] }));
  assert.doesNotMatch(texto, /segredo/);
  assert.throws(() => linha({ motivo: "Falhou em Violão da Ana" }), /registro_invalido/);
});

test("COMANDO-VOZ-REGISTRO: o grupo separa atendido, parcial, dúvida, recusa, falha e envio sem confirmação", () => {
  for (const [resultado, acoes, grupo] of [
    ["sem_alteracao", ["concluida"], "atendido"], ["consultado", ["concluida"], "atendido"],
    ["negado", ["concluida", "recusada"], "parcial"], ["resultado_desconhecido", ["concluida", "desconhecida"], "desconhecido"],
    ["duvida", ["duvida"], "nao_entendido"], ["contexto_obsoleto", [], "recusado"], ["falha_provedor", [], "falhou"],
  ]) {
    assert.equal(grupoDoComando({ resultado, acoes: acoes.map((item) => ({ resultado: item })) }), grupo, resultado);
  }
});

test("COMANDO-VOZ-INDICIOS: desfazer e repetir apontam só o pedido da mesma pessoa e dentro do prazo", () => {
  const desfazer = (extras) => linha({ acoes: [{ ...acao(), operacao: "desfazer_ajuste", parametros: {} }], ...extras });
  const duvida = (extras) => linha({ resultado: "duvida", etapa_final: "conferencia", acoes: [acao("duvida")], ...extras });
  const indicios = (...registros) => Object.fromEntries(avaliarComandos(registros).map((item) => [item.pedido_id, item.indicios]));
  assert.deepEqual(indicios(linha(), desfazer({ pedido_id: "p2", iniciado_em: em(60) })), { p1: ["desfeito"], p2: [] });
  assert.deepEqual(indicios(linha(), desfazer({ pedido_id: "p2", iniciado_em: em(61) })), { p1: [], p2: [] });
  assert.deepEqual(indicios(linha(), desfazer({ pedido_id: "p2", iniciado_em: em(5), pessoa_id: "bia" })), { p1: [], p2: [] });
  // O pedido que não mudou nada não é o que foi desfeito.
  assert.deepEqual(indicios(linha(), linha({ pedido_id: "p2", iniciado_em: em(10), resultado: "sem_alteracao",
    acoes: [acao("concluida", { motivo: "sem_alteracao" })] }), desfazer({ pedido_id: "p3", iniciado_em: em(20) })), { p1: ["desfeito"], p2: [], p3: [] });
  assert.deepEqual(indicios(duvida(), linha({ pedido_id: "p2", iniciado_em: em(30) })), { p1: ["repetido"], p2: [] });
  assert.deepEqual(indicios(duvida(), linha({ pedido_id: "p2", iniciado_em: em(31) })), { p1: [], p2: [] });
  assert.deepEqual(indicios(duvida({ pessoa_id: undefined }), linha({ pedido_id: "p2", iniciado_em: em(1), pessoa_id: undefined })),
    { p1: [], p2: [] });
});

test("COMANDO-VOZ-RESUMO: soma grupos, motivos, operações, tempos, chamadas e falas sem a palavra", () => {
  const sessao = criarRegistroOperacional({ tipo: "sessao_voz", pedido_id: "s1", iniciado_em: em(0), encerrado_em: em(90),
    evento_id: "culto", resultado: "encerrada", vias: [3], escuta: { limiar: -45 }, contadores: { sem_palavra: 4, pedidos: 2 } });
  const resumo = resumirComandos([linha(), sessao, linha({ pedido_id: "p2", iniciado_em: em(40), resultado: "duvida",
    motivo: "pedido_ambiguo", etapa_final: "conferencia", acoes: [acao("duvida")], tempos_ms: { total: 3000 },
    chamadas: [{ provedor: "jev", resultado: "falha", duracao_ms: 1 }] })]);
  assert.equal(resumo.pedidos, 2);
  assert.deepEqual([resumo.grupos.atendido, resumo.grupos.nao_entendido], [1, 1]);
  assert.deepEqual(resumo.nao_atendidos, { motivos: { pedido_ambiguo: 1 }, etapas: { conferencia: 1 }, regras: {} });
  assert.deepEqual(resumo.operacoes, { ajustar_nivel: { concluida: 1, duvida: 1 } });
  assert.deepEqual(resumo.tempos_ms.total, { pedidos: 2, mediana: 1000, p90: 3000 });
  assert.deepEqual(resumo.chamadas, { total: 2, com_falha: 1, tokens_entrada: 10, tokens_saida: 0, bytes_enviados: 0, custo: { USD: 0.5 } });
  assert.deepEqual(resumo.escutas, { total: 1, contadores: { sem_palavra: 4, pedidos: 2 } });
});
