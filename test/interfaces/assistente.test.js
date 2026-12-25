import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { setTimeout as pausa } from "node:timers/promises";
import { createElement as h } from "react";
import { render } from "ink-testing-library";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { criarComposicaoTerminal } from "../../src/composicao/terminal.js";
import { criarInstalador } from "../../src/composicao/instalador.js";
import { comandoLocal } from "../../src/composicao/inicio-instalador.js";
import { criarFachadaOperacoes } from "../../src/interfaces/dispatch-operacoes.js";
import { criarFronteiraTui } from "../../src/interfaces/tui/fronteira.js";
import { Assistente } from "../../src/interfaces/tui/assistente.js";

const ENTER = "\r";
const ESC = "\x1b";
const pronto = { estado: "pronto", motivo: "Conferido." };

function preparar(t, ambiente = {}) {
  const raiz = mkdtempSync(resolve("assistente-"));
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  const arquivo = join(raiz, "cadastro.json");
  const banco = criarBancoJsonTeste(arquivo);
  const cofre = new Map();
  const segredos = { presente: (nome) => cofre.has(nome), gravar: (nome, valor) => cofre.set(nome, valor) };
  const { registros, ator, contexto } = criarComposicaoTerminal({ ambiente: { SOUNDCRAFT_BANCO: arquivo, ...ambiente }, segredos });
  const chamadas = [];
  const porta = criarFronteiraTui({
    fachada: criarFachadaOperacoes(registros), ator, contexto: {
      ...contexto, entradasComputador: { listar: () => {
        chamadas.push("microfones");
        return { estado: "ok", entradas: [{ nome: "Mic", api: "ASIO", canais: 2 }] };
      } },
    },
  });
  const lerMesa = (alvo) => {
    chamadas.push(alvo);
    return { conexao: "OPEN", encerramento: "confirmado", motivo: null };
  };
  const instalador = criarInstalador({ porta, raiz, lerMesa, processo: () => assert.fail("processo real"),
    buscar: () => assert.fail("download real") });
  for (const nome of ["programas", "node", "python", "modelo"]) {
    instalador.passos[nome] = { consultar: () => pronto, executar: () => assert.fail(nome) };
  }
  const comando = comandoLocal(raiz);
  function abrir() {
    const app = render(h(Assistente, { porta, instalador, comando, cor: false }));
    t.after(() => app.unmount());
    const tela = () => stripVTControlCharacters(app.lastFrame() ?? "");
    async function ir(padrao, ...teclas) {
      for (const tecla of teclas) {
        app.stdin.write(tecla);
        await pausa(tecla === ESC ? 90 : 55);
      }
      for (let i = 0; i < 150; i++) {
        if (padrao.test(tela())) return pausa(80);
        await pausa(15);
      }
      assert.fail(`Esperado ${padrao} em ${tela()}`);
    }
    return { app, ir, tela };
  }
  return { abrir, banco, arquivo, chamadas, comando, cofre, passos: instalador.passos };
}

test("o assistente retoma, mostra o download, repete só por Enter e pula sem efeitos", async (t) => {
  const { abrir, arquivo, chamadas, passos, comando } = preparar(t);
  const antes = readFileSync(arquivo);
  let instalado = false;
  let liberar;
  passos.modelo = {
    consultar: () => instalado ? pronto : { estado: "falta", motivo: "Baixe o modelo." },
    executar: async ({ progresso }) => {
      chamadas.push("modelo");
      progresso({ arquivo: "peso.onnx", bytes: 15, total: 30 });
      await new Promise((resolve) => { liberar = resolve; });
      instalado = chamadas.length === 2;
      return instalado ? pronto : { estado: "falhou", motivo: "Confira a conexão." };
    },
  };
  const c = abrir();
  await c.ir(/> Modelo de transcrição\s+falta/);
  assert.deepEqual(chamadas, []);
  await c.ir(/peso.onnx · 15 \/ 30 bytes/, ENTER);
  await c.ir(/peso.onnx/, ENTER, "p");
  assert.deepEqual(chamadas, ["modelo"]);
  liberar();
  await c.ir(/Confira a conexão[\s\S]*tentar de novo/);
  assert.deepEqual(chamadas, ["modelo"]);
  await c.ir(/peso.onnx/, ENTER);
  liberar();
  await c.ir(/> Conexão da mesa\s+falta/);
  await c.ir(/> Provedor\s+falta/, "p");
  await c.ir(/> Microfones\s+falta/, "P");
  await c.ir(/Criar o comando/, "p");
  assert.equal(comando.existe(), false);
  assert.deepEqual(chamadas, ["modelo", "modelo"]);
  assert.deepEqual(readFileSync(arquivo), antes);
  c.app.unmount();
  const outra = abrir();
  await outra.ir(/> Conexão da mesa\s+falta/);
  assert.match(outra.tela(), /Modelo de transcrição\s+pronto/);
  await outra.ir(/Criar o comando/, "p", "p", ENTER);
  assert.deepEqual(chamadas, ["modelo", "modelo", "microfones"]);
  assert.equal(comando.existe(), false);
  await outra.ir(/Comando soundcraft criado/, ENTER);
  assert.equal(comando.existe(), true);
  outra.app.stdin.write(ESC);
  await pausa(100);
  assert.equal(outra.app.lastFrame(), "");
});

