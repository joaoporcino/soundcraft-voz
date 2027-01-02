import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { setTimeout as pausa } from "node:timers/promises";
import { createElement as h } from "react";
import { render } from "ink-testing-library";
import { abrirBancoJsonTeste, criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { criarComposicaoTerminal } from "../../src/composicao/terminal.js";
import { criarInstalador } from "../../src/composicao/instalador.js";
import { comandoLocal } from "../../src/composicao/inicio-instalador.js";
import { criarFachadaOperacoes } from "../../src/interfaces/dispatch-operacoes.js";
import { criarFronteiraTui } from "../../src/interfaces/tui/fronteira.js";
import { Assistente } from "../../src/interfaces/tui/assistente.js";

const ENTER = "\r";
const ESC = "\x1b";
const pronto = { estado: "pronto", motivo: "Conferido." };

function preparar(t, ambiente = {}, relogio, processoReal, { semCadastro = false } = {}) {
  const raiz = mkdtempSync(resolve("assistente-"));
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  const arquivo = join(raiz, ...(semCadastro ? ["dados"] : []), "cadastro.json");
  const banco = (semCadastro ? abrirBancoJsonTeste : criarBancoJsonTeste)(arquivo, { relogio });
  const cofre = new Map();
  const segredos = { presente: (nome) => cofre.has(nome), gravar: (nome, valor) => cofre.set(nome, valor) };
  const { registros, ator, contexto } = criarComposicaoTerminal({ ambiente: { SOUNDCRAFT_BANCO: arquivo, ...ambiente }, segredos });
  const chamadas = [];
  const porta = criarFronteiraTui({
    fachada: criarFachadaOperacoes(registros), ator, contexto: {
      ...contexto, cadastros: banco, entradasComputador: { listar: () => {
        chamadas.push("microfones");
        return { estado: "ok", entradas: [{ nome: "Mic", api: "ASIO", canais: 2 }] };
      } },
    },
  });
  const lerMesa = (alvo) => {
    chamadas.push(alvo);
    return { conexao: "OPEN", encerramento: "confirmado", motivo: null };
  };
  const instalador = criarInstalador({ porta, raiz, localAppData: raiz, lerMesa,
    processo: processoReal ?? (() => assert.fail("processo real")), buscar: () => assert.fail("download real") });
  for (const nome of processoReal ? [] : ["programas", "node", "python", "modelo"]) {
    instalador.passos[nome] = { consultar: () => pronto, executar: () => assert.fail(nome) };
  }
  instalador.passos.patch = { consultar: () => pronto, executar: () => assert.fail("patch") };
  const comando = comandoLocal(raiz);
  function abrir(abrirTerminal) {
    const app = render(h(Assistente, { porta, instalador, comando, abrirTerminal, cor: false }));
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
  return { abrir, banco, arquivo, chamadas, comando, cofre, raiz, segredos, passos: instalador.passos };
}

test("abrir e reler os passos do assistente preserva o último pedido do evento", async (t) => {
  let agora = Date.parse("2026-12-25T10:00:00Z");
  const { abrir, banco, arquivo, passos } = preparar(t, {}, { agora: () => agora, fuso: () => "UTC" });
  banco.eventos.criarEvento({ id: "culto", nome: "Culto" });
  banco.calendario.selecionar("culto");
  const marca = () => JSON.parse(readFileSync(arquivo, "utf8")).cadastros.selecaoEvento.ultimoPedidoEm;
  const antes = marca();
  assert.equal(antes, new Date(agora).toISOString());
  agora += 60000;
  passos.modelo = {
    consultar: () => ({ estado: "falta", motivo: "Baixe o modelo." }),
    executar: () => { agora += 60000; return pronto; },
  };
  const c = abrir();
  await c.ir(/> Modelo de transcrição\s+falta/);
  assert.equal(marca(), antes);
  await c.ir(/> Conexão da mesa\s+falta/, ENTER);
  assert.equal(marca(), antes);
});

test("INSTALADOR-ENTRADA: cria perfil inicial só por confirmação e escolhe via administrativa", async (t) => {
  const { abrir, banco } = preparar(t);
  const c = abrir();
  await c.ir(/> Conexão da mesa\s+falta/);
  await c.ir(/> Provedor\s+falta/, "p");
  await c.ir(/> Limites da voz\s+falta/, "p");
  await c.ir(/> Microfones\s+falta/, "p");
  await c.ir(/Nenhum papel cadastrado/, ENTER);
  assert.equal(banco.pessoas.consultarPapel("administrador"), undefined);
  await c.ir(/Escolha dispositivo, via e papel/, ENTER);
  assert.ok(banco.pessoas.consultarPapel("administrador"));
  assert.deepEqual(banco.acesso.consultarPoliticaEntradaPadrao().entradas, []);
  await c.ir(/Escolha o dispositivo/, ENTER);
  await c.ir(/Escolha a via/, ENTER);
  await c.ir(/Escolha o papel da ACL/, ENTER);
  await c.ir(/Qualquer pessoa que use esta entrada/, ENTER);
  assert.deepEqual(banco.acesso.consultarPoliticaEntradaPadrao().entradas, []);
  await c.ir(/Microfones\s+pronto/, ENTER);
  const politica = banco.acesso.consultarPoliticaEntradaPadrao();
  assert.deepEqual([politica.papel, politica.entradas], ["administrador", [{ dispositivo: "Mic", api: "ASIO", via: 1 }]]);
});

test("abrir o assistente só consulta programas, bibliotecas, modelo e cadastro", async (t) => {
  const processos = [];
  const { abrir, arquivo, banco, chamadas, comando, cofre, raiz } = preparar(t, {}, undefined, (_exe, args) => {
    processos.push(args.find((arg) => ["--version", "ls", "list"].includes(arg)) ?? args.join(" "));
    if (args.includes("list")) return { stdout: JSON.stringify([{ name: "pacote", version: "1.0" }]) };
    return { stdout: "Python 3.12.2" };
  });
  mkdirSync(join(raiz, ".venv", "Scripts"), { recursive: true });
  writeFileSync(join(raiz, ".venv", "Scripts", "python.exe"), "");
  mkdirSync(join(raiz, "node_modules"));
  for (const pasta of [".", "node_modules"]) writeFileSync(join(raiz, pasta, pasta === "." ? "package-lock.json" : ".package-lock.json"), '{"packages":{"":{}}}');
  for (const nome of ["requirements-parakeet.txt", "requirements-captura.txt"]) {
    writeFileSync(join(raiz, nome), "pacote==1.0");
  }
  banco.conexaoMesa.salvar({ mesa: "mesa-topologia", endereco: "mesa.local", adapter: "fork-fixado", revisao: 0 });
  const antes = readFileSync(arquivo);
  const c = abrir();
  await c.ir(/> Modelo de transcrição\s+falta/);
  assert.deepEqual([...new Set(processos)].sort(), ["--version", "list", "ls"]);
  assert.deepEqual(chamadas, []);
  assert.equal(cofre.size, 0);
  assert.equal(comando.existe(), false);
  assert.equal(existsSync(join(raiz, "soundcraft")), false);
  assert.deepEqual(readFileSync(arquivo), antes);
});

test("o assistente recusa testar a mesa alterada desde a exibição e relê o endereço", async (t) => {
  const { abrir, banco, chamadas } = preparar(t);
  const conexao = banco.conexaoMesa.salvar({
    mesa: "mesa-topologia", endereco: "mesa.local", adapter: "fork-fixado", revisao: 0,
  });
  const c = abrir();
  await c.ir(/mesa.local · E: editar/);
  banco.conexaoMesa.salvar({ ...conexao, endereco: "nova.local" });
  await c.ir(/A conexão mudou\. Confira o endereço e tente de novo\.[\s\S]*nova.local/, ENTER);
  assert.deepEqual(chamadas, []);
  await c.ir(/> Provedor\s+falta/, ENTER);
  assert.deepEqual(chamadas, [{ mesa: "mesa-topologia", endereco: "nova.local" }]);
});

test("INSTALADOR-UI24R-INICIAL: o assistente pede confirmação e oferece endereço depois do cadastro", async (t) => {
  const { abrir, banco, chamadas, arquivo } = preparar(t);
  banco.equipamentos.inativarEquipamento("mesa-topologia");
  const antes = readFileSync(arquivo);
  const c = abrir();
  await c.ir(/Enter cadastra uma Soundcraft Ui24R; P pula/);
  assert.deepEqual(readFileSync(arquivo), antes);
  assert.deepEqual(chamadas, []);
  await c.ir(/Mesa Ui24R cadastrada\. Informe o endereço/ , ENTER);
  assert.equal(banco.equipamentos.consultarEquipamento("mesa-ui24r").modelo, "Ui24R");
  assert.equal(banco.conexaoMesa.consultar("mesa-ui24r"), undefined);
  assert.deepEqual(chamadas, []);
  await c.ir(/CONEXÃO DA MESA/, ENTER);
  assert.deepEqual(chamadas, []);
});

test("o assistente mantém os caminhos com P e autoriza a troca com Enter", async (t) => {
  const { abrir, passos, chamadas } = preparar(t);
  passos.modelo = {
    consultar: () => ({ estado: "falta", motivo: "O serviço de voz usa outros caminhos. Enter troca pelos do instalador; P mantém.", revisao: 3 }),
    executar: ({ trocarCaminhos, revisao }) => { chamadas.push({ trocarCaminhos, revisao }); return pronto; },
  };
  const c = abrir();
  await c.ir(/Enter troca pelos do instalador; P mantém\./);
  await c.ir(/> Conexão da mesa/, "p");
  assert.deepEqual(chamadas, []);
  c.app.unmount();
  const outra = abrir();
  await outra.ir(/Enter troca pelos do instalador; P mantém\./);
  await outra.ir(/> Conexão da mesa/, ENTER);
  assert.deepEqual(chamadas, [{ trocarCaminhos: true, revisao: 3 }]);
});

test("o assistente sai do campo após confirmação incerta e mostra a situação relida", async (t) => {
  const { abrir, segredos, cofre, chamadas } = preparar(t);
  let falhar = false;
  segredos.gravar = (nome, valor) => {
    chamadas.push([nome, valor]);
    cofre.set(nome, valor);
    falhar = true;
  };
  segredos.presente = (nome) => {
    if (falhar) {
      falhar = false;
      throw new Error("falha simulada");
    }
    return cofre.has(nome);
  };
  const c = abrir();
  await c.ir(/> Conexão da mesa/);
  await c.ir(/CHAVE DO JEV/, "p", ENTER);
  await c.ir(/Chave: \*+_/, "ficticia");
  await c.ir(/Jev · presente · cofre/, ENTER);
  assert.match(c.tela(), /Não foi possível confirmar a gravação\. Confira a situação da chave antes de repetir\./);
  assert.doesNotMatch(c.tela(), /CHAVE DO JEV/);
  assert.deepEqual(chamadas, [["jev", "ficticia"]]);
});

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
  await c.ir(/peso.onnx · 50% · 15 \/ 30 bytes/, ENTER);
  await c.ir(/peso.onnx/, ENTER, "p");
  assert.deepEqual(chamadas, ["modelo"]);
  liberar();
  await c.ir(/Confira a conexão[\s\S]*tentar de novo/);
  assert.deepEqual(chamadas, ["modelo"]);
  await c.ir(/peso.onnx/, ENTER);
  liberar();
  await c.ir(/> Conexão da mesa\s+falta/);
  await c.ir(/> Provedor\s+falta/, "p");
  await c.ir(/> Limites da voz\s+falta/, "P");
  await c.ir(/> Microfones\s+falta/, "p");
  await c.ir(/Criar o comando/, "p");
  await c.ir(/Ficou para depois: Conexão da mesa, Provedor, Limites da voz, Microfones/, "p");
  assert.equal(comando.existe(), false);
  assert.deepEqual(chamadas, ["modelo", "modelo"]);
  assert.deepEqual(readFileSync(arquivo), antes);
  c.app.unmount();
  const outra = abrir();
  await outra.ir(/> Conexão da mesa\s+falta/);
  assert.match(outra.tela(), /Modelo de transcrição\s+pronto/);
  await outra.ir(/Nenhum papel cadastrado/, "p", "p", "p", ENTER);
  await outra.ir(/Criar o comando/, "p");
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
  assert.doesNotMatch(c.app.lastFrame(), /Máximo de ações/);
  await c.ir(/> Limites da voz\s+falta[\s\S]*Enter: continuar/, "0.4", ENTER, "0.8", ENTER, "0.2", ENTER, "5", ENTER, ENTER);
  await c.ir(/LIMITES DA VOZ[\s\S]*Master: nível máximo +75[\s\S]*Auxiliares: nível máximo +70/, ENTER);
  assert.equal(banco.servicoVoz.consultar().limites, undefined);
  await c.ir(/> Microfones\s+falta[\s\S]*Enter: continuar/, "\x7f", "\x7f", "80", ENTER, ...Array(8).fill(ENTER));
  assert.deepEqual(banco.servicoVoz.consultar(), {
    revisao: 3, transcricao: { adapter: "parakeet-local", python: "python-local", modelo: "modelo-local" },
    interpretacao: { adapter: "jev", confiancaMinima: 0.4, limiarSim: 0.8, limiarNao: 0.2, passo: 5 },
    limites: { nivelMaster: 80, passoMaster: 5, nivelAuxiliares: 70, passoAuxiliares: 10,
      atrasoMaximoS: 15, duracaoMaximaS: 120, silencioMaximoS: 20 },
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

test("INSTALADOR-DOWNLOAD: Esc interrompe o download sem fechar, e a .venv quebrada só é recriada com Enter", async (t) => {
  const { abrir, chamadas, passos } = preparar(t);
  let criada = false;
  passos.python = {
    consultar: () => criada ? pronto : { estado: "falta", motivo: "Enter apaga o conteúdo da pasta .venv.", recriar: true },
    executar: async ({ recriar }) => {
      chamadas.push(["python", recriar]);
      await pausa(300);
      criada = true;
      return pronto;
    },
  };
  passos.modelo = {
    consultar: () => ({ estado: "falta", motivo: "Baixe o modelo." }),
    executar: async ({ progresso, sinal }) => {
      progresso({ arquivo: "peso.onnx", bytes: 78 * 1024 * 1024, total: 624 * 1024 * 1024 });
      await new Promise((resolve) => { sinal.addEventListener("abort", resolve); });
      return { estado: "falta", motivo: "Download interrompido." };
    },
  };
  const c = abrir();
  await c.ir(/Enter apaga o conteúdo da pasta \.venv/);
  assert.deepEqual(chamadas, []);
  await c.ir(/Instalando as bibliotecas do Python\. Costuma levar alguns minutos\. \d+ s/, ENTER);
  await c.ir(/> Modelo de transcrição\s+falta/);
  assert.deepEqual(chamadas, [["python", true]]);
  await c.ir(/peso\.onnx · 12% · 78 \/ 624 MB[\s\S]*Esc: interromper o download/, ENTER);
  await c.ir(/Download interrompido\.[\s\S]*Enter: continuar/, ESC);
  await c.ir(/Esc: interromper o download/, ENTER);
  c.app.stdin.write("\x03");
  await pausa(200);
  assert.equal(c.app.lastFrame(), "");
});

test("INSTALADOR-FINAL: a tela final só abre o terminal administrativo com Enter e lista o que ficou", async (t) => {
  for (const [tecla, abertos] of [[ENTER, 1], [ESC, 0]]) {
    const { abrir, passos } = preparar(t);
    for (const nome of ["mesa", "provedor", "limites"]) passos[nome] = { consultar: () => pronto };
    let total = 0;
    const c = abrir(() => { total += 1; });
    await c.ir(/> Microfones\s+falta/);
    await c.ir(/Criar o comando/, "p");
    await c.ir(/Ficou para depois: Microfones\.[\s\S]*Enter: abrir o terminal administrativo · Esc: sair/, "p");
    c.app.stdin.write(tecla);
    await pausa(120);
    assert.equal(c.app.lastFrame(), "");
    assert.equal(total, abertos);
  }
});

test("INSTALADOR-CADASTRO: em um computador novo, o Enter cria o cadastro e a instalação segue até a mesa e a voz", async (t) => {
  const { abrir, arquivo, banco } = preparar(t, {}, undefined, undefined, { semCadastro: true });
  const c = abrir();
  await c.ir(/> Cadastro da instalação\s+falta[\s\S]*Enter cria um com a mesa Soundcraft Ui24R/);
  assert.match(c.tela(), /Conexão da mesa\s+falta/);
  assert.doesNotMatch(c.tela(), /falhou/);
  assert.equal(existsSync(arquivo), false);
  await c.ir(/> Conexão da mesa\s+falta[\s\S]*Informe o endereço da mesa/, ENTER);
  assert.deepEqual(banco.conexaoMesa.consultar("mesa-ui24r") ?? null, null);
  const { mesa, equipamentos, fontesNoMixer } = JSON.parse(readFileSync(arquivo, "utf8"));
  assert.deepEqual([mesa.id, mesa.modelo, mesa.portas.length, equipamentos, fontesNoMixer], ["mesa-ui24r", "Ui24R", 1, [], []]);
  banco.servicoVoz.definir({ revisao: 0, passo: 4 });
  assert.equal(banco.servicoVoz.consultar().revisao, 1);
});

test("INSTALADOR-CADASTRO: cadastro existente ou ilegível nunca é substituído, e sem autorização nada é criado", async (t) => {
  for (const conteudo of ["{", '{"formato":"outro"}']) {
    const { passos, arquivo } = preparar(t);
    writeFileSync(arquivo, conteudo);
    for (const resposta of [await passos.cadastro.consultar(), await passos.cadastro.executar()]) {
      assert.equal(resposta.estado, "falhou");
      assert.match(resposta.motivo, /recupere uma cópia/);
    }
    assert.equal(readFileSync(arquivo, "utf8"), conteudo);
  }
  const { arquivo } = preparar(t, {}, undefined, undefined, { semCadastro: true });
  const { contexto, ator, registros } = criarComposicaoTerminal({ ambiente: { SOUNDCRAFT_BANCO: arquivo } });
  const porta = criarFronteiraTui({ fachada: criarFachadaOperacoes(registros), ator, contexto: { ...contexto, terminal: { ...contexto.terminal } } });
  assert.deepEqual(await porta.criarCadastroInstalador(), { estado: "recusado", motivo: "acesso_negado" });
  assert.equal(existsSync(arquivo), false);
});
