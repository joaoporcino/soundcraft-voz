import test from "node:test";
import assert from "node:assert/strict";
import { campoInvalidoCadastroInstalacao } from "../../../src/dominio/instalacao/cadastro-instalacao.js";
import { criarCadastrosLocais } from "../../../src/dominio/instalacao/cadastros-locais.js";
import {
  EMBUTIDAS, EXCECOES_RELACAO, IDENTIDADE, linkDoCadastro, RELACOES, vinculosDoRegistro,
} from "../../../src/dominio/instalacao/relacoes-cadastro.js";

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
    papeis: [{ id: "#papel", codigo: "p", nome: "Papel" }, { id: "#perfil", codigo: "f", nome: "Perfil" }],
    equipes: [{ id: "#equipe", codigo: "e", nome: "Equipe", integrantes: [{ pessoa: "#pessoa", papeis: ["#papel"] }] }],
    eventos: [{ id: "#evento", nome: "Evento", revisao: { encarnacao: 1, contador: 0 },
      participantes: [{ id: "#participante", evento: "#evento", pessoa: "#pessoa", papeis: ["#papel"], retornoDigital: 1 }],
      etapas: [{ id: "#etapa", evento: "#evento", nome: "Etapa",
        perfis: [{ papel: "#papel", perfil: "#perfil" }, { pessoa: "#pessoa", perfil: "#perfil" }],
        configuracoes: [{ posicao: 1, mesa: "#mesa", tipo: "cue", show: "Culto", nome: "Abertura" }] }],
      usosEquipamento: [{ id: "#uso", evento: "#evento", equipamento: "#mic", participante: "#participante", canal: 2 }] }],
    pessoasInativas: ["#fora"], equipamentosInativos: ["#velho"], ultimoEvento: "#evento", ultimaEncarnacao: 1,
    ocorrencias: [{ id: "data-1", evento: "#evento", inicio: "2026-12-27T18:00", fim: "2026-12-27T20:00",
      vigenteDesde: EM, revisao: 1 }],
    selecaoEvento: { evento: "#evento", ocorrencia: "data-1", selecionadoEm: EM, ultimoPedidoEm: EM },
    sessaoServico: { iniciadaEm: EM },
    limiteInatividadeEventoSemData: { horas: 3, revisao: 1 },
    palavraDeAviso: { texto: "mesa de som", fim: "fim do pedido", revisao: 1 },
    revisaoOrigemEvento: 1,
    etapaAtual: { evento: "#evento", etapa: "#etapa", desde: EM },
    trocasEvento: { observado: { origem: "manual", evento: "#evento", em: EM }, pendentes: [{ id: "troca-1",
      anterior: { origem: "manual", evento: "#evento" }, novo: { origem: "ocorrencia", evento: "#evento" },
      causa: "selecao", efetivo_em: EM, percebido_em: EM }] },
    acl: { revisao: 1, politicaEntradaPadrao: "#papel",
      entradasAdministrativas: [{ dispositivo: "Interface", api: "ASIO", via: 1 }],
      regras: [{ papel: "#papel", permissao: "mute_envio_mesa", contexto: "#evento",
      escopo: { mesa: "#mesa", canal: "ch.0", saida: "aux.0" } }] },
    conexoesMesa: [{ mesa: "#mesa", endereco: "127.0.0.1", adapter: "fork-fixado", revisao: 1 }],
    patchesMesa: [{ mesa: "#mesa", revisao: 1, rotas: [{ tipo: "entrada", destino: 1, origem: 1 }] }],
    revisaoEntradasComputador: 1,
    vinculosEntradaComputador: [{ pessoa: "#pessoa", dispositivo: "Interface", api: "ASIO", via: 1, canalMesa: 2 }],
    entradaUsbMesa: { mesa: "#mesa", dispositivo: "USB da mesa", api: "ASIO" },
    servicoVoz: { revisao: 1, transcricao: { adapter: "parakeet-local", python: "python", modelo: "modelo" },
      interpretacao: { adapter: "jev", confiancaMinima: 0.5, maximoAcoes: 3, limiarSim: 0.8, limiarNao: 0.2, passo: 5 },
      limites: { nivelMaster: 75, passoMaster: 5, nivelAuxiliares: 70, passoAuxiliares: 10, excecoesAuxiliares: "3=80/15",
        atrasoMaximoS: 15, duracaoMaximaS: 120, silencioMaximoS: 20 } },
    registroVoz: { escolhas: { resultado: true, frase: true, contexto: false, acompanhar: true, revisao: 1 },
      consentimentos: [{ pessoa: "#pessoa", modos: ["texto"], registradoEm: EM, registradoPor: "terminal_local" }] },
  };
  return {
    formato: "soundcraft.cadastro_instalacao.v1", estado: "levantamento", revisaoVinculos: 1,
    referencias: {}, pendencias: [{ assunto: "Palco", confirmar: "Posição do microfone" }],
    mesa: { id: "#mesa", tipo: "mesa_digital", marca: "A", modelo: "B",
      portas: [{ id: "in-1", tipo: "entrada" }], saidasLogicas: [{ id: "aux-1", tipo: "auxiliar" }] },
    equipamentos: [
      { id: "#mic", tipo: "microfone", nome: "Mic", portas: [{ id: "xlr" }], vias: [] },
      { id: "#velho", tipo: "microfone", nome: "Velho", portas: [{ id: "xlr" }], vias: [] },
      { id: "#medusa", tipo: "medusa", nome: "Medusa", portas: [{ id: "p" }, { id: "m" }],
        vias: [{ numero: 1, pontoPalco: "p", pontoLadoMesa: "m" }] },
    ],
    conexoesPortas: [{ sentidoSinal: "A_para_B", extremidadeA: { equipamento: "#mic", porta: "xlr" },
      extremidadeB: { equipamento: "#medusa", porta: "p" } }],
    fontesNoMixer: [{ equipamento: "#mic", porta: "xlr", entradaFisica: 1, canaisMesaInformados: [1] }],
    retornosNoMixer: [{ equipamento: "#mic", auxiliares: [3] }],
    retornosDeOuvido: [{ medusa: "#medusa", via: 1, saidaLogicaMesa: null, portaFisicaMesa: null }],
    musicos: [{ id: "musico", nome: "Músico", papeis: ["#papel"], equipamentos: ["#mic"] }],
    escolhasRetorno: [{ musico: "musico", equipamento: "#mic", medusa: "#medusa", via: 1 }],
    cadastros,
  };
}

