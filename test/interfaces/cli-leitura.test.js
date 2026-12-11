import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { analisarArgumentos, executarCli, supervisionarLeitura } from "../../src/interfaces/cli-leitura.js";
import { consultarLeituraSoundcraft } from "../../src/aplicacao/composicao-consulta-leitura.js";

const argumentos = [
  "observar", "--endereco", "mesa.local", "--canal", "17", "--aux", "3", "--prazo-ms", "250",
];

class FilhoFalso extends EventEmitter {
  exitCode = null;
  signalCode = null;
  kills = [];

  constructor(aoEnviar, { confirmar = true } = {}) {
    super();
    this.aoEnviar = aoEnviar;
    if (confirmar) queueMicrotask(() => this.emit("message", { tipo: "pronto" }));
  }

  send(mensagem) { this.mensagem = mensagem; this.aoEnviar(this, mensagem); }

  kill(sinal) {
    this.kills.push(sinal);
    this.exitCode = 0;
    queueMicrotask(() => this.emit("close", 0, null));
    return true;
  }

  responder(resposta, codigo = 0) {
    this.emit("message", resposta);
    this.exitCode = codigo;
    queueMicrotask(() => this.emit("close", codigo, null));
  }
}

test("converte canal e AUX informados em 1-based para índices internos", () => {
  const params = analisarArgumentos(argumentos);
  assert.equal(params.indiceCanal, 16);
  assert.equal(params.indiceAux, 2);
  assert.equal(params.prazoObservacaoMs, 250);
  assert.equal(params.prazoDesconexaoMs, 500);
});

test("recusa argumentos inválidos antes de criar processo", async () => {
  let forks = 0;
  let saida = "";
  const codigo = await executarCli(["observar", "--endereco", "mesa.local", "--canal", "0", "--aux", "1", "--prazo-ms", "250"], {
    forkProcess() { forks += 1; },
    stdout: { write(texto) { saida += texto; } },
  });
  assert.equal(forks, 0);
  assert.equal(codigo, 1);
  assert.equal(saida.trim().split("\n").length, 1);
  assert.equal(JSON.parse(saida).motivo, "argumentos_invalidos");
});

test("envia apenas parâmetros validados e imprime uma resposta JSON única", async () => {
  let filho;
  let saida = "";
  const forkProcess = (worker, args, options) => {
    assert.match(worker, /cli-leitura-worker\.js$/);
    assert.deepEqual(args, []);
    assert.equal(options.shell, false);
    assert.deepEqual(options.stdio, ["ignore", "ignore", "ignore", "ipc"]);
    filho = new FilhoFalso((child, params) => {
      assert.equal(params.indiceCanal, 16);
      assert.equal(params.indiceAux, 2);
      queueMicrotask(() => child.responder({
        observacoes: {
          mute: { alvo: { mesa: "cli-piloto", canal: "indice-16" }, campo: "mute", situacao: "desconhecido" },
          fader: { alvo: { mesa: "cli-piloto", canal: "indice-16" }, campo: "fader", situacao: "desconhecido" },
          muteEnvio: { alvo: { mesa: "cli-piloto", canal: "indice-16", saida: "indice-2" }, campo: "mute", situacao: "desconhecido" },
          nivelEnvio: {
          alvo: { mesa: "cli-piloto", canal: "indice-16", saida: "indice-2" },
          campo: "nivel", situacao: "observado", valor: 0.5,
        } },
        status: "OPEN",
        encerramento: "confirmado",
      }));
    });
    return filho;
  };
  const codigo = await executarCli(argumentos, { forkProcess, stdout: { write(texto) { saida += texto; } } });
  assert.equal(codigo, 0);
  assert.equal(saida.trim().split("\n").length, 1);
  assert.equal(JSON.parse(saida).encerramento, "confirmado");
  assert.deepEqual(JSON.parse(saida).alvo, { mesa: "cli-piloto", endereco: "mesa.local", canal: 17, aux: 3 });
  assert.equal(filho.mensagem.prazoDesconexaoMs, 500);
});

