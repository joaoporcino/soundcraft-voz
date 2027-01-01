import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as esperar } from "node:timers/promises";
import test from "node:test";
import { createElement as h } from "react";
import { render } from "ink-testing-library";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { focar } from "../fixtures/menu-tui.js";
import { Aplicativo } from "../../src/interfaces/tui/aplicativo.js";
import { criarFachadaPiloto } from "../../src/interfaces/cli-leitura.js";
import { comporPortaTerminal } from "../../src/interfaces/tui-entrada.js";
import { montarPassos } from "../../src/interfaces/tui/primeiro-uso.js";

const REAL = { mesa: "m", nome: "Mesa", rotulo: "Mesa", conexao: { endereco: "192.0.2.10" }, simulada: false };
const VALORES = { transcricao: { python: "python", modelo: "modelo" }, interpretacao: { confiancaMinima: 0.5, limiarSim: 0.7, limiarNao: 0.3, passo: 5 } };
const SERVICO = { ...VALORES, revisao: 1, credencialJev: "presente", origemCredencialJev: "cofre", invalidos: [], faltam: { escutar: [], cadastrar: [] } };
const configuracoes = (conexoes = [REAL], servico = {}) => ({ conexoes, servico: { ...SERVICO, ...servico },
  aviso: { palavra: "mesa", revisao: 0 }, limite: { horas: 3, revisao: 0 } });
const PRONTO = { configuracoes: configuracoes(), pessoas: [{ id: "ana", nome: "Ana Fictícia", ativa: true }],
  entradas: { vinculos: [{ pessoa: "ana", situacao: "disponivel" }] }, administrativas: { entradas: [] },
  acessos: [{ pessoa: "ana", papeis: ["cantor"], regras: 2 }], evento: { origem: "padrao", evento: { id: "evento-padrao" } } };
const passo = (chave, mudancas = {}) => {
  const { situacao, detalhe, tela } = montarPassos({ ...PRONTO, ...mudancas }).find((item) => item.chave === chave);
  return [situacao, detalhe, tela];
};

test("TUI-PRIMEIRO-USO: cada passo diz o que falta e abre a tela que resolve", () => {
  assert.deepEqual(montarPassos(PRONTO).map(({ situacao }) => situacao), [...Array(6).fill("pronto"), "opcional"]);
  const mesa = (...conexoes) => passo("mesa", { configuracoes: configuracoes(conexoes) });
  assert.deepEqual(mesa(), ["falta", "nenhuma mesa cadastrada", "equipamentos"]);
  assert.deepEqual(mesa({ ...REAL, conexao: null }), ["falta", "sem endereço", "configuracao"]);
  assert.equal(mesa(REAL, REAL)[0], "falta");
  assert.deepEqual(mesa({ ...REAL, conexao: { endereco: "127.0.0.1:8080" }, simulada: true }), ["pronto", "simulada: serve ao ensaio", "configuracao"]);
  assert.equal(mesa({ ...REAL, conexao: { endereco: "localhost" }, simulada: true })[0], "falta");
  assert.equal(passo("pessoas", { pessoas: [] })[0], "falta");
  assert.equal(passo("pessoas", { pessoas: [{ id: "ana", ativa: false }] })[0], "falta");
  assert.deepEqual(passo("microfones", { entradas: { vinculos: [] } }), ["falta", "Nenhum microfone definido", "voz"]);
  assert.match(passo("microfones", { entradas: { vinculos: [{ pessoa: "ana", situacao: "ausente" }] } })[1], /^Microfone de Ana Fictícia/);
  const acessos = [{ pessoa: "ana", papeis: [], regras: 0 }, { pessoa: "bia", papeis: ["dirigente"], regras: 3 }];
  // Bia tem permissão e não tem microfone: quem fala é Ana.
  assert.deepEqual(passo("permissoes", { acessos }), ["falta", "ninguém tem perfil", "perfis-pessoas"]);
  assert.deepEqual(passo("permissoes", { acessos, entradas: { vinculos: [] } }).slice(0, 2), ["pronto", "1 de 2 pessoas com permissões"]);
  assert.deepEqual(passo("permissoes", { acessos: [{ pessoa: "ana", papeis: ["novo"], regras: 0 }] }), ["falta", "o perfil não tem permissões", "acessos"]);
  assert.equal(passo("permissoes", { acessos: [], administrativas: { entradas: [{ via: 1 }] } })[0], "pronto");
  const servico = (mudancas) => ({ configuracoes: configuracoes([REAL], mudancas), guardavel: true });
  const semChave = { credencialJev: "ausente", faltam: { escutar: ["python", "credencialJev"], cadastrar: [] } };
  assert.deepEqual(passo("servico", servico(semChave)), ["falta", "Python", "servico-voz"]);
  assert.deepEqual(passo("chave", servico(semChave)), ["falta", "não guardada", "credencial-jev"]);
  assert.match(passo("servico", servico({ invalidos: ["passo"] }))[1], /^corrigir Passo/);
});