test("o assistente salva a conexão e os limites pelos formulários sem expor a chave", async (t) => {
  const { abrir, banco, chamadas, cofre } = preparar(t);
  banco.servicoVoz.definir({ revisao: 0, python: "python-local", modelo: "modelo-local" });
  const c = abrir();
  await c.ir(/> Conexão da mesa\s+falta/);
  await c.ir(/CONEXÃO DA MESA/, ENTER);
  await c.ir(/Jev · ausente[\s\S]*Enter: continuar/, "mesa.local", ENTER, ENTER);
  assert.deepEqual(chamadas, [{ mesa: "mesa-topologia", endereco: "mesa.local" }]);
  assert.equal(banco.conexaoMesa.consultar("mesa-topologia").endereco, "mesa.local");
  await c.ir(/CHAVE DO JEV/, ENTER);
  await c.ir(/Chave: \*+_/, "segredo-ficticio");
  await c.ir(/Jev · presente · cofre[\s\S]*Enter: continuar/, ENTER);
  assert.deepEqual([...cofre], [["jev", "segredo-ficticio"]]);
  await c.ir(/LIMITES DO JEV/, ENTER);
  await c.ir(/> Microfones\s+falta[\s\S]*Enter: continuar/, "0.4", ENTER, "3", ENTER, "0.8", ENTER, "0.2", ENTER, "5", ENTER, ENTER);
  assert.deepEqual(banco.servicoVoz.consultar(), {
    revisao: 2, transcricao: { adapter: "parakeet-local", python: "python-local", modelo: "modelo-local" },
    interpretacao: { adapter: "jev", confiancaMinima: 0.4, maximoAcoes: 3, limiarSim: 0.8, limiarNao: 0.2, passo: 5 },
  });
  assert.doesNotMatch(c.app.frames.join(""), /segredo-ficticio/);
  assert.deepEqual(chamadas, [{ mesa: "mesa-topologia", endereco: "mesa.local" }]);
});

test("o assistente oferece migrar a variável mesmo com limites prontos e só copia por Enter", async (t) => {
  const { abrir, arquivo, banco, chamadas, cofre } = preparar(t, { TYPESAFE_API_KEY: "ambiente-ficticio" });
  banco.servicoVoz.definir({ revisao: 0, confiancaMinima: 0.4, maximoAcoes: 3, limiarSim: 0.8, limiarNao: 0.2, passo: 5 });
  const antes = readFileSync(arquivo);
  const c = abrir();
  await c.ir(/> Conexão da mesa/);
  await c.ir(/Guardar no cofre/, "p");
  await c.ir(/Enter copia a chave/, ENTER);
  await c.ir(/Guardar no cofre/, ESC);
  assert.equal(cofre.size, 0);
  await c.ir(/Enter copia a chave/, ENTER);
  await c.ir(/retirar a variável TYPESAFE_API_KEY/, ENTER);
  assert.deepEqual([...cofre], [["jev", "ambiente-ficticio"]]);
  assert.doesNotMatch(c.app.frames.join(""), /ambiente-ficticio/);
  assert.deepEqual(readFileSync(arquivo), antes);
  assert.deepEqual(chamadas, []);
});
