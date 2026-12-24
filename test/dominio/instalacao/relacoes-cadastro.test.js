import test from "node:test";
import assert from "node:assert/strict";
import { campoInvalidoCadastroInstalacao } from "../../../src/dominio/instalacao/cadastro-instalacao.js";
import { criarCadastrosLocais } from "../../../src/dominio/instalacao/cadastros-locais.js";
import { EXCECOES_RELACAO, RELACOES, vinculosDoRegistro } from "../../../src/dominio/instalacao/relacoes-cadastro.js";

const EM = "2026-12-24T12:00:00.000Z";

/**
 * Documento de referência com todos os campos que guardam ID de outro cadastro. Campo novo do cadastro entra
 * aqui e na tabela de relações; o teste de coleções falha quando surge uma coleção que o documento não cobre.
 */
function documento() {
  const cadastros = {
    ...criarCadastrosLocais(),
    pessoas: [{ id: "#pessoa", nome: "Pessoa", papeis: ["#papel"], equipamentos: ["#mic"] },
      { id: "#fora", nome: "Fora", papeis: [], equipamentos: [] }],
    papeis: [{ id: "#papel", codigo: "p", nome: "Papel" }],
    equipes: [{ id: "#equipe", codigo: "e", nome: "Equipe", integrantes: [{ pessoa: "#pessoa", papeis: ["#papel"] }] }],
    eventos: [{ id: "#evento", nome: "Evento", revisao: { encarnacao: 1, contador: 0 },
      participantes: [{ id: "#participante", evento: "#evento", pessoa: "#pessoa", papeis: ["#papel"] }],
      etapas: [{ id: "#etapa", evento: "#evento", nome: "Etapa", acesso: "liberado" }],
      usosEquipamento: [{ id: "#uso", evento: "#evento", equipamento: "#mic", participante: "#participante", canal: 2 }] }],
    pessoasInativas: ["#fora"], equipamentosInativos: ["#velho"], ultimoEvento: "#evento", ultimaEncarnacao: 1,
    ocorrencias: [{ id: "data-1", evento: "#evento", inicio: "2026-12-27T18:00", fim: "2026-12-27T20:00",
      vigenteDesde: EM, revisao: 1 }],
    selecaoEvento: { evento: "#evento", selecionadoEm: EM, ultimoPedidoEm: EM },
    etapaAtual: { evento: "#evento", etapa: "#etapa", desde: EM },
    trocasEvento: { observado: { origem: "manual", evento: "#evento", em: EM }, pendentes: [{ id: "troca-1",
      anterior: { origem: "manual", evento: "#evento" }, novo: { origem: "ocorrencia", evento: "#evento" },
      causa: "selecao", efetivo_em: EM, percebido_em: EM }] },
    acl: { revisao: 1, regras: [{ papel: "#papel", permissao: "mute_envio_mesa", contexto: "#evento",
      escopo: { mesa: "#mesa", canal: "ch.0", saida: "aux.0" } }] },
    conexoesMesa: [{ mesa: "#mesa", endereco: "127.0.0.1", adapter: "fork-fixado", revisao: 1 }],
    patchesMesa: [{ mesa: "#mesa", revisao: 1, rotas: [] }],
    vinculosEntradaComputador: [{ pessoa: "#pessoa", dispositivo: "Interface", api: "ASIO", via: 1 }],
  };
  return {
    formato: "soundcraft.cadastro_instalacao.v1", estado: "levantamento",
    mesa: { id: "#mesa", tipo: "mesa_digital", marca: "A", modelo: "B",
      portas: [{ id: "in-1", tipo: "entrada" }], saidasLogicas: [] },
    equipamentos: [
      { id: "#mic", tipo: "microfone", nome: "Mic", portas: [{ id: "xlr" }] },
      { id: "#velho", tipo: "microfone", nome: "Velho", portas: [{ id: "xlr" }] },
      { id: "#medusa", tipo: "medusa", nome: "Medusa", portas: [{ id: "p" }, { id: "m" }],
        vias: [{ numero: 1, pontoPalco: "p", pontoLadoMesa: "m" }] },
    ],
    conexoesPortas: [{ extremidadeA: { equipamento: "#mic", porta: "xlr" },
      extremidadeB: { equipamento: "#medusa", porta: "p" } }],
    fontesNoMixer: [{ equipamento: "#mic", porta: "xlr", entradaFisica: 1, canaisMesaInformados: [1] }],
    retornosDeOuvido: [{ medusa: "#medusa", via: 1, saidaLogicaMesa: null, portaFisicaMesa: null }],
    musicos: [{ id: "musico", nome: "Músico" }],
    escolhasRetorno: [{ musico: "musico", equipamento: "#mic", medusa: "#medusa", via: 1 }],
    cadastros,
  };
}

