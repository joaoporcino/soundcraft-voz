import assert from "node:assert/strict";
import { readdirSync, readFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { criarFachadaOperacoes } from "../../src/interfaces/dispatch-operacoes.js";
import { ehTerminalLocal } from "../../src/aplicacao/casos-de-uso/acesso/index.js";
import { contextoOperadorPiloto } from "../../src/aplicacao/catalogo-operacoes-piloto.js";
import { criarComposicaoContextoAcl } from "../../src/aplicacao/composicao-contexto-acl.js";
import { criarComposicaoOperacoesMesa } from "../../src/aplicacao/composicao-operacoes-mesa.js";
import { criarOperacoesComuns } from "../../src/aplicacao/composicao-terminal.js";
import { criarLacoVozPiloto } from "../../src/aplicacao/composicao-teste-voz-piloto.js";
import { semearPerfisIniciais } from "../../src/aplicacao/perfis-iniciais.js";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { TERMINAL } from "../fixtures/terminal.js";

const RAIZ = fileURLToPath(new URL("../../src", import.meta.url));
const MESA = "mesa-ficticia";

function preparar(t) {
  const pasta = mkdtempSync(path.join(os.tmpdir(), "soundcraft-terminal-"));
  t.after(() => rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = path.join(pasta, "banco.json");
  const banco = criarBancoJsonTeste(arquivo);
  banco.pessoas.cadastrarPessoa({ id: "bia", nome: "Bia Fictícia" });
  banco.pessoas.cadastrarPapel({ id: "musico", codigo: "mus", nome: "Músico" });
  banco.equipamentos.cadastrarEquipamento({
    id: MESA, tipo: "mesa", nome: "Mesa fictícia", portas: [{ codigo: "aux", nome: "aux", funcaoAudio: "saida" }],
  });
  banco.eventos.criarEvento({ id: "ev", nome: "Evento fictício", participantes: [] });
  banco.eventos.adicionarUsoEquipamento("ev", { id: "ev-mesa", equipamento: MESA });
  return { pasta, arquivo, banco, documento: () => readFileSync(arquivo, "utf8") };
}

async function cli(banco, terminal, ...argv) {
  let stdout = "";
  let stderr = "";
  const codigo = await executarCli([...argv, "--json"], {
    cadastros: banco, terminal, ambiente: {},
    stdout: { write: (parte) => { stdout += parte; } }, stderr: { write: (parte) => { stderr += parte; } },
  });
  return { codigo, stderr, resultado: stdout ? JSON.parse(stdout) : undefined };
}

const concessao = (acao, revisao) => ["acl", acao, "--evento", "ev", "--papel", "musico",
  "--permissao", "mute_envio_mesa", "--mesa", MESA, "--canal", "canal-1", "--saida", "aux-1", "--revisao", String(revisao)];

test("o terminal administra sem pessoa na escala e sem evento recusa por falta de evento", async (t) => {
  const { banco, documento } = preparar(t);
  const antes = documento();
  const semEvento = await cli(banco, TERMINAL, "acl", "consultar", "--papel", "musico");
  assert.deepEqual([semEvento.codigo, semEvento.resultado], [1, { estado: "recusado", motivo: "sem_evento_atual" }]);
  assert.equal((await cli(banco, TERMINAL, ...concessao("conceder", 0))).resultado.motivo, "sem_evento_atual");
  assert.equal(documento(), antes);

  banco.eventos.registrarUltimoEvento("ev");
  assert.equal((await cli(banco, TERMINAL, "acl", "consultar", "--papel", "musico")).resultado.estado, "consultado");
  assert.deepEqual((await cli(banco, TERMINAL, ...concessao("conceder", 0))).resultado, { estado: "alterada", revisao: 1 });
  assert.equal((await cli(banco, TERMINAL, ...concessao("conceder", 0))).resultado.motivo, "conflito_revisao");
  assert.deepEqual((await cli(banco, TERMINAL, ...concessao("revogar", 1))).resultado, { estado: "alterada", revisao: 2 });
  // O papel administrador de pessoas continua reservado.
  for (const argv of [["papel", "cadastrar", "--id", "administrador", "--codigo", "adm", "--nome", "Administrador"],
    ["evento", "adicionar-participante", "--id", "ev", "--pessoa", "bia", "--papel", "administrador"]]) {
    assert.equal((await cli(banco, TERMINAL, ...argv)).resultado.motivo, "privilegio_protegido");
  }
  assert.deepEqual(banco.eventos.consultarEvento("ev").participantes, []);
});

test("só a identidade criada pela composição do terminal é aceita, por interface nenhuma outra", async (t) => {
  const { banco, documento } = preparar(t);
  banco.eventos.registrarUltimoEvento("ev");
  const antes = documento();
  const fachada = criarFachadaOperacoes(criarOperacoesComuns());
  const mesaDeTeste = { observar: () => assert.fail("sem autorização não há leitura") };
  for (const terminal of [undefined, "terminal-local", { ...TERMINAL }, structuredClone(TERMINAL), Object.create(TERMINAL)]) {
    assert.equal(ehTerminalLocal(terminal), false);
    for (const [operacao, parametros] of [
      ["pessoa_cadastrar", { id: "novo", nome: "Novo" }], ["acl_consultar", { papel: "musico" }],
      ["mute_envio_mesa", { mesa: MESA, canal: "canal-1", saida: "aux-1", mute: true }],
    ]) {
      assert.deepEqual(await fachada.despachar("cli", { operacao, parametros, ator: contextoOperadorPiloto },
        { cadastros: banco, terminal, mesaOperacoes: mesaDeTeste, fabricaAcesso: () => ({ permite: async () => false }),
          publicar() {} }), { estado: "negado" });
    }
    if (terminal !== undefined) {
      assert.throws(() => criarComposicaoOperacoesMesa({ banco, terminal }), /identidade_de_terminal_invalida/);
    }
  }
  assert.equal(documento(), antes);
});

// Voz e harness podem usar outras funções do módulo acesso, mas por nome e nunca as da identidade do terminal.
const IDENTIDADE_TERMINAL = /acessoDoTerminal|criarIdentidadeTerminal|identificar-terminal-local|\*\s+(as\s+\w+\s+)?from[^;]*\/acesso\/|[Tt]erminal(Local|\b\.)/;

test("a identidade do terminal não alcança o contexto do Jev nem o executor do harness", async (t) => {
  const { banco } = preparar(t);
  banco.eventos.registrarUltimoEvento("ev");
  const operacoesMesa = criarComposicaoOperacoesMesa({ banco, terminal: TERMINAL });
  const projetado = await criarComposicaoContextoAcl({ banco, operacoesMesa }).projetar({
    pedido: "aumenta o violão", mesa: MESA, destinos: [{ id: "aux-1", rotulo: "meu retorno" }],
    canais: [{ id: "canal-1", rotulo: "violão" }], proprio: "aux-1",
  });
  assert.equal(projetado.valido, false);

  // Somente a composição do terminal cria a identidade, e voz e harness nem a citam.
  const arquivos = readdirSync(RAIZ, { recursive: true }).filter((nome) => nome.endsWith(".js"))
    .map((nome) => [nome.replaceAll("\\", "/"), readFileSync(path.join(RAIZ, nome), "utf8")]);
  assert.deepEqual(arquivos.filter(([, texto]) => texto.includes("criarIdentidadeTerminal")).map(([nome]) => nome).sort(), [
    "aplicacao/casos-de-uso/acesso/identificar-terminal-local.js", "aplicacao/casos-de-uso/acesso/index.js",
    "aplicacao/composicao-terminal.js",
  ]);
  assert.deepEqual(arquivos.filter(([nome, texto]) => /(^harness\/|casos-de-uso\/voz\/|composicao-(fila|contexto|teste-voz)|^composicao\/voz-)/.test(nome)
    && IDENTIDADE_TERMINAL.test(texto)).map(([nome]) => nome), []);
});

test("pela CLI de voz, pessoa sem concessão continua negada no terminal, sem chamar o Jev nem a mesa", async (t) => {
  const { pasta, banco } = preparar(t);
  semearPerfisIniciais({
    banco, contexto: "ev", canais: [{ mesa: "mesa.invalid", canal: "canal-4" }],
    envios: [{ mesa: "mesa.invalid", canal: "canal-4", saida: "aux-10" }],
  });
  banco.eventos.registrarUltimoEvento("ev");
  const config = path.join(pasta, "piloto.json");
  writeFileSync(config, JSON.stringify({
    mesa: { endereco: "mesa.invalid", biblioteca: "fork-fixado" },
    pessoas: [{ id: "bia", nome: "Bia Fictícia", aux_retorno: 10, canal_microfone: 20, canal_usb: 30 }],
    fontes: [{ canal: 4, nomes: ["violão"] }],
    travas: { passo: 5, passo_maximo: 5, teto: 70, comandos_por_minuto: 6, duracao_maxima_fala_ms: 8000 },
    registro: { guardar_texto: false },
  }));
  const chamadas = [];
  const mesa = Object.fromEntries(["observar", "aplicarNivel", "aplicarMute"]
    .map((nome) => [nome, () => { chamadas.push(nome); }]));
  let stdout = "";
  const codigo = await executarCli(["retorno", "testar-voz", "--config", config, "--pessoa", "bia",
    "--dispositivo", "Driver USB", "--api", "ASIO", "--duracao-ms", "1000", "--nivel-simulado", "50",
    "--autorizar-local", "true", "--autorizar-jev", "true", "--json"], {
    cadastros: banco, terminal: TERMINAL,
    ambiente: { SOUNDCRAFT_PYTHON: "p", SOUNDCRAFT_PARAKEET_MODELO: "m", TYPESAFE_API_KEY: "credencial-ficticia" },
    stdout: { write: (parte) => { stdout += parte; } }, stderr: { write() {} },
    vozPiloto: {
      laco: criarLacoVozPiloto({ banco, mesa, registrarUso() {}, limiteBytes: 65536, maximoAcoes: 3 }),
      criarSessao: () => ({
        iniciar: async () => ({ estado: "pronto" }),
        motor: async () => ({ estado: "transcrito", texto: "aumenta cinco no violão" }),
        encerrar: async () => {},
      }),
      async capturarAudio({ canal }) {
        const wav = Buffer.alloc(44 + 96000);
        wav.write("RIFF", 0);
        wav.writeUInt32LE(36 + 96000, 4);
        wav.write("WAVEfmt ", 8);
        wav.writeUInt32LE(16, 16);
        wav.writeUInt16LE(1, 20);
        wav.writeUInt16LE(1, 22);
        wav.writeUInt32LE(48000, 24);
        wav.writeUInt32LE(96000, 28);
        wav.writeUInt16LE(2, 32);
        wav.writeUInt16LE(16, 34);
        wav.write("data", 36);
        wav.writeUInt32LE(96000, 40);
        return {
          resultado: "ok", dispositivo: { indice: 2, nome: "Driver USB", api: "ASIO" },
          canal, taxa_hz: 48000, quadros: 48000, captura_ms: 1000, wav_base64: wav.toString("base64"),
        };
      },
    },
    fetchJev: () => assert.fail("pessoa sem concessão não chega ao Jev"),
  });
  const resultado = JSON.parse(stdout);
  assert.deepEqual([codigo, resultado.estado, resultado.motivo], [1, "recusado", "nada_concedido"]);
  assert.deepEqual(chamadas, []);
});
