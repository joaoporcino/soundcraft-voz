#!/usr/bin/env node
import { randomUUID } from "node:crypto";
import { appendFile, mkdir, mkdtemp, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { criarRepositorioRegistroJsonl } from "../src/integracoes/registro-piloto-jsonl.js";
import { criarMesaUiSimulada, ESTADO_BASE } from "../test/fixtures/mesa-ui-simulada.js";
import { criarPilotoVozParakeetSimulado } from "../src/aplicacao/composicao-retorno-simulado.js";

const TAMANHO_MAXIMO_AUDIO = 3 * 1024 * 1024;
const PRAZO_CARGA_MS = 60_000;
const PRAZO_TRANSCRICAO_MS = 5_000;
const PRAZO_MESA_MS = 5_000;

function ajuda() {
  return `Mede o piloto local Parakeet + Jev simulado + WebSocket loopback.

Uso:
  node scripts/medir-parakeet-piloto.js [opções]

Opções:
  --config ARQUIVO       Configuração fictícia (usa a primeira pessoa e a primeira fonte)
  --amostras ARQUIVO     JSON com frases SAPI ou WAV marcado sintetico=true e fim_fala_ms
  --repeticoes N         Repetições por frase (padrão 10)
  --resultados ARQUIVO   JSONL de medição; padrão temporário
  --historico ARQUIVO    JSONL operacional; padrão temporário
  --python CAMINHO       Python 3.12 (ou SOUNDCRAFT_PYTHON)
  --modelo CAMINHO       Diretório ONNX INT8 (ou SOUNDCRAFT_PARAKEET_MODELO)
  --ajuda                Mostra esta ajuda

As frases não vão ao Jev externo. O mock escolhe a opção em memória comparando a
transcrição normalizada com a frase sintética esperada. O arquivo JSONL não contém
texto falado/transcrito nem áudio. Cada efeito confirmado é restaurado e conferido.
`;
}

function argumentos(argv) {
  const resultado = { repeticoes: 10 };
  const nomes = new Map([
    ["--config", "config"], ["--amostras", "amostras"], ["--repeticoes", "repeticoes"],
    ["--resultados", "resultados"], ["--historico", "historico"], ["--python", "python"], ["--modelo", "modelo"],
  ]);
  for (let i = 0; i < argv.length; i += 1) {
    const argumento = argv[i];
    if (argumento === "--ajuda" || argumento === "-h") return { ajuda: true };
    const nome = nomes.get(argumento);
    if (!nome || i + 1 >= argv.length || argv[i + 1].startsWith("--")) {
      throw new Error(`argumento_invalido:${argumento}`);
    }
    resultado[nome] = argv[++i];
  }
  resultado.repeticoes = Number(resultado.repeticoes);
  if (!Number.isSafeInteger(resultado.repeticoes) || resultado.repeticoes < 1 || resultado.repeticoes > 100) {
    throw new Error("repeticoes_deve_ser_de_1_a_100");
  }
  return resultado;
}

const ESCOLHAS_SEM_EFEITO = new Set(["sem_comando", "duvida"]);

function normalizar(texto) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR").replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
}

function lerFormatoWav(dados) {
  if (dados.length < 44 || dados.length > TAMANHO_MAXIMO_AUDIO
    || dados.toString("ascii", 0, 4) !== "RIFF" || dados.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("wav_invalido");
  }
  let posicao = 12;
  let formato;
  let dadosAudio;
  while (posicao + 8 <= dados.length) {
    const id = dados.toString("ascii", posicao, posicao + 4);
    const tamanho = dados.readUInt32LE(posicao + 4);
    const inicio = posicao + 8;
    if (inicio + tamanho > dados.length) throw new Error("wav_truncado");
    if (id === "fmt ") {
      if (tamanho < 16) throw new Error("wav_invalido");
      formato = {
        codigo: dados.readUInt16LE(inicio), canais: dados.readUInt16LE(inicio + 2),
        taxa: dados.readUInt32LE(inicio + 4), bits: dados.readUInt16LE(inicio + 14),
        bloco: dados.readUInt16LE(inicio + 12),
      };
    }
    if (id === "data") dadosAudio = { inicio, tamanho };
    posicao = inicio + tamanho + (tamanho % 2);
  }
  if (!formato || !dadosAudio || formato.codigo !== 1 || formato.canais !== 1 || formato.bits !== 16
    || ![16_000, 48_000].includes(formato.taxa) || formato.bloco !== 2) throw new Error("wav_invalido");
  if (dadosAudio.tamanho === 0 || dadosAudio.tamanho % formato.bloco !== 0) throw new Error("wav_invalido");
  const duracaoMs = dadosAudio.tamanho / formato.bloco / formato.taxa * 1000;
  if (duracaoMs > 30_000) throw new Error("wav_longo_demais");
  return { duracaoMs, dadosAudio, taxa: formato.taxa };
}