test("TUI-PRIMEIRO-USO: o que não foi lido não aparece como pronto nem como falta", () => {
  const nada = { configuracoes: null, pessoas: null, entradas: null, administrativas: null, acessos: null, evento: null };
  assert.deepEqual([...new Set(montarPassos(nada).map(({ situacao }) => situacao))], ["não verificado"]);
  assert.deepEqual([...new Set(montarPassos({}).map(({ situacao }) => situacao))], ["consultando…"]);
  assert.equal(passo("microfones", { entradas: { vinculos: [{ pessoa: "ana", situacao: "nao_verificado" }] } })[0], "não verificado");
  assert.equal(passo("microfones", { entradas: { vinculos: [] }, administrativas: null })[0], "não verificado");
  assert.equal(passo("chave", { configuracoes: configuracoes([REAL], { credencialJev: "indisponivel" }) })[0], "não verificado");
});

const CATALOGO = [...criarFachadaPiloto().listar("tui")];
const LEITURAS = ["pessoa_listar", "evento_atual", "instalacao_configuracoes_consultar", "entrada_computador_consultar",
  "entrada_administrativa_consultar", "pessoa_consultar", "acl_consultar"];
function respostasProntas() {
  return {
    pessoa_listar: { estado: "lido", pessoas: PRONTO.pessoas },
    evento_atual: { estado: "recuperado", ...PRONTO.evento },
    instalacao_configuracoes_consultar: { estado: "lido", configuracoes: configuracoes() },
    entrada_computador_consultar: { estado: "lido", revisao: 1, dispositivos: [], ...PRONTO.entradas },
    entrada_administrativa_consultar: { estado: "lido", entradas: [] },
    pessoa_consultar: { estado: "lido", pessoa: { id: "ana", nome: "Ana Fictícia", papeis: ["cantor"], equipamentos: [] } },
    acl_consultar: { estado: "consultado", revisao: 1, regras: [{ permissao: "nivel_canal_mesa" }] },
  };
}

async function abrir(t, respostas, { colunas = 80, linhas = 24, entrar = true, porta: pronta } = {}) {
  const pedidos = [];
  const porta = pronta ?? { listar: () => CATALOGO,
    async despachar(id, parametros) { pedidos.push([id, parametros]); return respostas[id]; } };
  const app = render(h(Aplicativo, { porta, cor: false }));
  t.after(() => app.unmount());
  for (const [nome, value] of [["columns", colunas], ["rows", linhas]]) Object.defineProperty(app.stdout, nome, { value, configurable: true });
  app.stdout.emit("resize");
  const c = { stdin: app.stdin, tela: () => app.lastFrame() ?? "", pedidos,
    async ver(padrao) {
      for (let i = 0; i < 200 && !padrao.test(c.tela()); i += 1) await esperar(10);
      assert.match(c.tela(), padrao);
    } };
  await c.ver(/INÍCIO/);
  await esperar(50);
  if (entrar) {
    await focar(c, "   Primeiro uso");
    app.stdin.write("\r");
    await c.ver(/passos prontos/);
  }
  return c;
}

test("TUI-PRIMEIRO-USO: o início avisa que há passos por fazer só com o que já leu", async (t) => {
  const respostas = respostasProntas();
  const pronto = await abrir(t, respostas, { entrar: false });
  assert.match(pronto.tela(), /Primeiro uso\s/);
  assert.doesNotMatch(pronto.tela(), /por fazer/);
  const falta = await abrir(t, { ...respostas, pessoa_listar: { estado: "lido", pessoas: [] } }, { entrar: false });
  assert.match(falta.tela(), /Primeiro uso: há passos por fazer/);
  const negado = await abrir(t, { ...respostas, pessoa_listar: { estado: "negado" }, instalacao_configuracoes_consultar: { estado: "negado" } }, { entrar: false });
  assert.doesNotMatch(negado.tela(), /por fazer/);
  assert.ok(!falta.pedidos.some(([id]) => id === "entrada_computador_consultar"), "o início não procura dispositivos");
});

