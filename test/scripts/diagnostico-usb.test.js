import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import {
  argumentosCli,
  calcularMetricasCanal,
  executarDiagnosticoUsb,
  formatarListagemDispositivos,
  formatarMedicaoCanais,
  resolverCaminhoSalvar,
} from "../../scripts/diagnostico-usb.js";

test("argumentosCli aceita listagem e medição com parâmetros explícitos", () => {
  assert.deepEqual(argumentosCli(["--listar"]), { operacao: "listar", json: false });
  assert.deepEqual(argumentosCli(["--listar", "--json"]), { operacao: "listar", json: true });
  assert.deepEqual(
    argumentosCli([
      "--dispositivo", "105",
      "--api", "WASAPI",
      "--duracao-ms", "2000",
      "--bloco-ms", "50",
      "--amostragem", "48000",
      "--canal", "2",
      "--salvar", "logs/t2.json",
      "--ao-vivo",
    ]),
    {
      operacao: "medir",
      dispositivo: "105",
      api: "WASAPI",
      duracaoMs: 2000,
      blocoMs: 50,
      amostragem: 48000,
      canal: 2,
      salvar: "logs/t2.json",
      aoVivo: true,
      json: false,
    },
  );
  assert.deepEqual(argumentosCli(["--listar", "--salvar", "logs/disp.json"]), {
    operacao: "listar",
    salvar: "logs/disp.json",
    json: false,
  });
});

test("argumentosCli recusa flags desconhecidas, valores ausentes e faixas inválidas", () => {
  for (const argv of [
    [],
    ["--desconhecido"],
    ["--listar", "--dispositivo", "105"],
    ["--listar", "--ao-vivo"],
    ["--dispositivo"],
    ["--dispositivo", "--json"],
    ["--dispositivo", "105", "--duracao-ms", "249"],
    ["--dispositivo", "105", "--duracao-ms", "120001"],
    ["--dispositivo", "105", "--bloco-ms", "19"],
    ["--dispositivo", "105", "--bloco-ms", "1001"],
    ["--dispositivo", "105", "--amostragem", "7999"],
    ["--dispositivo", "105", "--canal", "0"],
    ["--dispositivo", "105", "--canal", "65"],
    ["--dispositivo", "105", "--canal", "1", "--canais", "1,2"],
    ["--dispositivo", "105", "--canais", "1,1"],
    ["--dispositivo", "105", "--canais", "1,65"],
    ["--dispositivo", "105", "--mesa-ip", "192.0.2.50"],
    ["--dispositivo", "105", "--mesa-canais", "19,20"],
    ["--dispositivo", "105", "--mesa-ip", "192.0.2.50", "--mesa-canais", "19,25"],
    ["--dispositivo", "105", "--mesa-ip", "example.test", "--mesa-canais", "19,20"],
    ["--dispositivo", "105", "--salvar", "../fora.json"],
    ["--dispositivo", "105", "--salvar", "/tmp/fora.json"],
    ["--dispositivo", "105", "--salvar", "C:\\fora.json"],
    ["--dispositivo", "105", "--salvar", "logs/"],
    ["--listar", "--listar"],
  ]) {
    assert.throws(() => argumentosCli(argv), TypeError);
  }
});