const IDS = new Set(["#pessoa", "#fora", "#papel", "#perfil", "#equipe", "#evento", "#mic", "#velho", "#medusa", "#mesa",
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

const AUSENTES_SEM_ID = {
  "mesa.vias": "lista de vias internas da medusa, ausente na mesa",
  "cadastros.ocorrencias[].encerradaEm": "data e hora de encerramento",
  "cadastros.acl.inicializada": "marca de que as regras iniciais já foram gravadas",
  "cadastros.revisaoEventoPadrao": "contadores de revisão do evento padrão vazio",
  "cadastros.registroVoz.consentimentos[].revogadoEm": "data da revogação, ausente no consentimento vigente",
  "cadastros.servicoVoz.interpretacao.python": "programa da transcrição, guardado na outra parte da configuração",
  "cadastros.servicoVoz.interpretacao.modelo": "pasta do modelo da transcrição, guardada na outra parte da configuração",
};

/** Cada perfil da etapa é de um papel ou de uma pessoa: o outro campo fica ausente no item. */
const ALTERNATIVOS = ["cadastros.eventos[].etapas[].perfis[].papel", "cadastros.eventos[].etapas[].perfis[].pessoa"];

function caminhoDoCampo(caminho, chave) {
  return caminho ? `${caminho}.${chave}` : chave;
}

function observarLeituras(valor, ausentes, caminho = "") {
  if (Array.isArray(valor)) return valor.map((item) => observarLeituras(item, ausentes, `${caminho}[]`));
  if (valor === null || typeof valor !== "object") return valor;
  const campos = Object.fromEntries(Object.entries(valor).map(([chave, item]) => {
    const campo = caminhoDoCampo(caminho, chave);
    return [chave, observarLeituras(item, ausentes, campo)];
  }));
  return new Proxy(campos, {
    get(alvo, chave) {
      const item = alvo[chave];
      if (item === undefined && typeof chave === "string") ausentes.add(caminhoDoCampo(caminho, chave));
      return item;
    },
  });
}

/** Listas do documento que não têm item em nenhum registro: os campos delas não seriam vistos. */
function listasSemItem(valor, caminho = "", tamanhos = new Map()) {
  if (valor === null || typeof valor !== "object") return tamanhos;
  if (Array.isArray(valor)) tamanhos.set(caminho, (tamanhos.get(caminho) ?? 0) + valor.length);
  for (const [chave, item] of Object.entries(valor)) {
    listasSemItem(item, Array.isArray(valor) ? `${caminho}[]` : caminhoDoCampo(caminho, chave), tamanhos);
  }
  return tamanhos;
}

test("o documento de referência é válido e cobre todas as coleções do cadastro", () => {
  const dados = documento();
  const ausentes = new Set();
  assert.equal(campoInvalidoCadastroInstalacao(observarLeituras(dados, ausentes)), null);
  assert.deepEqual(ausentes, new Set([...Object.keys(AUSENTES_SEM_ID), ...ALTERNATIVOS]));
  assert.ok(Object.values(AUSENTES_SEM_ID).every((motivo) => motivo.trim()));
  assert.deepEqual([...listasSemItem(dados)].filter(([, tamanho]) => !tamanho).map(([caminho]) => caminho), []);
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
    conexoesPortas: dados.conexoesPortas, fontesNoMixer: dados.fontesNoMixer,
    retornosNoMixer: dados.retornosNoMixer, cadastros: dados.cadastros };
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

test("cada relação e coleção embutida declara tipo, multiplicidade e colunas sobre identidades conhecidas", () => {
  for (const definicao of [...RELACOES, ...EMBUTIDAS]) {
    assert.ok(["referencia", "embutida"].includes(definicao.tipo), definicao.id);
    for (const { referencia, chave, rotulo } of definicao.colunas) {
      assert.ok(chave && rotulo && (referencia === undefined || referencia in IDENTIDADE), definicao.id);
    }
  }
  for (const { id, lados, tipo } of RELACOES) {
    assert.ok(lados.every((lado) => lado.tipo in IDENTIDADE && typeof lado.multipla === "boolean"), id);
    if (tipo === "embutida") assert.equal(lados.filter((lado) => lado.dono).length, 1, id);
  }
  assert.ok(EMBUTIDAS.every(({ pai, multipla }) => pai in IDENTIDADE && typeof multipla === "boolean"));
});

test("o link usa a identidade e só recorre a cor, modelo e ID quando há homônimo", () => {
  const mic = (id, extras) => ({ id, nome: "Mic", tipo: "microfone", ...extras });
  const retrato = { equipamentos: [mic("a", { cor: "azul" }), mic("b", { cor: "preto", modelo: "X" }), mic("c"),
    mic("d"), { id: "e", nome: "Baixo" }], cadastros: { equipamentosInativos: ["c"] } };
  assert.deepEqual(["a", "b", "c", "d", "e"].map((id) => linkDoCadastro(retrato, "equipamento", id).rotulo),
    ["Mic (azul)", "Mic (preto, X)", "Mic · c", "Mic · d", "Baixo"]);
  assert.equal(linkDoCadastro(retrato, "equipamento", "c").ativo, false);
});

test('via aceita pontas neutras e recusa mistura com o formato legado ou conector inválido', () => {
  const cadastro = (via, conector) => ({
    formato: "soundcraft.cadastro_instalacao.v1", estado: "levantamento",
    mesa: { id: "mesa", tipo: "mesa", marca: "m", modelo: "n", portas: [], saidasLogicas: [] },
    equipamentos: [{ id: "medusa", nome: "Medusa", tipo: "medusa", vias: [via],
      portas: [{ id: "a", ...(conector ? { conector } : {}) }, { id: "b" }] }],
  });
  const neutra = { numero: 1, extremidadeA: "a", extremidadeB: "b" };
  const valido = campoInvalidoCadastroInstalacao(cadastro(neutra, { tipo: "XLR", genero: "macho" }));
  assert.notEqual(valido, "equipamentos");
  assert.equal(campoInvalidoCadastroInstalacao(cadastro({ ...neutra, pontoPalco: "a" })), "equipamentos");
  assert.equal(campoInvalidoCadastroInstalacao(cadastro({ ...neutra, extremidadeB: "a" })), "equipamentos");
  assert.equal(campoInvalidoCadastroInstalacao(cadastro(neutra, { tipo: "XLR" })), "equipamentos");
});