test("TUI-PRIMEIRO-USO: o foco vai ao primeiro passo que falta, Enter abre a tela e a volta confere de novo", async (t) => {
  const respostas = respostasProntas();
  respostas.instalacao_configuracoes_consultar = { estado: "lido", configuracoes: configuracoes([{ ...REAL, conexao: null }]) };
  respostas.acl_consultar = { estado: "consultado", revisao: 1, regras: [] };
  const c = await abrir(t, respostas);
  await c.ver(/4 de 6 passos prontos/);
  await c.ver(/> 1\. Mesa e endereço\s+falta\s+sem endereço/);
  await c.ver(/4\. Permissões\s+falta\s+o perfil não tem permissões/);
  assert.deepEqual(c.pedidos.filter(([id]) => id === "acl_consultar").map(([, { papel }]) => papel), ["cantor"]);
  c.stdin.write("\r");
  await c.ver(/CONFIGURAÇÕES DA INSTALAÇÃO/);
  respostas.instalacao_configuracoes_consultar = { estado: "lido", configuracoes: configuracoes() };
  await esperar(50);
  c.stdin.write("\x1b");
  await c.ver(/5 de 6 passos prontos/);
  assert.match(c.tela(), /> 1\. Mesa e endereço\s+pronto/);
  respostas.acl_consultar = { estado: "consultado", revisao: 2, regras: [{ permissao: "nivel_canal_mesa" }] };
  c.stdin.write("r");
  await c.ver(/6 de 6 passos prontos\. Já dá para experimentar\./);
  assert.ok(c.pedidos.every(([id]) => LEITURAS.includes(id)), "só consultas");
});

test("TUI-PRIMEIRO-USO: com tudo pronto o foco vai a experimentar, e a tela cabe nos tamanhos aceitos", async (t) => {
  for (const [colunas, linhas] of [[80, 24], [60, 18], [40, 12]]) {
    const c = await abrir(t, respostasProntas(), { colunas, linhas });
    await c.ver(/> 8\. Experimen/);
    assert.ok(c.tela().split("\n").length <= linhas, `${colunas}x${linhas}:\n${c.tela()}`);
    assert.ok(c.tela().split("\n").every((linha) => linha.length <= colunas), c.tela());
  }
});

test("TUI-PRIMEIRO-USO: consulta que falha ou é negada não conta como pronta", async (t) => {
  const c = await abrir(t, { ...respostasProntas(), pessoa_consultar: { estado: "negado" }, entrada_computador_consultar: { estado: "falha" } });
  await c.ver(/4 de 6 passos prontos/);
  await c.ver(/3\. Microfones\s+não verificado[\s\S]*4\. Permissões\s+não verificado/);
  assert.doesNotMatch(c.tela(), /experimentar\./);
});

test("TUI-PRIMEIRO-USO: com as operações reais, a pessoa e o perfil gravados mudam os passos", async (t) => {
  const pasta = mkdtempSync(path.join(os.tmpdir(), "soundcraft-primeiro-uso-"));
  t.after(() => rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = path.join(pasta, "banco.json");
  const banco = criarBancoJsonTeste(arquivo);
  const segredos = { consultar: () => ({ estado: "ausente" }), ler: () => undefined };
  const composta = comporPortaTerminal({ ambiente: { SOUNDCRAFT_BANCO: arquivo }, segredos, iniciarObservacaoPatch: () => ({ encerrar() {} }) });
  t.after(() => composta.encerrar());
  // A lista de dispositivos é a única leitura trocada: a real depende do computador.
  const porta = { ...composta.porta, despachar: (id, ...resto) => (id === "entrada_computador_consultar"
    ? Promise.resolve({ estado: "lido", vinculos: [] }) : composta.porta.despachar(id, ...resto)) };
  const c = await abrir(t, {}, { porta });
  await c.ver(/2\. Pessoas\s+falta\s+nenhuma cadastrada/);
  await c.ver(/4\. Permissões\s+falta\s+ninguém tem perfil/);
  assert.match(c.tela(), /5\. Serviço de voz\s+falta[\s\S]*7\. Evento\s+opcional/);
  banco.pessoas.cadastrarPapel({ id: "dirigente", codigo: "dirigente", nome: "Dirigente" });
  banco.pessoas.cadastrarPessoa({ id: "ana", nome: "Ana Fictícia", papeis: ["dirigente"], equipamentos: [] });
  c.stdin.write("r");
  await c.ver(/2\. Pessoas\s+pronto\s+1 pessoa/);
  await c.ver(/4\. Permissões\s+pronto\s+1 de 1 pessoa com permissões/);
});
