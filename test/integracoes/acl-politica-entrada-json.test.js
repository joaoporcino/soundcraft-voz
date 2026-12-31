import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { abrirBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { preparar } from "../fixtures/voz-cadastro-cli.js";
import { criarComposicaoOperacoesMesa } from "../../src/aplicacao/operacoes/acesso-operacoes-mesa.js";

test("ACL-ENTRADA: política JSON é configurável, versionada e não altera concessões ou pessoas", async (t) => {
  const { banco, documento } = await preparar(t);
  const inicial = banco.acesso.consultarPoliticaEntradaPadrao();
  assert.deepEqual(inicial, { papel: null, configurada: false, entradas: [], revisao: inicial.revisao });
  const pessoa = banco.pessoas.consultarPessoa("musico");
  const regras = banco.acesso.listar({ papeis: ["tocador"], contexto: "ev-voz" });
  assert.deepEqual(banco.acesso.definirPoliticaEntradaPadrao({ papel: "inexistente", revisao: inicial.revisao }),
    { estado: "recusado", motivo: "papel_invalido" });
  assert.deepEqual(banco.acesso.consultarPoliticaEntradaPadrao(), inicial);
  assert.deepEqual(banco.acesso.definirPoliticaEntradaPadrao({ papel: "tocador", revisao: inicial.revisao }),
    { estado: "alterada", revisao: inicial.revisao + 1 });
  assert.deepEqual(abrirBancoJsonTeste(documento).acesso.consultarPoliticaEntradaPadrao(),
    { papel: "tocador", configurada: true, entradas: [], revisao: inicial.revisao + 1 });
  assert.deepEqual(banco.pessoas.consultarPessoa("musico"), pessoa);
  assert.deepEqual(banco.acesso.listar({ papeis: ["tocador"], contexto: "ev-voz" }), regras);
  assert.deepEqual(banco.acesso.definirPoliticaEntradaPadrao({ papel: "tocador", revisao: inicial.revisao }),
    { estado: "recusado", motivo: "conflito_revisao" });
  assert.deepEqual(banco.acesso.definirPoliticaEntradaPadrao({ papel: "tocador", revisao: inicial.revisao + 1 }),
    { estado: "inalterada", revisao: inicial.revisao + 1 });
  assert.deepEqual(banco.acesso.definirPoliticaEntradaPadrao({ papel: null, revisao: inicial.revisao + 1 }),
    { estado: "alterada", revisao: inicial.revisao + 2 });
  assert.deepEqual(abrirBancoJsonTeste(documento).acesso.consultarPoliticaEntradaPadrao(),
    { papel: null, configurada: true, entradas: [], revisao: inicial.revisao + 2 });
});

test("ACL-ENTRADA: composição usa política configurada e revoga retrato ao mudar evento", async (t) => {
  const { banco } = await preparar(t);
  banco.calendario.encerrar({});
  const { revisao } = banco.acesso.consultarPoliticaEntradaPadrao();
  banco.acesso.definirPoliticaEntradaPadrao({ papel: "administrador", revisao });
  banco.acesso.definirEntradasAdministrativas({ entradas: [{ dispositivo: "Interface USB", api: "ASIO", via: 3 }],
    revisao: banco.acesso.revisaoAtual() });
  const ator = { tipo: "entrada", dispositivo: "Interface USB", api: "ASIO", via: 3, microfone: "mic" };
  const operacoes = criarComposicaoOperacoesMesa({ banco, operador: ator, conferirOrigem: () => true,
    conferirEntrada: () => ({ situacao: "sem_pessoa", revisao: "origem-1" }) });
  const retrato = operacoes.fabricaAcesso.retratar(ator);
  const pedido = { ator, operacao: "gestao_pessoa_listar", alvo: { cadastro: "pessoa" } };
  assert.equal(retrato.permite(pedido), true);
  assert.equal(operacoes.fabricaAcesso(retrato.revisoes).permite(pedido), true);
  banco.calendario.selecionar("ev-voz");
  assert.equal(operacoes.fabricaAcesso(retrato.revisoes).permite(pedido), false);
  banco.calendario.encerrar({});
  assert.equal(operacoes.fabricaAcesso(retrato.revisoes).permite(pedido), false);
});

test("ACL-ENTRADA: inicialização ocorre uma vez e não restaura política desativada", async (t) => {
  const { banco } = await preparar(t);
  const antes = banco.acesso.consultarPoliticaEntradaPadrao();
  assert.equal(banco.acesso.inicializarPoliticaEntradaPadrao({ papel: "administrador" }).estado, "alterada");
  const inicial = banco.acesso.consultarPoliticaEntradaPadrao();
  assert.deepEqual(inicial, { papel: "administrador", configurada: true, entradas: [], revisao: antes.revisao + 1 });
  assert.equal(banco.acesso.inicializarPoliticaEntradaPadrao({ papel: "tocador" }).estado, "inalterada");
  assert.deepEqual(banco.acesso.consultarPoliticaEntradaPadrao(), inicial);
  assert.equal(banco.acesso.definirPoliticaEntradaPadrao({ papel: null, revisao: inicial.revisao }).estado, "alterada");
  const desativada = banco.acesso.consultarPoliticaEntradaPadrao();
  assert.equal(banco.acesso.inicializarPoliticaEntradaPadrao({ papel: "administrador" }).estado, "inalterada");
  assert.deepEqual(banco.acesso.consultarPoliticaEntradaPadrao(), desativada);
});

test("ACL-ENTRADA: papel de entrada escolhida não pode ser excluído e revivido por recriação", async (t) => {
  const { banco, documento } = await preparar(t);
  banco.pessoas.cadastrarPapel({ id: "tecnico", codigo: "tec", nome: "Técnico" });
  const entrada = { dispositivo: "Interface", api: "ASIO", via: 3 };
  const revisao = banco.acesso.revisaoAtual();
  assert.equal(banco.acesso.definirEntradaAdministrativa({ ...entrada, papel: "tecnico", revisao }).estado, "alterada");
  const antes = await readFile(documento, "utf8");
  assert.deepEqual(banco.exclusoes.excluirPapel("tecnico"), { estado: "recusado", motivo: "papel_em_uso_na_entrada" });
  assert.equal(await readFile(documento, "utf8"), antes);
  assert.equal(banco.acesso.removerEntradaAdministrativa({ ...entrada, revisao: banco.acesso.revisaoAtual() }).estado, "alterada");
  assert.equal(banco.exclusoes.excluirPapel("tecnico"), true);
  banco.pessoas.cadastrarPapel({ id: "tecnico", codigo: "tec", nome: "Técnico" });
  assert.deepEqual(banco.acesso.consultarPoliticaEntradaPadrao().entradas, []);
});