export function ultimoQuadroNaoZeroMs(dados) {
  const { duracaoMs, dadosAudio, taxa } = lerFormatoWav(dados);
  let indiceUltimoQuadro = -1;
  for (let deslocamento = 0; deslocamento < dadosAudio.tamanho; deslocamento += 2) {
    if (dados.readInt16LE(dadosAudio.inicio + deslocamento) !== 0) indiceUltimoQuadro = deslocamento / 2;
  }
  return indiceUltimoQuadro < 0 ? 0 : Math.min(duracaoMs, (indiceUltimoQuadro + 1) / taxa * 1000);
}

function wavSilencio(duracaoMs = 600, taxa = 16_000) {
  const tamanho = Math.round(taxa * duracaoMs / 1000) * 2;
  const dados = Buffer.alloc(44 + tamanho);
  dados.write("RIFF", 0); dados.writeUInt32LE(36 + tamanho, 4); dados.write("WAVE", 8);
  dados.write("fmt ", 12); dados.writeUInt32LE(16, 16); dados.writeUInt16LE(1, 20);
  dados.writeUInt16LE(1, 22); dados.writeUInt32LE(taxa, 24); dados.writeUInt32LE(taxa * 2, 28);
  dados.writeUInt16LE(2, 32); dados.writeUInt16LE(16, 34); dados.write("data", 36);
  dados.writeUInt32LE(tamanho, 40);
  return dados;
}

function criarFrasesPadrao(config) {
  const pessoa = config.pessoas[0];
  const canal = config.fontes[0];
  const nome = canal.nomes[0];
  const comando = `aumentar_${canal.canal}`;
  return [
    { id: "frase-01", frase: `Aumente ${nome} no meu retorno, por favor.`, escolha: comando },
    { id: "frase-02", frase: `Pode colocar mais ${nome} no meu retorno.`, escolha: comando },
    { id: "frase-03", frase: `Quero um pouco mais de ${nome} no meu retorno.`, escolha: comando },
    { id: "frase-04", frase: `Sobe ${nome} no meu fone, por favor.`, escolha: comando },
    { id: "frase-05", frase: `Dá para aumentar ${nome} no meu retorno?`, escolha: comando },
  ].map((amostra) => ({ ...amostra, pessoa: pessoa.id, canal: canal.canal }));
}

function criarWavSapi(frase, arquivo) {
  if (process.platform !== "win32") throw new Error("tts_sapi_disponivel_somente_no_windows");
  const fraseBase64 = Buffer.from(frase, "utf8").toString("base64");
  const arquivoBase64 = Buffer.from(arquivo, "utf8").toString("base64");
  const comando = [
    "$ErrorActionPreference='Stop'",
    "Add-Type -AssemblyName System.Speech",
    `$f=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${arquivoBase64}'))`,
    `$t=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${fraseBase64}'))`,
    "$s=New-Object System.Speech.Synthesis.SpeechSynthesizer",
    "$v=$s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Name -eq 'Microsoft Maria Desktop' -and $_.Enabled } | Select-Object -First 1",
    "if(-not $v){throw 'voz_maria_ptbr_ausente'}",
    "$s.SelectVoice('Microsoft Maria Desktop')",
    "$fmt=[System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono)",
    "$s.SetOutputToWaveFile($f,$fmt)", "$s.Speak($t)", "$s.Dispose()",
  ].join("; ");
  const execucao = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", comando], {
    encoding: "utf8", windowsHide: true, timeout: 30_000,
  });
  if (execucao.error || execucao.status !== 0) {
    throw new Error(execucao.stderr?.includes("voz_maria_ptbr_ausente")
      ? "voz_maria_ptbr_ausente" : "falha_sintese_sapi");
  }
}

