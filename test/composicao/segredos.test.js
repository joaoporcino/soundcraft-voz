import test from "node:test";
import assert from "node:assert/strict";
import { criarCofreWindows } from "../../src/integracoes/adapters/cofre-windows.js";
import { segredosDoExecutavel } from "../../src/composicao/segredos.js";
import { criarComposicaoTerminal } from "../../src/composicao/terminal.js";
import { criarFronteiraTui } from "../../src/interfaces/tui/fronteira.js";

test("a composição de teste não abre o cofre sem injeção e recusa identidade copiada", () => {
  const criarCofre = () => assert.fail("abriu o cofre");
  assert.equal(segredosDoExecutavel(criarCofre), undefined);
  const ambiente = { TYPESAFE_API_KEY: "ficticia" };
  const { contexto } = criarComposicaoTerminal({ ambiente });
  assert.deepEqual(contexto.consultarCredencialJev(), { credencialJev: "presente", origemCredencialJev: "ambiente" });
  assert.equal(contexto.guardarCredencialJev(contexto.terminal, "ficticia"), "cofre_indisponivel");
  assert.equal(contexto.migrarCredencialJev(contexto.terminal), "cofre_indisponivel");

  const porta = criarFronteiraTui({ contexto: {
    ...contexto, terminal: { ...contexto.terminal },
  } });
  assert.equal(porta.guardarCredencialJev("ficticia"), "acesso_negado");
  assert.equal(porta.migrarCredencialJev(), "acesso_negado");
});

test("o adapter isola entradas por provedor e o cofre prevalece até a remoção", () => {
  const entradas = new Map();
  class Entry {
    constructor(servico, nome) {
      assert.equal(servico, "soundcraft");
      this.nome = nome;
    }
    getPassword() { return entradas.get(this.nome) ?? null; }
    setPassword(valor) { entradas.set(this.nome, valor); }
    deleteCredential() { return entradas.delete(this.nome); }
  }
  const segredos = criarCofreWindows({ plataforma: "win32", Entry });
  const ambiente = { get TYPESAFE_API_KEY() { throw new Error("leu a variável"); } };
  const { contexto } = criarComposicaoTerminal({ ambiente, segredos });
  assert.equal(segredos.ler("jev"), null);
  assert.equal(contexto.consultarCredencialJev().origemCredencialJev, "ambiente");
  segredos.gravar("outro", "outra");
  assert.equal(contexto.guardarCredencialJev(contexto.terminal, "  "), "chave_invalida");
  assert.equal(segredos.presente("jev"), false);
  assert.equal(contexto.guardarCredencialJev(contexto.terminal, "ficticia"), "salvo");
  assert.equal(contexto.migrarCredencialJev(contexto.terminal), "origem_alterada");
  assert.deepEqual(contexto.consultarCredencialJev(), { credencialJev: "presente", origemCredencialJev: "cofre" });
  assert.equal(segredos.ler("jev"), "ficticia");
  assert.equal(segredos.remover("jev"), true);
  assert.equal(segredos.remover("jev"), false);
  assert.equal(segredos.ler("outro"), "outra");
  assert.equal(contexto.consultarCredencialJev().origemCredencialJev, "ambiente");
});

test("cofre inacessível impede fallback e oculta a mensagem do driver", () => {
  const chamadas = [];
  class Entry {
    getPassword() { throw new Error("ficticia"); }
    setPassword() { chamadas.push("gravar"); throw new Error("ficticia"); }
  }
  const segredos = criarCofreWindows({ plataforma: "win32", Entry });
  const { contexto } = criarComposicaoTerminal({ ambiente: { TYPESAFE_API_KEY: "ficticia" }, segredos });
  assert.equal(contexto.migrarCredencialJev(contexto.terminal), "cofre_indisponivel");
  assert.throws(() => segredos.ler("jev"), { message: "cofre_indisponivel" });
  assert.deepEqual(contexto.consultarCredencialJev(), { credencialJev: "indisponivel", origemCredencialJev: null });
  assert.equal(contexto.guardarCredencialJev(contexto.terminal, "ficticia"), "cofre_indisponivel");
  assert.deepEqual(chamadas, ["gravar"]);
  for (const presente of [() => false, () => { throw new Error("ficticia"); }]) {
    const gravacoes = [];
    const segredos = { gravar: (...args) => gravacoes.push(args), presente };
    const { contexto } = criarComposicaoTerminal({ ambiente: {}, segredos });
    assert.equal(contexto.guardarCredencialJev(contexto.terminal, "ficticia"), "confirmacao_incerta");
    assert.deepEqual(gravacoes, [["jev", "ficticia"]]);
  }
});