test("CLI preserva observações reais da composição simulada, inclusive alvo/campo", async () => {
  function subject() {
    const observers = new Set();
    return {
      subscribe(observer) { observers.add(observer); return { unsubscribe() { observers.delete(observer); } }; },
      next(value) { for (const observer of observers) observer.next?.(value); },
    };
  }
  class SoundcraftFake {
    constructor() {
      this.status$ = subject();
      this.inbound$ = subject();
      this.conn = {
        status$: this.status$,
        inbound$: this.inbound$,
        connect: async () => {
          this.status$.next({ type: "OPEN" });
          this.inbound$.next("SETD^i.16.mute^1");
          this.inbound$.next("SETD^i.16.mix^0.4");
          this.inbound$.next("SETD^i.16.aux.2.value^0.65");
          this.inbound$.next("SETD^i.16.aux.2.mute^0");
        },
        disconnect: async () => this.status$.next({ type: "CLOSE" }),
      };
    }
  }
  let saida = "";
  const codigo = await executarCli(argumentos, {
    stdout: { write(texto) { saida += texto; } },
    forkProcess() {
      return new FilhoFalso((child, params) => {
        consultarLeituraSoundcraft({
          ...params,
          SoundcraftUIConstructor: SoundcraftFake,
          gerarGeracao: () => "geracao-cli-teste",
          agora: () => 123,
        }).then((resultado) => queueMicrotask(() => child.responder({
          observacoes: resultado.observacoes,
          status: resultado.conexao,
          encerramento: resultado.encerramento,
        })));
      });
    },
  });
  const json = JSON.parse(saida);
  assert.equal(codigo, 0);
  assert.equal(json.observacoes.nivelEnvio.situacao, "observado");
  assert.equal(json.observacoes.nivelEnvio.valor, 0.65);
  assert.deepEqual(json.observacoes.nivelEnvio.alvo, { mesa: "cli-piloto", canal: "indice-16", saida: "indice-2" });
  assert.equal(json.observacoes.nivelEnvio.campo, "nivel");
  assert.deepEqual(json.alvo, { mesa: "cli-piloto", endereco: "mesa.local", canal: 17, aux: 3 });
});

test("falha se o worker sai sem resposta e não repete a chamada", async () => {
  let forks = 0;
  const resultado = await supervisionarLeitura(analisarArgumentos(argumentos), {
    forkProcess() {
      forks += 1;
      const filho = new FilhoFalso(() => queueMicrotask(() => {
        filho.exitCode = 0;
        filho.emit("close", 0, null);
      }));
      return filho;
    },
  });
  assert.equal(forks, 1);
  assert.equal(resultado.codigo, 1);
  assert.equal(resultado.resultado.motivo, "processo_sem_resposta");
});

test("preserva leitura desatualizada sem expor valor como atual", async () => {
  const antigo = { alvo: { mesa: "cli-piloto", canal: "indice-16" }, campo: "mute", situacao: "desatualizado", valor: true, geracao: "g1", recebidoEm: 1 };
  const resultado = await supervisionarLeitura(analisarArgumentos(argumentos), {
    forkProcess() {
      return new FilhoFalso((filho) => queueMicrotask(() => filho.responder({
        observacoes: { mute: antigo }, status: "CLOSE", encerramento: "incerto", motivo: "status_alterado",
      })));
    },
  });
  assert.equal(resultado.codigo, 1);
  assert.equal(resultado.resultado.observacoes.mute.situacao, "desatualizado");
  assert.equal(Object.hasOwn(resultado.resultado.observacoes.mute, "valor"), false);
});

