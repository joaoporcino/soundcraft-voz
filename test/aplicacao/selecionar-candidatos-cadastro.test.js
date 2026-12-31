import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { selecionarCandidatosCadastro } from "../../src/aplicacao/casos-de-uso/voz/index.js";
import { criarCatalogoGestaoCadastros } from "../../src/aplicacao/operacoes/catalogo-gestao-cadastros.js";
import { cadastrarPerfis } from "../fixtures/perfis.js";
import {
  atorDaEntradaDoPiloto, criarPermissaoCadastroVoz, listaDeCandidatos,
} from "../../src/composicao/voz-cadastro.js";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";

const OPERACOES = ["pessoa_cadastrar", "equipamento_cadastrar", "vinculo_entrada_definir"];
const REGISTROS = criarCatalogoGestaoCadastros().filter(({ id }) => OPERACOES.includes(id));
const PROJETADAS = REGISTROS.map(({ id }) => ({ id, parametros: id === "vinculo_entrada_definir"
  ? [{ nome: "equipamento", tipo: "referencia", restricoes: { tipo: "modelo.equipamento" } }] : [] }));

function preparar(t) {
  const pasta = mkdtempSync(path.join(os.tmpdir(), "soundcraft-candidatos-voz-"));
  t.after(() => rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const banco = criarBancoJsonTeste(path.join(pasta, "banco.json"));
  banco.pessoas.cadastrarPapel({ id: "musico", codigo: "mus", nome: "Músico" });
  for (const [id, nome] of [["ana", "Ana Lima"], ["davi", "Davi Reis"], ["bia", "Bia Dias"]]) {
    banco.pessoas.cadastrarPessoa({ id, nome });
  }
  for (const [id, dados] of [["mic", { nome: "Microfone", cor: "azul", conexao: "sem_fio" }], ["velho", { nome: "Microfone velho" }]]) {
    banco.equipamentos.cadastrarEquipamento({
      id, tipo: "microfone", ...dados, portas: [{ codigo: "saida", nome: "saida", funcaoAudio: "saida" }],
    });
  }
  banco.equipamentos.inativarEquipamento("velho");
  banco.pessoas.associarOpcaoEquipamento("bia", "mic");
  cadastrarPerfis(banco);
  banco.eventos.criarEvento({ id: "ev", nome: "Evento fictício", participantes: [
    { id: "p-ana", evento: "ev", pessoa: "ana", papeis: ["administrador"] },
    { id: "p-davi", evento: "ev", pessoa: "davi", papeis: ["musico"] },
  ] });
  banco.eventos.registrarUltimoEvento("ev");
  return banco;
}

async function selecionar(banco, pessoa) {
  const permitir = criarPermissaoCadastroVoz({ banco, pessoa });
  const consultados = [];
  const listar = listaDeCandidatos(banco);
  const retrato = permitir.projetar();
  const resultado = await selecionarCandidatosCadastro({ operacoes: PROJETADAS }, {
    permitido: (id) => retrato.permitido(REGISTROS.find((registro) => registro.id === id)),
    campos: () => new Set([
      ...["nome", "id"].filter((campo) => retrato.podeLerCampo("equipamento", campo)),
      ...["ativo", "modelo"].filter((campo) => retrato.podeLerCampo("equipamento", campo)).map((campo) => `equipamento.${campo}`),
      ...(retrato.podeLerCampo("instalacao", "mesa") ? ["instalacao.mesa"] : []),
    ]),
    listar: (tipo, campos) => { consultados.push(tipo); return listar(tipo, campos); },
  });
  return { resultado, consultados };
}

test("VOZ-CADASTROS C2: o ator é a pessoa da via capturada, nunca outra", () => {
  const config = { pessoas: [{ id: "ana", canal_usb: 30 }, { id: "davi" }] };
  assert.equal(atorDaEntradaDoPiloto(config, "ana"), "ana");
  assert.equal(atorDaEntradaDoPiloto(config, "davi"), undefined);
  assert.equal(atorDaEntradaDoPiloto(config, "bia"), undefined);
});

test("VOZ-PORTAS: código autorizado permite seleção sem liberar id do equipamento", async () => {
  const tipo = "modelo.porta_equipamento";
  const operacoes = [{ id: "conectar", parametros: [{ tipo: "referencia", restricoes: { tipo } }] }];
  const campos = new Set(["porta.codigo", "porta.equipamento", "equipamento.nome", "equipamento.ativo", "equipamento.modelo"]);
  let leituras = 0;
  const selecionar = () => selecionarCandidatosCadastro({ operacoes }, {
    permitido: () => true, campos: () => campos,
    listar: () => { leituras += 1; return [{ id: "AUX1", rotulo: "AUX1 Mesa" }]; },
  });
  assert.equal((await selecionar()).cadastros[tipo].length, 1);
  campos.delete("porta.equipamento");
  assert.deepEqual((await selecionar()).cadastros[tipo], []);
  assert.equal(leituras, 1);
});

test("VOZ-CADASTROS C2: a ACL do evento decide operações e candidatos pelos perfis iniciais", async (t) => {
  const banco = preparar(t);
  const administrador = await selecionar(banco, "ana");
  assert.equal(administrador.resultado.estado, "selecionado");
  assert.deepEqual(administrador.resultado.operacoes.map(({ id }) => id), OPERACOES);
  // Só o ativo, sem a mesa, com os campos de identificação autorizados.
  assert.deepEqual(administrador.resultado.cadastros,
    { "modelo.equipamento": [{ id: "mic", rotulo: "Microfone mic" }] });

  for (const pessoa of ["davi", "bia"]) {
    const { resultado, consultados } = await selecionar(banco, pessoa);
    assert.deepEqual(resultado, { estado: "recusado", motivo: "nada_concedido" }, pessoa);
    assert.deepEqual(consultados, []);
  }
});

test("VOZ-CANDIDATOS: sem concessão de campo, erro ou porta ausente não lê candidatos", async () => {
  for (const campos of [() => new Set(), () => { throw new Error("acl indisponível"); }, undefined]) {
    let leituras = 0;
    const resultado = await selecionarCandidatosCadastro({ operacoes: PROJETADAS }, {
      permitido: () => true, campos, listar: () => { leituras += 1; return []; },
    });
    assert.equal(resultado.estado, "selecionado");
    assert.deepEqual(resultado.cadastros, { "modelo.equipamento": [] });
    assert.equal(leituras, 0);
  }
});

test("VOZ-CADASTROS C2: sem evento atual vale o perfil de operador de mesa", async (t) => {
  const banco = preparar(t);
  banco.calendario.encerrar({});
  assert.equal((await selecionar(banco, "davi")).resultado.motivo, "nada_concedido");
  banco.pessoas.associarOpcaoPapel("davi", "administrador");
  const { resultado } = await selecionar(banco, "davi");
  assert.deepEqual(resultado.operacoes.map(({ id }) => id), OPERACOES);
});