test("diagnóstico ASIO mede só as vias selecionadas, com barras e estado da mesa antes e depois", async () => {
  const parametros = argumentosCli([
    "--dispositivo", "Soundcraft USB Audio ASIO", "--api", "ASIO", "--canais", "29,30",
    "--ao-vivo", "--salvar", "logs/t1.json", "--mesa-ip", "192.0.2.50", "--mesa-canais", "19,20",
  ]);
  assert.deepEqual(parametros.canais, [29, 30]);
  const etapas = [];
  let salvo;
  const relatorio = await executarDiagnosticoUsb(parametros, {
    async executarPython(_executavel, args, opts) {
      etapas.push("usb");
      assert.deepEqual(args.slice(-3), ["--canais", "29,30", "--ao-vivo"]);
      assert.equal(opts.habilitarAsio, true);
      assert.equal(opts.herdarStderr, true);
      return { codigo: 0, stdout: '{"resultado":"ok","canais":[{"canal":29},{"canal":30}]}' };
    },
    async observarMesa(mesa) {
      assert.deepEqual(mesa, { endereco: "192.0.2.50", canais: [19, 20] });
      etapas.push("mesa");
      if (etapas.length > 1) throw new Error("detalhe privado");
      return { resultado: "prazo_encerrado", observacoes: [{ canal: 19, campo: "mute",
        situacao: "desatualizado", ultimaObservacao: { valor: true, recebidoEm: 1 } }] };
    },
    escreverArquivo(_destino, texto) { salvo = texto; },
  });
  assert.deepEqual(etapas, ["mesa", "usb", "mesa"]);
  assert.equal(relatorio.resultado, "ok");
  assert.equal(relatorio.estado_mesa.antes.observacoes[0].ultimaObservacao.valor, true);
  assert.deepEqual(relatorio.estado_mesa.depois, { resultado: "falha_observacao", observacoes: [] });
  assert.deepEqual(JSON.parse(salvo), relatorio);
  assert.doesNotMatch(salvo, /192\.0\.2\.50|detalhe privado/);
});

test("calcularMetricasCanal mede silêncio e amplitude sem misturar canais", () => {
  assert.deepEqual(calcularMetricasCanal(new Float32Array([0, 0, 0, 0])), {
    rms: 0,
    pico: 0,
    rmsDbfs: null,
    picoDbfs: null,
  });

  const senoide = new Float32Array([0, 0.5, 0, -0.5]);
  const medicao = calcularMetricasCanal(senoide);
  assert.equal(medicao.pico, 0.5);
  assert.equal(medicao.picoDbfs, -6.02);
  assert.ok(medicao.rms > 0.35 && medicao.rms < 0.36);
  assert.ok(medicao.rmsDbfs < -8.9 && medicao.rmsDbfs > -9.2);
});

test("formatarListagemDispositivos destaca mapeamento de par estéreo e lista vazia", () => {
  const texto = formatarListagemDispositivos({
    operacao: "listar",
    biblioteca: "sounddevice",
    asio_disponivel: false,
    entradas: [
      {
        indice: 105,
        nome: "Mic/Line In 27/28 (3- Soundcraft MADI-USB Combo card)",
        api: "Windows WASAPI",
        canais: 2,
        taxa_padrao_hz: 48000,
        padrao_api: false,
      },
    ],
  });
  assert.match(texto, /ASIO disponível: não/);
  assert.match(texto, /\[105\] Mic\/Line In 27\/28/);
  assert.match(texto, /\(Ch 1 = 27, Ch 2 = 28\)/);

  const vazio = formatarListagemDispositivos({
    operacao: "listar",
    biblioteca: "sounddevice",
    asio_disponivel: false,
    entradas: [],
  });
  assert.match(vazio, /Nenhum dispositivo de entrada encontrado/);
});

test("formatarMedicaoCanais preserva canais separados e identifica silêncio em um canal", () => {
  const texto = formatarMedicaoCanais({
    operacao: "medir",
    dispositivo: { indice: 105, nome: "Mic/Line In 27/28", api: "Windows WASAPI" },
    formato: { taxa_hz: 48000, canais_dispositivo: 2 },
    duracao_observada_ms: 1002,
    descontinuidades: 0,
    canais: [
      { canal: 1, rms: 0, pico: 0, rms_dbfs: null, pico_dbfs: null },
      { canal: 2, rms: 0.1, pico: 0.25, rms_dbfs: -20, pico_dbfs: -12.04 },
    ],
  });
  assert.match(texto, /Canal 1:.*-inf dBFS/);
  assert.match(texto, /Canal 2:.*-20\.0 dBFS.*Pico -12\.0 dBFS/);
});