async function carregarAmostras(caminho, config, pastaTemporaria) {
  const amostras = caminho
    ? JSON.parse(await readFile(resolve(caminho), "utf8")).amostras
    : criarFrasesPadrao(config);
  if (!Array.isArray(amostras) || amostras.length === 0 || amostras.length > 20) {
    throw new Error("amostras_invalidas");
  }
  const ids = new Set();
  const frases = new Map();
  for (let indice = 0; indice < amostras.length; indice += 1) {
    const amostra = amostras[indice];
    if (!amostra || typeof amostra.id !== "string" || !/^[A-Za-z0-9_-]{1,50}$/.test(amostra.id)
      || ids.has(amostra.id) || typeof amostra.frase !== "string" || amostra.frase.trim() === ""
      || typeof amostra.escolha !== "string"
      || !(/^(?:aumentar|diminuir)_\d+$/.test(amostra.escolha) || ESCOLHAS_SEM_EFEITO.has(amostra.escolha))) {
      throw new Error(`amostra_invalida:${indice}`);
    }
    ids.add(amostra.id);
    const fraseNormalizada = normalizar(amostra.frase);
    if (frases.has(fraseNormalizada)) throw new Error("frases_sinteticas_duplicadas");
    frases.set(fraseNormalizada, amostra.escolha);
    const canal = ESCOLHAS_SEM_EFEITO.has(amostra.escolha)
      ? config.fontes[0].canal : Number(amostra.escolha.split("_")[1]);
    const pessoa = amostra.pessoa ?? config.pessoas[0]?.id;
    if (pessoa !== config.pessoas[0].id || canal !== config.fontes[0].canal
      || (amostra.canal !== undefined && amostra.canal !== canal)) throw new Error(`alvo_amostra_invalido:${amostra.id}`);
    amostra.pessoa = pessoa;
    amostra.canal = canal;
    if (amostra.arquivo) {
      if (amostra.sintetico !== true) throw new Error(`audio_precisa_ser_declarado_sintetico:${amostra.id}`);
      amostra.caminho = resolve(dirname(resolve(caminho)), amostra.arquivo);
      amostra.audio = await readFile(amostra.caminho);
      const { duracaoMs } = lerFormatoWav(amostra.audio);
      if (!Number.isFinite(amostra.fim_fala_ms) || amostra.fim_fala_ms < 0 || amostra.fim_fala_ms > duracaoMs) {
        throw new Error(`fim_fala_ms_invalido:${amostra.id}`);
      }
      amostra.duracao_ms = duracaoMs;
      amostra.fonte_audio = "wav_sintetico_declarado";
    } else {
      const wavPath = join(pastaTemporaria, `${amostra.id}.wav`);
      criarWavSapi(amostra.frase, wavPath);
      amostra.audio = await readFile(wavPath);
      const { duracaoMs } = lerFormatoWav(amostra.audio);
      amostra.fim_fala_ms = ultimoQuadroNaoZeroMs(amostra.audio);
      amostra.duracao_ms = duracaoMs;
      amostra.fonte_audio = "microsoft_maria_sapi";
      amostra.metodo_fim_fala = "ultimo_quadro_pcm16_nao_zero_proxy_sintetica_nao_vad";
    }
    if (!Number.isFinite(amostra.fim_fala_ms) || amostra.audio.length > TAMANHO_MAXIMO_AUDIO) {
      throw new Error(`audio_amostra_invalido:${amostra.id}`);
    }
  }
  return { amostras, frases };
}

function lerLinhaMesa(texto, callback) {
  for (const linha of texto.split("\n")) {
    const encontrado = /^SETD\^i\.(\d+)\.aux\.(\d+)\.value\^(-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)$/.exec(linha);
    if (encontrado) callback({ canal: Number(encontrado[1]) + 1, aux: Number(encontrado[2]) + 1, valor: Number(encontrado[3]) });
  }
}

