import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { criarAcessoRestauracaoPiloto } from "../../src/composicao/acesso-restauracao-piloto.js";
import { criarComposicaoRegistroPiloto } from "../../src/composicao/registro-piloto.js";
import { criarPilotoVozSimulado } from "../../src/composicao/retorno-simulado.js";
import { criarSessaoRetorno } from "../../src/aplicacao/casos-de-uso/mesa/sessao-retorno.js";
import { criarFabricaAcessoPersistido } from "../../src/aplicacao/operacoes/acesso-local-persistido.js";
import { semearPerfisIniciais } from "../../src/aplicacao/operacoes/perfis-iniciais.js";
import { RESTAURAR_ENVIO_PILOTO, alvoRestauracaoPiloto } from "../../src/dominio/mesa/restauracao-retorno.js";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { TERMINAL } from "../fixtures/terminal.js";

const cli = fileURLToPath(new URL("../../src/interfaces/soundcraft.js", import.meta.url));
const config = {
  mesa: { endereco: "mesa.invalid", biblioteca: "fork-fixado" },
  pessoas: [{ id: "ana", nome: "Ana", aux_retorno: 3 }],
  fontes: [{ canal: 4, nomes: ["Violão"] }],
  travas: { passo: 5, passo_maximo: 10, teto: 70, comandos_por_minuto: 6, duracao_maxima_fala_ms: 8000 },
  registro: { guardar_texto: false },
};
const evento = "ev-1";
const alvo = alvoRestauracaoPiloto(config.mesa.endereco, { canal: 4, aux: 3 });
const concessaoMusico = { papel: "musico", permissao: "nivel_envio_mesa", contexto: evento, escopo: alvo };
const concessaoOperador = { papel: "administrador", permissao: RESTAURAR_ENVIO_PILOTO, contexto: evento, escopo: alvo };
const restaurar = { acao: "restaurar", pessoa: "ana" };
const ajustar = { acao: "ajustar", pessoa: "ana", fonte: 4, nivel: 55 };