test("recusa resposta IPC duplicada", async () => {
  const resultado = await supervisionarLeitura(analisarArgumentos(argumentos), {
    forkProcess() {
      return new FilhoFalso((filho) => queueMicrotask(() => {
        filho.emit("message", { observacoes: {}, status: "OPEN", encerramento: "confirmado" });
        filho.emit("message", { observacoes: {}, status: "OPEN", encerramento: "confirmado" });
        filho.exitCode = 0;
        filho.emit("close", 0, null);
      }));
    },
  });
  assert.equal(resultado.codigo, 1);
  assert.equal(resultado.resultado.motivo, "resposta_ipc_invalida");
});

test("timeout faz escalonamento de encerramento e nunca declara sucesso", { timeout: 3000 }, async () => {
  const child = new EventEmitter();
  child.exitCode = null;
  child.signalCode = null;
  child.sinais = [];
  child.send = () => {};
  child.kill = (sinal) => { child.sinais.push(sinal); return true; };
  queueMicrotask(() => child.emit("message", { tipo: "pronto" }));
  const resultado = await supervisionarLeitura(analisarArgumentos(argumentos), {
    forkProcess: () => child,
    prazoMs: 10,
  });
  assert.deepEqual(child.sinais, ["SIGTERM", "SIGKILL"]);
  assert.equal(resultado.codigo, 1);
  assert.equal(resultado.resultado.encerramento, "incerto");
});

test("timeout mata filho Node real pendente sem rede e retorna falha", { timeout: 6000 }, async () => {
  const diretorio = await mkdtemp(join(tmpdir(), "soundcraft-cli-"));
  const fixture = join(diretorio, "worker.cjs");
  await writeFile(fixture, "setInterval(() => {}, 1000); process.on('message', () => {}); process.send({ tipo: 'pronto' });\n");
  try {
    const resultado = await supervisionarLeitura(analisarArgumentos(argumentos), {
      workerPath: fixture,
      prazoMs: 1500,
    });
    assert.equal(resultado.codigo, 1);
    assert.equal(resultado.resultado.encerramento, "incerto");
    assert.equal(resultado.resultado.motivo, "prazo_supervisao");
  } finally {
    await rm(diretorio, { recursive: true, force: true });
  }
});

test("inicialização lenta não consome a janela de consulta", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const filho = new FilhoFalso((child) => child.responder({
    observacoes: Object.fromEntries(["mute", "fader", "muteEnvio", "nivelEnvio"].map((campo) => [campo, {
      campo, alvo: { mesa: "cli-piloto" }, situacao: "desconhecido",
    }])),
    status: "OPEN", encerramento: "confirmado",
  }), { confirmar: false });
  const pendente = supervisionarLeitura(analisarArgumentos(argumentos), {
    forkProcess: () => filho, prazoInicializacaoMs: 100, prazoMs: 10,
  });
  t.mock.timers.tick(60);
  assert.equal(filho.mensagem, undefined);
  assert.deepEqual(filho.kills, []);
  filho.emit("message", { tipo: "pronto" });
  assert.equal((await pendente).codigo, 0);
});

test("supervisão distingue falta de prontidão e falta de saída do processo", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const semProntidao = new FilhoFalso(() => assert.fail("enviou parâmetros antes da prontidão"), { confirmar: false });
  const primeiro = supervisionarLeitura(analisarArgumentos(argumentos), {
    forkProcess: () => semProntidao, prazoInicializacaoMs: 10,
  });
  t.mock.timers.tick(11);
  assert.equal((await primeiro).resultado.motivo, "prazo_inicializacao");
  assert.deepEqual(semProntidao.kills, ["SIGTERM"]);

  const semSaida = new FilhoFalso((child) => child.emit("message", {
    observacoes: {}, status: "OPEN", encerramento: "confirmado",
  }));
  const segundo = supervisionarLeitura(analisarArgumentos(argumentos), {
    forkProcess: () => semSaida, prazoSaidaMs: 10,
  });
  await Promise.resolve();
  t.mock.timers.tick(11);
  const resultado = await segundo;
  assert.equal(resultado.resultado.motivo, "prazo_encerramento");
  assert.equal(resultado.resultado.encerramento, "incerto");
  assert.equal(resultado.codigo, 1);
});