function abrirObservador(endereco) {
  const [host, porta] = endereco.split(":");
  const socket = new WebSocket(`ws://${host}:${porta}`);
  const eventos = [];
  const valores = new Map();
  let erro;
  socket.addEventListener("message", ({ data }) => {
    lerLinhaMesa(String(data).replace(/^3:::/, ""), ({ canal, aux, valor }) => {
      const chave = `${canal}:${aux}`;
      valores.set(chave, valor);
      eventos.push({ chave, valor, instante: performance.now() });
    });
  });
  socket.addEventListener("error", () => { erro = new Error("observador_ws_falhou"); });
  async function esperarInicial(canal, aux) {
    const chave = `${canal}:${aux}`;
    const limite = performance.now() + 5000;
    while (!valores.has(chave)) {
      if (erro) throw erro;
      if (performance.now() > limite) throw new Error("observacao_inicial_excedida");
      await new Promise((resolveDelay) => setTimeout(resolveDelay, 10));
    }
    return valores.get(chave);
  }
  async function esperarValor(canal, aux, valor, desde, prazoMs) {
    const chave = `${canal}:${aux}`;
    const limite = performance.now() + prazoMs;
    while (performance.now() <= limite) {
      if (erro) throw erro;
      const evento = eventos.findLast((item) => item.chave === chave && item.instante >= desde
        && Math.abs(item.valor - valor) <= 0.000001);
      if (evento) return evento;
      await new Promise((resolveDelay) => setTimeout(resolveDelay, 5));
    }
    return null;
  }
  return {
    esperarInicial, esperarValor,
    fechar() { socket.close(); },
  };
}

function criarCapacidades(config) {
  return ({ canal, aux, geracao }) => [{
    mesa: { tipo: "modelo.equipamento_mesa", id: config.mesa.endereco, escopo: "simulacao" },
    recurso: `envio:${canal}:${aux}`,
    operacao: { id: "nivel_envio", direcao: "escrita" },
    contextoAvaliacao: { adapter: "soundcraft-ui-fork", geracao },
    suporteMesa: "suportado", suporteAdapter: "suportado",
    restricoes: { unidade: "linear", minimo: 0, maximo: 1 },
    evidencia: [{ origem: "fixture", metodo: "simulacao", afirmacao: "Suporte declarado pelo simulador local", escopo: {} }],
  }];
}

export function resumo(valores) {
  const ordenados = [...valores].sort((a, b) => a - b);
  const percentil = (p) => ordenados.length ? ordenados[Math.ceil(p * ordenados.length) - 1] : null;
  return {
    n: valores.length,
    mediana_ms: valores.length ? (ordenados[Math.floor((valores.length - 1) / 2)]
      + ordenados[Math.ceil((valores.length - 1) / 2)]) / 2 : null,
    p95_ms: percentil(0.95),
    maximo_ms: ordenados.at(-1) ?? null,
  };
}

export function atrasoAteEntrega(duracaoMs, fimFalaMs) {
  if (!Number.isFinite(duracaoMs) || !Number.isFinite(fimFalaMs) || duracaoMs < 0 || fimFalaMs < 0) {
    throw new TypeError("marco_sintetico_invalido");
  }
  return Math.max(0, duracaoMs - fimFalaMs);
}