function preparar(t) {
  const pasta = mkdtempSync(join(tmpdir(), "soundcraft-restaurar-"));
  const caminhoBanco = join(pasta, "acl.json");
  const arquivo = join(pasta, "historico.jsonl");
  const caminhoConfig = join(pasta, "config.json");
  writeFileSync(caminhoConfig, JSON.stringify(config));
  const banco = criarBancoJsonTeste(caminhoBanco);
  t.after(() => {
    rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  banco.pessoas.cadastrarPapel({ id: "musico", codigo: "mus", nome: "Músico" });
  for (const id of ["ana", "op", "dir"]) banco.pessoas.cadastrarPessoa({ id, nome: id });
  semearPerfisIniciais({ banco, contexto: evento, canais: [], envios: [alvo],
    retornosDosMusicos: [{ papel: "musico", alvos: [alvo] }],
  });
  banco.eventos.criarEvento({ id: evento, nome: `Evento ${evento}`, participantes: [
    { id: "p-ana", evento, pessoa: "ana", papeis: ["musico"] },
    { id: "p-op", evento, pessoa: "op", papeis: ["administrador"] },
    { id: "p-dir", evento, pessoa: "dir", papeis: ["dirigente"] },
  ] });
  banco.eventos.criarEvento({ id: "ev-2", nome: "Evento ev-2", participantes: [] });
  banco.eventos.registrarUltimoEvento(evento);
  const acessoOperador = (terminal = TERMINAL) => criarAcessoRestauracaoPiloto({ banco, terminal });
  return { banco, caminhoBanco, arquivo, caminhoConfig, acessoOperador };
}

test("operador restaura após revogação do músico e o JSONL vincula o pedido original", async (t) => {
  const { banco, arquivo, acessoOperador } = preparar(t);
  const fabricaMusico = criarFabricaAcessoPersistido({
    banco, contextoConfiavel: { ator: "ana", contexto: evento },
    resolverIdentidade: (identidade) => identidade, mapearPermissao: (operacao) => operacao,
  });
  const registro = criarComposicaoRegistroPiloto({ banco, terminal: TERMINAL, caminho: arquivo });
  let escolha = "aumentar_4";
  const piloto = criarPilotoVozSimulado({
    config, nivelSimulado: 50, criarAcessoRestauracao: acessoOperador(),
    autorizarAjuste: ({ pessoa }) => pessoa === "ana" && fabricaMusico().permite({ operacao: "nivel_envio_mesa", alvo }),
    fetchImpl: () => Response.json({ answers: { comando: { type: "choice", choice: escolha } }, model: "jev-latest", usage: {} }),
    gravarHistorico: await registro.iniciarGravacao(),
  });
  const voz = { pessoa: "ana", texto: "pedido fictício", autorizarJev: true, prazoMs: 1000 };
  assert.equal((await piloto.processarFrase(voz)).posterior, 55);
  assert.equal(banco.acesso.revogar(concessaoMusico), true);
  escolha = "desfazer";
  assert.equal((await piloto.processarFrase(voz)).estado, "acesso_negado");
  const resposta = await piloto.restaurar("ana");
  assert.equal(resposta.estado, "aplicado_simulado");
  assert.equal(resposta.posterior, 50);
  assert.equal((await piloto.restaurar("ana")).estado, "sem_ajuste_para_desfazer");
  const { registros } = await registro.consultar({});
  const [original, recusado, recuperado] = registros;
  assert.equal(original.pessoa_id, "ana");
  assert.equal(recusado.pessoa_id, "ana");
  assert.equal(recusado.resultado, "acesso_negado");
  // A restauração é do terminal: não é atribuída a pessoa.
  assert.equal(recuperado.pessoa_id, undefined);
  assert.equal(recuperado.intencao, "restaurar");
  assert.equal(recuperado.pedido_original_id, original.pedido_id);
  assert.equal(resposta.pedido_original_id, original.pedido_id);
});

test("CLI restaura como terminal local, sem operador no ambiente nem concessão", (t) => {
  const { banco, caminhoBanco, caminhoConfig } = preparar(t);
  banco.acesso.revogar(concessaoOperador);
  function simular(operador) {
    const respostas = [ajustar, { ...restaurar, operador: "op" }, restaurar, { acao: "consultar", pessoa: "ana", fonte: 4 }];
    const r = spawnSync(process.execPath, [cli, "simular-sessao", "--config", caminhoConfig, "--nivel-simulado", "50"], {
      input: respostas.map(JSON.stringify).join("\n") + "\n", encoding: "utf8", timeout: 15_000,
      env: { ...process.env, SOUNDCRAFT_BANCO: caminhoBanco, SOUNDCRAFT_OPERADOR: operador, SOUNDCRAFT_REGISTRO: "" },
    });
    assert.ifError(r.error);
    assert.equal(r.status, 1, r.stderr);
    return r.stdout.trim().split("\n").map(JSON.parse);
  }
  for (const valor of ["", "dir"]) {
    const [, forjado, autorizado, leitura] = simular(valor);
    assert.equal(forjado.estado, "comando_invalido");
    assert.equal(autorizado.estado, "aplicado_simulado");
    assert.equal(leitura.nivel, 50);
  }
});

test("restauração sem evento atual recusa por falta de evento, sem aplicar", async (t) => {
  const pasta = mkdtempSync(join(tmpdir(), "soundcraft-restaurar-sem-evento-"));
  t.after(() => rmSync(pasta, { recursive: true, force: true }));
  const banco = criarBancoJsonTeste(join(pasta, "acl.json"));
  const escritas = [];
  const sessao = criarSessaoRetorno({
    config, criarAcessoRestauracao: criarAcessoRestauracaoPiloto({ banco, terminal: TERMINAL }), mesa: {
      geracaoAtual: () => "g1",
      observar: () => ({ estado: "observado", valor: escritas.at(-1) ?? 0.5, revisao: "r" + escritas.length }),
      aplicar({ valor }) { escritas.push(valor); return { estado: "aplicado_simulado", revisao: "r" + escritas.length }; },
    },
  });
  assert.equal((await sessao.executar(ajustar)).posterior, 55);
  assert.equal((await sessao.executar(restaurar)).estado, "aplicado_simulado");
  assert.deepEqual(escritas, [0.55, 0.5]);
});

test("restauração recusa revisão, geração, escopo e revogação antes de aplicar", async (t) => {
  for (const [caso, recusa] of [
    ["revisao", "conflito"], ["geracao", "conflito"], ["escopo", "escopo_negado"], ["troca_de_evento", "acesso_negado"],
  ]) {
    await t.test(caso, async (subteste) => {
      const { banco, acessoOperador } = preparar(subteste);
      let fase = "ajuste";
      let valor = 0.5025;
      let revisao = "r0";
      let geracao = "g1";
      let escritas = 0;
      const sessao = criarSessaoRetorno({
        config, criarAcessoRestauracao: acessoOperador(), mesa: {
          geracaoAtual: () => geracao,
          observar() {
            if (fase === "escopo") return { estado: "escopo_negado" };
            if (fase === "troca_de_evento") banco.eventos.registrarUltimoEvento("ev-2");
            return { estado: "observado", valor, revisao };
          },
          aplicar({ valor: desejado }) {
            escritas += 1;
            valor = desejado;
            revisao = "r" + escritas;
            return { estado: "aplicado_simulado", revisao };
          },
        },
      });
      assert.equal((await sessao.executar(ajustar)).anterior, 50.25);
      fase = caso;
      if (caso === "revisao") revisao = "revisao-externa";
      if (caso === "geracao") geracao = "g2";
      assert.equal((await sessao.executar(restaurar)).estado, recusa);
      assert.equal(escritas, 1);
      assert.equal(valor, 0.55);
    });
  }
});