const IDS = new Set(["#pessoa", "#fora", "#papel", "#equipe", "#evento", "#mic", "#velho", "#medusa", "#mesa",
  "#participante", "#etapa"]);

/** Caminhos, com listas como `[]`, em que aparece o ID de outro cadastro; o `id` do próprio registro não conta. */
function camposDeReferencia(valor, caminho = "", achados = new Set()) {
  if (Array.isArray(valor)) for (const item of valor) camposDeReferencia(item, `${caminho}[]`, achados);
  else if (valor !== null && typeof valor === "object") {
    for (const [chave, item] of Object.entries(valor)) {
      if (chave !== "id") camposDeReferencia(item, caminho ? `${caminho}.${chave}` : chave, achados);
    }
  } else if (IDS.has(valor)) achados.add(caminho);
  return achados;
}

test("o documento de referência é válido e cobre todas as coleções do cadastro", () => {
  const dados = documento();
  assert.equal(campoInvalidoCadastroInstalacao(dados), null);
  for (const chave of Object.keys(criarCadastrosLocais())) assert.ok(chave in dados.cadastros, chave);
  for (const [chave, valor] of Object.entries(dados.cadastros)) {
    if (Array.isArray(valor)) assert.ok(valor.length, `coleção sem exemplo: ${chave}`);
  }
});

test("todo campo que guarda ID de outro cadastro está na tabela de relações ou em exceção com motivo", () => {
  const usados = camposDeReferencia(documento());
  const declarados = RELACOES.flatMap(({ campos }) => campos);
  const excecoes = Object.keys(EXCECOES_RELACAO);
  assert.deepEqual([...usados].filter((campo) => !declarados.includes(campo) && !excecoes.includes(campo)), []);
  assert.deepEqual([...declarados, ...excecoes].filter((campo) => !usados.has(campo)), []);
  assert.deepEqual(declarados.filter((campo) => excecoes.includes(campo)), []);
  assert.ok(Object.values(EXCECOES_RELACAO).every((motivo) => motivo.trim().length > 10));
});

test("cada relação declara os dois lados e é lida nos dois sentidos pela mesma função", () => {
  const dados = documento();
  const retrato = { mesa: dados.mesa.id, equipamentos: [dados.mesa, ...dados.equipamentos],
    conexoesPortas: dados.conexoesPortas, fontesNoMixer: dados.fontesNoMixer, cadastros: dados.cadastros };
  for (const definicao of RELACOES) {
    assert.equal(definicao.lados.length, 2, definicao.id);
    for (const { tipo, chave, rotulo, edicao } of definicao.lados) {
      assert.ok(tipo && chave && rotulo, definicao.id);
      assert.ok(["seletor", "formulario", "leitura"].includes(edicao), definicao.id);
    }
    const [primeiro] = definicao.pares(retrato);
    assert.ok(primeiro, `relação sem exemplo: ${definicao.id}`);
    for (const [indice, origem, destino] of [[0, primeiro.a, primeiro.b], [1, primeiro.b, primeiro.a]]) {
      const secao = vinculosDoRegistro(retrato, definicao.lados[indice].tipo, origem)
        .find(({ relacao, lado }) => relacao === definicao.id && lado.chave === definicao.lados[indice].chave);
      assert.ok(secao.vinculos.some(({ id }) => id === destino), `${definicao.id} lado ${indice}`);
    }
  }
});