async function executar(opcoes) {
  const diretorioTemporario = await mkdtemp(join(tmpdir(), "soundcraft-parakeet-medicao-"));
  const arquivoResultados = opcoes.resultados ? resolve(opcoes.resultados) : join(diretorioTemporario, "medicao.jsonl");
  const arquivoHistorico = opcoes.historico ? resolve(opcoes.historico) : join(diretorioTemporario, "historico-piloto.jsonl");
  const normalizarArquivo = (arquivo) => process.platform === "win32" ? arquivo.toLowerCase() : arquivo;
  if (normalizarArquivo(arquivoResultados) === normalizarArquivo(arquivoHistorico)) {
    throw new Error("relatorio_e_historico_exigem_arquivos_distintos");
  }
  await mkdir(dirname(arquivoResultados), { recursive: true });
  await mkdir(dirname(arquivoHistorico), { recursive: true });
  let mesa;
  let observador;
  let piloto;
  let repositorioHistorico;
  let codigoSaida = 0;
  try {
    const caminhoPython = opcoes.python ?? process.env.SOUNDCRAFT_PYTHON;
    const caminhoModelo = opcoes.modelo ?? process.env.SOUNDCRAFT_PARAKEET_MODELO;
    if (!caminhoPython || !caminhoModelo) throw new Error("configure_SOUNDCRAFT_PYTHON_e_SOUNDCRAFT_PARAKEET_MODELO");
    if (process.env.SOUNDCRAFT_PYTHONPATH) process.env.PYTHONPATH = process.env.SOUNDCRAFT_PYTHONPATH;
    let config;
    if (opcoes.config) config = JSON.parse(await readFile(resolve(opcoes.config), "utf8"));
    else {
      config = {
        mesa: { endereco: "127.0.0.1:0", biblioteca: "fork-fixado" },
        pessoas: [{ id: "pessoa-teste", nome: "Pessoa sintética", aux_retorno: 3 }],
        fontes: [{ canal: 4, nomes: ["violão"] }],
        travas: { passo: 5, passo_maximo: 10, teto: 80, comandos_por_minuto: 120, duracao_maxima_fala_ms: 8000 },
        transcricao: { modelo: "parakeet-ptbr-int8" },
        registro: { guardar_texto: false },
      };
    }
    if (!config?.pessoas?.length || !config?.fontes?.length || config.registro?.guardar_texto !== false) {
      throw new Error("config_requer_pessoa_fonte_e_guardar_texto_false");
    }
    const canal = config.fontes[0].canal;
    const aux = config.pessoas[0].aux_retorno;
    const nivelInicial = 0.5;
    const palavraNivel = `i.${canal - 1}.aux.${aux - 1}.value`;
    mesa = criarMesaUiSimulada({ estado: ESTADO_BASE, sobrescritas: { [palavraNivel]: nivelInicial }, eco: true });
    const porta = await mesa.listen({ host: "127.0.0.1" });
    config.mesa = { ...config.mesa, endereco: `127.0.0.1:${porta}`, biblioteca: "fork-fixado" };
    config.travas = { ...config.travas, comandos_por_minuto: Math.max(config.travas?.comandos_por_minuto ?? 0, opcoes.repeticoes * 2 + 4) };
    config.registro = { ...config.registro, guardar_texto: false };
    observador = abrirObservador(config.mesa.endereco);
    const primeiraObservacao = await observador.esperarInicial(canal, aux);
    if (Math.abs(primeiraObservacao - nivelInicial) > 0.000001) throw new Error("estado_simulado_inicial_divergente");

    let registroCorrente;
    repositorioHistorico = criarRepositorioRegistroJsonl({ caminho: arquivoHistorico });
    await repositorioHistorico.iniciar();
    const gravarHistorico = async (item) => {
      if (Object.hasOwn(item, "texto") || Object.hasOwn(item, "audio")) throw new Error("historico_contem_dado_proibido");
      await repositorioHistorico.registrar(item);
      registroCorrente = item;
    };
    const escolhaPorFrase = new Map();
    let pacoteAmostras;

    // O fake Jev fica dentro do processo e nunca abre uma conexão externa.
    let chamadasJev = 0;
    let ultimaTranscricao;
    const fetchImpl = async (_url, pedido) => {
      chamadasJev += 1;
      const corpo = JSON.parse(pedido.body);
      const frase = normalizar(corpo.state?.pedido ?? "");
      ultimaTranscricao = frase;
      const escolha = escolhaPorFrase.get(frase) ?? "duvida";
      return Response.json({ answers: { comando: { type: "choice", choice: escolha } } });
    };
    piloto = criarPilotoVozParakeetSimulado({
      config, python: resolve(caminhoPython), modelo: resolve(caminhoModelo),
      prazoCargaMs: PRAZO_CARGA_MS, prazoTranscricaoMs: PRAZO_TRANSCRICAO_MS, prazoMesaMs: PRAZO_MESA_MS,
      autorizarAjuste: async () => true,
      criarAcessoRestauracao: () => async () => true,
      consultarCapacidades: criarCapacidades(config),
      verificarEvidencias: (itens) => itens.every(({ origem }) => origem === "fixture"),
      fetchImpl,
      gravarHistorico,
    });
    if (!piloto) throw new Error("composicao_invalida");

    const inicioCarga = performance.now();
    const resultadoCarga = await piloto.iniciar();
    const cargaFriaMs = performance.now() - inicioCarga;
    await appendFile(arquivoResultados, `${JSON.stringify({
      tipo: "inicializacao", iniciado_em: new Date().toISOString(), carga_fria_ms: cargaFriaMs,
      estado: resultadoCarga?.estado ?? "falha", prazo_ms: PRAZO_CARGA_MS,
    })}\n`, "utf8");
    if (resultadoCarga?.estado !== "pronto") throw new Error(`falha_inicializacao:${resultadoCarga?.motivo ?? resultadoCarga?.estado ?? "desconhecida"}`);

    const pronta = await piloto.aguardarObservacao({ canal, aux });
    if (pronta?.estado !== "observado") throw new Error("mesa_nao_observada_apos_conectar");
    pacoteAmostras = await carregarAmostras(opcoes.amostras, config, diretorioTemporario);
    for (const amostra of pacoteAmostras.amostras) escolhaPorFrase.set(normalizar(amostra.frase), amostra.escolha);

    let silencio;
    registroCorrente = undefined;
    const escritasAntesSilencio = mesa.comandos.length;
    const chamadasAntesSilencio = chamadasJev;
    const inicioSilencio = performance.now();
    silencio = await piloto.processarAudio({
      audio: wavSilencio(), solicitacao: randomUUID(), consentimento: true,
      pessoa: config.pessoas[0].id, autorizarJev: true, prazoMs: PRAZO_TRANSCRICAO_MS,
    });
    const duracaoSilencioMs = performance.now() - inicioSilencio;
    const semEfeitoSilencio = mesa.comandos.length === escritasAntesSilencio;
    const chamadasSilencio = chamadasJev - chamadasAntesSilencio;
    await appendFile(arquivoResultados, `${JSON.stringify({
      tipo: "cenario_silencio", estado: silencio?.estado, motivo: silencio?.motivo,
      duracao_ms: duracaoSilencioMs, chamadas_jev: chamadasSilencio, escritas_mesa: mesa.comandos.length - escritasAntesSilencio,
      correto: silencio?.estado === "sem_fala" && semEfeitoSilencio && chamadasSilencio === 0,
    })}\n`, "utf8");
    if (silencio?.estado !== "sem_fala" || !semEfeitoSilencio || chamadasSilencio !== 0) throw new Error("silencio_nao_recusado_sem_efeito");

    const latencias = [];
    const latenciasEtapa = { transcricao: [], interpretacao: [], execucao: [] };
    let efeitosAteDoisSegundos = 0;
    let tentativas = 0;
    let recusasEsperadas = 0;
    let recusasSemEscrita = 0;
    let transcricoesFieis = 0;
    for (const amostra of pacoteAmostras.amostras) {
      for (let repeticao = 1; repeticao <= opcoes.repeticoes; repeticao += 1) {
        tentativas += 1;
        ultimaTranscricao = undefined;
        const esperaEfeito = !ESCOLHAS_SEM_EFEITO.has(amostra.escolha);
        if (!esperaEfeito) recusasEsperadas += 1;
        const ciclosInicio = mesa.comandos.length;
        registroCorrente = undefined;
        const inicio = performance.now();
        const instanteInicio = new Date().toISOString();
        const esperaAteEntregaMs = atrasoAteEntrega(amostra.duracao_ms, amostra.fim_fala_ms);
        const chamadasAntesPedido = chamadasJev;
        if (esperaAteEntregaMs > 0) await new Promise((resolveDelay) => setTimeout(resolveDelay, esperaAteEntregaMs));
        const resultado = await piloto.processarAudio({
          audio: amostra.audio, solicitacao: randomUUID(), consentimento: true,
          pessoa: amostra.pessoa, autorizarJev: true, prazoMs: PRAZO_TRANSCRICAO_MS,
        });
        const duracaoAteRespostaMs = performance.now() - inicio;
        const registroPedido = registroCorrente;
        const estado = resultado?.estado ?? "falha";
        const transcricaoFiel = ultimaTranscricao === normalizar(amostra.frase);
        if (transcricaoFiel) transcricoesFieis += 1;
        const aplicado = ["observado", "aplicado_simulado"].includes(estado)
          && Number.isFinite(resultado?.posterior) && Number.isFinite(resultado?.anterior);
        let eventoAck;
        let eventoIndependente;
        let restauracao;
        let restauracaoIndependente;
        let latenciaFimFalaAteEfeitoMs;
        let ackControladorMs;
        let restaurado = false;
        const framesPedido = mesa.comandos.slice(ciclosInicio);
        const recusaConfere = !esperaEfeito && ESCOLHAS_SEM_EFEITO.has(estado) && framesPedido.length === 0;
        if (recusaConfere) recusasSemEscrita += 1;
        if (aplicado && esperaEfeito) {
          const intencao = amostra.escolha.split("_")[0];
          const passo = config.travas.passo;
          const nivelEsperadoPontos = nivelInicial * 100 + (intencao === "aumentar" ? passo : -passo);
          const valorEsperado = nivelEsperadoPontos / 100;
          eventoAck = await piloto.aguardarObservacao({ canal, aux });
          ackControladorMs = performance.now() - inicio;
          eventoIndependente = await observador.esperarValor(canal, aux, valorEsperado, inicio, PRAZO_MESA_MS);
          const ackConfere = eventoAck?.estado === "observado"
            && Math.abs(eventoAck.valor - valorEsperado) <= 0.000001;
          const destinoConfere = resultado.destino?.pessoa === amostra.pessoa
            && resultado.destino?.canal === canal && resultado.destino?.aux === aux;
          const historicoConfere = registroPedido?.intencao === amostra.escolha.split("_")[0]
            && registroPedido.alvo?.canal === canal && registroPedido.alvo?.aux === aux;
          const frameEsperado = `3:::SETD^i.${canal - 1}.aux.${aux - 1}.value^${valorEsperado}`;
          const nivelResultConfere = resultado.anterior === nivelInicial * 100
            && resultado.posterior === nivelEsperadoPontos;
          if (ackConfere && eventoIndependente && nivelResultConfere) {
            latenciaFimFalaAteEfeitoMs = eventoIndependente.instante - inicio;
            latencias.push(latenciaFimFalaAteEfeitoMs);
            if (latenciaFimFalaAteEfeitoMs <= 2000) efeitosAteDoisSegundos += 1;
          }
          const efeitoConfere = destinoConfere && historicoConfere && nivelResultConfere && ackConfere
            && Boolean(eventoIndependente) && framesPedido.length === 1 && framesPedido[0] === frameEsperado;
          const inicioRestauracao = performance.now();
          const escritasAntesRestaurar = mesa.comandos.length;
          restauracao = await piloto.restaurar(amostra.pessoa);
          if (["observado", "aplicado_simulado"].includes(restauracao?.estado)) {
            const restauracaoAck = await piloto.aguardarObservacao({ canal, aux });
            const restauracaoEsperada = resultado.anterior / 100;
            restauracaoIndependente = await observador.esperarValor(
              canal, aux, restauracaoEsperada, inicioRestauracao, PRAZO_MESA_MS,
            );
            const restauracaoConfere = restauracaoAck?.estado === "observado"
              && Math.abs(restauracaoAck.valor - resultado.anterior / 100) <= 0.000001;
            const frameRestauracao = `3:::SETD^i.${canal - 1}.aux.${aux - 1}.value^${resultado.anterior / 100}`;
            restaurado = restauracaoConfere && Boolean(restauracaoIndependente)
              && mesa.comandos.length - escritasAntesRestaurar === 1
              && mesa.comandos.at(-1) === frameRestauracao;
          }
          if (!restaurado) throw new Error(`restauracao_nao_confirmada:${amostra.id}:${repeticao}`);
          if (!efeitoConfere) throw new Error(`efeito_nao_confirmado:${amostra.id}:${repeticao}`);
        }

        const etapasAmostra = {};
        for (const etapa of Object.keys(latenciasEtapa)) {
          const evento = registroPedido?.ciclos?.find(({ etapa: nome }) => nome === etapa);
          const valor = Number.isFinite(evento?.duracao_ms) ? evento.duracao_ms : null;
          etapasAmostra[etapa] = valor;
          if (valor !== null) latenciasEtapa[etapa].push(valor);
        }
        const cicloTempo = registroPedido?.ciclos?.reduce((total, evento) => total + (evento.duracao_ms ?? 0), 0);
        const linha = {
          tipo: "amostra", id: amostra.id, repeticao, fonte_audio: amostra.fonte_audio,
          duracao_audio_ms: amostra.duracao_ms, fim_fala_ms: amostra.fim_fala_ms,
          metodo_fim_fala: amostra.metodo_fim_fala ?? "offset_declarado_pelo_responsavel_da_amostra_sintetica",
          comando_esperado: amostra.escolha, canal, aux, pessoa_id: amostra.pessoa,
          transcricao_fiel: transcricaoFiel, recusa_sem_escrita: recusaConfere,
          chamadas_jev: chamadasJev - chamadasAntesPedido,
          iniciado_em: instanteInicio, espera_ate_entrega_buffer_ms: esperaAteEntregaMs,
          latencia_fim_fala_ate_resposta_ms: duracaoAteRespostaMs,
          latencia_fim_fala_ate_efeito_ms: latenciaFimFalaAteEfeitoMs,
          latencia_ate_ack_controlador_ms: ackControladorMs ?? null,
          latencia_ate_observacao_independente_ms: eventoIndependente ? eventoIndependente.instante - inicio : null,
          etapas_ms: etapasAmostra,
          ciclos_registrados_ms: Number.isFinite(cicloTempo) ? cicloTempo : null,
          estado: estado, anterior: resultado?.anterior ?? null, posterior: resultado?.posterior ?? null,
          observacao_controlador: eventoAck?.estado ?? null,
          observacao_independente: Boolean(eventoIndependente), restauracao_observada: restaurado,
          estado_restauracao: restauracao?.estado ?? null, escritas_mesa: mesa.comandos.length - ciclosInicio,
          dentro_de_2_s: Number.isFinite(latenciaFimFalaAteEfeitoMs) && latenciaFimFalaAteEfeitoMs <= 2000,
        };
        await appendFile(arquivoResultados, `${JSON.stringify(linha)}\n`, "utf8");
        if (!esperaEfeito && framesPedido.length) throw new Error(`escrita_indevida:${amostra.id}:${repeticao}`);
      }
    }

    const resumoLatencias = resumo(latencias);
    const efeitosEsperados = tentativas - recusasEsperadas;
    const falhas = tentativas - latencias.length - recusasSemEscrita;
    const resumoFinal = {
      tipo: "resumo", amostras: pacoteAmostras.amostras.length, repeticoes_por_amostra: opcoes.repeticoes,
      tentativas, n_efeitos_observados: latencias.length, falhas,
      recusas_esperadas: recusasEsperadas, recusas_sem_escrita: recusasSemEscrita,
      transcricoes_fieis: transcricoesFieis,
      acertos_de_efeito_ate_2_s: efeitosAteDoisSegundos,
      taxa_efeito_ate_2_s: efeitosEsperados ? efeitosAteDoisSegundos / efeitosEsperados : null,
      latencia_fim_fala_ate_efeito: resumoLatencias,
      latencia_por_etapa: Object.fromEntries(Object.entries(latenciasEtapa).map(([etapa, valores]) => [etapa, resumo(valores)])),
      carga_fria_ms: cargaFriaMs, carga_fria: resumo([cargaFriaMs]), n_falhas_carga: 0,
      metodo_fim_fala: "marco monotônico antes da espera restante até entregar o WAV (duração menos fim_fala_ms); SAPI: último quadro PCM16 não nulo, proxy sintética, não VAD",
      percentil: "nearest-rank; p95 = elemento de índice ceil(0,95*n)-1; mediana = média dos dois elementos centrais quando n par",
      comparacao_proposta_2_s: { abaixo_ou_igual: efeitosAteDoisSegundos, base: efeitosEsperados, limite_ms: 2000 },
      silencio: { estado: silencio.estado, duracao_ms: duracaoSilencioMs, sem_escritas: semEfeitoSilencio },
      modo: "Parakeet local + Jev determinístico em memória + mesa loopback + WebSocket observador passivo",
    };
    await appendFile(arquivoResultados, `${JSON.stringify(resumoFinal)}\n`, "utf8");
    console.log(JSON.stringify({ arquivo_resultados: arquivoResultados, historico_piloto: arquivoHistorico, resumo: resumoFinal }, null, 2));
    if (falhas > 0) codigoSaida = 1;
  } catch (erro) {
    codigoSaida = 1;
    console.error(`falha_medicao:${erro?.message ?? "desconhecida"}`);
    console.error(`resultados_parciais:${arquivoResultados}`);
  } finally {
    observador?.fechar();
    if (piloto) await piloto.encerrar();
    if (mesa) await mesa.close();
    if (!opcoes.resultados) console.error(`arquivos_temporarios:${diretorioTemporario}`);
  }
  return codigoSaida;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    const opcoes = argumentos(process.argv.slice(2));
    if (opcoes.ajuda) console.log(ajuda());
    else process.exitCode = await executar(opcoes);
  } catch (erro) {
    console.error(`${erro?.message ?? "erro"}\n\n${ajuda()}`);
    process.exitCode = 2;
  }
}