test("executarDiagnosticoUsb delega para backend simulado e trata erros sem vazar detalhes", async () => {
  let chamada;
  const relatorio = await executarDiagnosticoUsb(
    {
      operacao: "medir",
      dispositivo: "105",
      api: "WASAPI",
      duracaoMs: 1000,
      blocoMs: 100,
      canal: 2,
      aoVivo: true,
      json: false,
      python: "python-falso",
    },
    {
      executarPython(executavel, args, opts) {
        chamada = { executavel, args, opts };
        return Promise.resolve({
          codigo: 0,
          stdout: JSON.stringify({
            resultado: "ok",
            operacao: "medir",
            dispositivo: { indice: 105, nome: "Mic/Line In 27/28", api: "Windows WASAPI" },
            formato: { taxa_hz: 48000, canais_dispositivo: 2, canais_medidos: [2] },
            duracao_observada_ms: 1000,
            descontinuidades: 0,
            canais: [{ canal: 2, rms: 0.05, pico: 0.12, rms_dbfs: -26.02, pico_dbfs: -18.42 }],
          }),
        });
      },
    },
  );
  assert.equal(chamada.executavel, "python-falso");
  assert.equal(chamada.opts.herdarStderr, true);
  assert.ok(chamada.args.includes("--ao-vivo"));
  assert.ok(chamada.args.includes("--canal"));
  assert.equal(relatorio.resultado, "ok");
  assert.equal(relatorio.canais[0].canal, 2);

  const erroBackend = await executarDiagnosticoUsb(
    { operacao: "listar", json: true, python: "python-falso" },
    {
      executarPython() {
        return Promise.resolve({
          codigo: 1,
          stdout: JSON.stringify({ resultado: "erro", motivo: "dispositivo_nao_encontrado" }),
        });
      },
    },
  );
  assert.deepEqual(erroBackend, { resultado: "erro", motivo: "dispositivo_nao_encontrado" });

  const saidaCorrompida = await executarDiagnosticoUsb(
    { operacao: "listar", json: true, python: "python-falso" },
    {
      executarPython() {
        return Promise.resolve({ codigo: 1, stdout: "Traceback segredo@local" });
      },
    },
  );
  assert.deepEqual(saidaCorrompida, { resultado: "erro", motivo: "saida_invalida_backend" });
});

test("executarDiagnosticoUsb grava relatório JSON dentro da raiz quando --salvar é informado", async () => {
  const raiz = path.resolve("raiz-simulada");
  let gravado;
  const relatorio = await executarDiagnosticoUsb(
    {
      operacao: "medir",
      dispositivo: "110",
      duracaoMs: 1000,
      blocoMs: 100,
      aoVivo: true,
      json: false,
      salvar: "logs/t2-ch19.json",
      python: "python-falso",
    },
    {
      raiz,
      executarPython() {
        return Promise.resolve({
          codigo: 0,
          stdout: JSON.stringify({
            resultado: "ok",
            operacao: "medir",
            dispositivo: { indice: 110, nome: "Mic/Line In 29/30", api: "Windows WASAPI" },
            formato: { taxa_hz: 48000, canais_dispositivo: 2, canais_medidos: [1, 2] },
            duracao_observada_ms: 1000,
            descontinuidades: 0,
            canais: [
              { canal: 1, rms: 0.08, pico: 0.2, rms_dbfs: -21.94, pico_dbfs: -13.98 },
              { canal: 2, rms: 0, pico: 0, rms_dbfs: null, pico_dbfs: null },
            ],
          }),
        });
      },
      escreverArquivo(destino, conteudo) {
        gravado = { destino, conteudo };
      },
    },
  );

  assert.equal(relatorio.resultado, "ok");
  assert.equal(gravado.destino, path.join(raiz, "logs", "t2-ch19.json"));
  const salvo = JSON.parse(gravado.conteudo);
  assert.equal(salvo.canais[0].canal, 1);
  assert.equal(salvo.canais[1].rms_dbfs, null);

  assert.throws(() => resolverCaminhoSalvar(raiz, "../escape.json"), TypeError);
});
