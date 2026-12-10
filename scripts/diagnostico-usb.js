import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { isIPv4 } from "node:net";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const DURACAO_MIN_MS = 250;
export const DURACAO_MAX_MS = 120_000;
export const BLOCO_MIN_MS = 20;
export const BLOCO_MAX_MS = 1_000;
export const AMOSTRAGEM_MIN_HZ = 8_000;
export const AMOSTRAGEM_MAX_HZ = 192_000;
export const CANAL_MAXIMO = 64;
const PISO_DBFS = -120;
const PRAZO_OBSERVACAO_MESA_MS = 3000;

const OPCOES_COM_VALOR = new Set([
  "--dispositivo",
  "--api",
  "--duracao-ms",
  "--bloco-ms",
  "--amostragem",
  "--canal",
  "--canais",
  "--mesa-ip",
  "--mesa-canais",
  "--salvar",
  "--python",
]);
const OPCOES_FLAG = new Set(["--listar", "--json", "--ao-vivo", "--ajuda", "--help"]);

function caminhoRelativoSeguro(caminho) {
  if (typeof caminho !== "string" || caminho.trim() === "") return false;
  if (path.isAbsolute(caminho) || /^[a-z]:/i.test(caminho) || caminho.startsWith("/") || caminho.startsWith("\\")) {
    return false;
  }
  const partes = caminho.split(/[\\/]/);
  if (partes.some((p) => p === "" || p === "." || p === "..")) return false;
  return true;
}

export function resolverCaminhoSalvar(raiz, caminhoRelativo) {
  if (!caminhoRelativoSeguro(caminhoRelativo)) throw new TypeError("caminho_salvar_invalido");
  const destino = path.resolve(raiz, caminhoRelativo);
  const rel = path.relative(raiz, destino);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new TypeError("caminho_salvar_invalido");
  }
  return destino;
}

function gravarArquivoJson(destino, conteudo) {
  mkdirSync(path.dirname(destino), { recursive: true });
  writeFileSync(destino, conteudo, "utf8");
}

function inteiroPositivo(valor, nomeErro) {
  if (typeof valor !== "string" || !/^[1-9]\d*$/.test(valor)) throw new TypeError(nomeErro);
  const numero = Number(valor);
  if (!Number.isSafeInteger(numero)) throw new TypeError(nomeErro);
  return numero;
}

/** Analisa e valida argumentos da CLI sem aceitar opções desconhecidas ou ambíguas. */
export function argumentosCli(argv) {
  if (!Array.isArray(argv)) throw new TypeError("argumentos_invalidos");
  const valores = new Map();
  const flags = new Set();

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (typeof token !== "string") throw new TypeError("argumentos_invalidos");
    if (OPCOES_FLAG.has(token)) {
      if (flags.has(token)) throw new TypeError("argumentos_invalidos");
      flags.add(token);
      continue;
    }
    if (OPCOES_COM_VALOR.has(token)) {
      if (valores.has(token)) throw new TypeError("argumentos_invalidos");
      const proximo = argv[++i];
      if (typeof proximo !== "string" || proximo.trim() === "" || proximo.startsWith("--")) {
        throw new TypeError("argumentos_invalidos");
      }
      valores.set(token, proximo);
      continue;
    }
    throw new TypeError("argumentos_invalidos");
  }

  if (flags.has("--ajuda") || flags.has("--help")) {
    return { operacao: "ajuda", json: flags.has("--json") };
  }

  const python = valores.get("--python");
  if (python !== undefined && python.trim() === "") throw new TypeError("python_invalido");

  const salvar = valores.get("--salvar");
  if (salvar !== undefined && !caminhoRelativoSeguro(salvar)) throw new TypeError("caminho_salvar_invalido");

  if (flags.has("--listar")) {
    if (valores.has("--dispositivo") || valores.has("--duracao-ms") || valores.has("--bloco-ms") ||
      valores.has("--amostragem") || valores.has("--canal") || valores.has("--canais") ||
      valores.has("--mesa-ip") || valores.has("--mesa-canais") || flags.has("--ao-vivo")) {
      throw new TypeError("argumentos_invalidos");
    }
    return {
      operacao: "listar",
      json: flags.has("--json"),
      ...(salvar ? { salvar } : {}),
      ...(python ? { python } : {}),
    };
  }

  const dispositivo = valores.get("--dispositivo");
  if (!dispositivo) throw new TypeError("dispositivo_obrigatorio");

  const duracaoMs = valores.has("--duracao-ms")
    ? inteiroPositivo(valores.get("--duracao-ms"), "duracao_invalida")
    : 5000;
  if (duracaoMs < DURACAO_MIN_MS || duracaoMs > DURACAO_MAX_MS) throw new TypeError("duracao_invalida");

  const blocoMs = valores.has("--bloco-ms")
    ? inteiroPositivo(valores.get("--bloco-ms"), "bloco_invalido")
    : 100;
  if (blocoMs < BLOCO_MIN_MS || blocoMs > BLOCO_MAX_MS) throw new TypeError("bloco_invalido");

  const amostragem = valores.has("--amostragem")
    ? inteiroPositivo(valores.get("--amostragem"), "amostragem_invalida")
    : undefined;
  if (amostragem !== undefined && (amostragem < AMOSTRAGEM_MIN_HZ || amostragem > AMOSTRAGEM_MAX_HZ)) {
    throw new TypeError("amostragem_invalida");
  }

  const canal = valores.has("--canal")
    ? inteiroPositivo(valores.get("--canal"), "canal_invalido")
    : undefined;
  if (canal !== undefined && (canal < 1 || canal > CANAL_MAXIMO)) throw new TypeError("canal_invalido");
  const canais = valores.get("--canais")?.split(",").map((via) => inteiroPositivo(via, "canais_invalidos"));
  if (canais && (canal !== undefined || canais.some((via) => via > CANAL_MAXIMO) ||
    new Set(canais).size !== canais.length)) throw new TypeError("canais_invalidos");

  const mesaIp = valores.get("--mesa-ip");
  const mesaCanais = valores.get("--mesa-canais")?.split(",")
    .map((via) => inteiroPositivo(via, "mesa_canais_invalidos"));
  if ((mesaIp || mesaCanais) && (!isIPv4(mesaIp ?? "") || !mesaCanais ||
    mesaCanais.some((via) => via > 24) || new Set(mesaCanais).size !== mesaCanais.length)) {
    throw new TypeError("estado_mesa_invalido");
  }

  const api = valores.get("--api");
  return {
    operacao: "medir",
    dispositivo,
    ...(api ? { api } : {}),
    duracaoMs,
    blocoMs,
    ...(amostragem !== undefined ? { amostragem } : {}),
    ...(canal !== undefined ? { canal } : {}),
    ...(canais ? { canais } : {}),
    ...(mesaIp ? { mesa: { endereco: mesaIp, canais: mesaCanais } } : {}),
    aoVivo: flags.has("--ao-vivo"),
    json: flags.has("--json"),
    ...(salvar ? { salvar } : {}),
    ...(python ? { python } : {}),
  };
}

/** Calcula RMS, pico e valores em dBFS de um vetor mono de amostras normalizadas [-1, 1]. */
export function calcularMetricasCanal(amostras) {
  if (!amostras || typeof amostras.length !== "number" || amostras.length === 0) {
    return { rms: 0, pico: 0, rmsDbfs: null, picoDbfs: null };
  }
  let soma = 0;
  let pico = 0;
  for (let i = 0; i < amostras.length; i += 1) {
    const v = Number(amostras[i]);
    if (!Number.isFinite(v)) throw new TypeError("amostra_invalida");
    const abs = Math.abs(v);
    soma += v * v;
    if (abs > pico) pico = abs;
  }
  const rms = Math.sqrt(soma / amostras.length);
  const paraDbfs = (amp) => (amp <= 0 ? null : Number(Math.max(20 * Math.log10(amp), PISO_DBFS).toFixed(2)));
  return {
    rms: Number(rms.toFixed(6)),
    pico: Number(pico.toFixed(6)),
    rmsDbfs: paraDbfs(rms),
    picoDbfs: paraDbfs(pico),
  };
}

function extrairParEstereo(nome) {
  const m = /\b(\d{2})\/(\d{2})\b/.exec(nome);
  if (!m) return "";
  return ` (Ch 1 = ${Number(m[1])}, Ch 2 = ${Number(m[2])})`;
}

/** Formata a listagem de entradas de áudio observadas pelo backend. */
export function formatarListagemDispositivos(relatorio) {
  if (!relatorio || relatorio.operacao !== "listar" || !Array.isArray(relatorio.entradas)) {
    throw new TypeError("relatorio_invalido");
  }
  const linhas = [
    `Backend: ${relatorio.biblioteca ?? "desconhecido"} | ASIO disponível: ${relatorio.asio_disponivel ? "sim" : "não"}`,
  ];
  if (relatorio.entradas.length === 0) {
    linhas.push("Nenhum dispositivo de entrada encontrado.");
    return linhas.join("\n");
  }
  for (const d of relatorio.entradas) {
    const padrao = d.padrao_api ? " [padrão da API]" : "";
    const par = d.canais === 2 ? extrairParEstereo(String(d.nome ?? "")) : "";
    linhas.push(`[${d.indice}] ${d.nome} | ${d.api} | ${d.canais} canais | ${d.taxa_padrao_hz} Hz${par}${padrao}`);
  }
  return linhas.join("\n");
}

function formatarDbfs(valor) {
  return typeof valor === "number" && Number.isFinite(valor) ? `${valor.toFixed(1)} dBFS` : "-inf dBFS";
}

function barraNivel(dbfs, largura = 16) {
  if (typeof dbfs !== "number" || !Number.isFinite(dbfs)) return "-".repeat(largura);
  const limitado = Math.max(-60, Math.min(0, dbfs));
  const cheios = Math.round(((limitado + 60) / 60) * largura);
  return "#".repeat(cheios) + "-".repeat(largura - cheios);
}

/** Formata o resultado de medição por canal separado. */
export function formatarMedicaoCanais(relatorio) {
  if (!relatorio || relatorio.operacao !== "medir" || !Array.isArray(relatorio.canais)) {
    throw new TypeError("relatorio_invalido");
  }
  const dev = relatorio.dispositivo ?? {};
  const fmt = relatorio.formato ?? {};
  const linhas = [
    `Dispositivo: [${dev.indice}] ${dev.nome} (${dev.api})`,
    `Formato: ${fmt.taxa_hz} Hz | ${fmt.canais_dispositivo} canais no dispositivo | ${relatorio.duracao_observada_ms} ms | descontinuidades: ${relatorio.descontinuidades ?? 0}`,
  ];
  for (const ch of relatorio.canais) {
    linhas.push(
      `Canal ${ch.canal}: [${barraNivel(ch.rms_dbfs)}] RMS ${formatarDbfs(ch.rms_dbfs)} | Pico ${formatarDbfs(ch.pico_dbfs)} (rms=${ch.rms}, pico=${ch.pico})`,
    );
  }
  return linhas.join("\n");
}

export function caminhoPythonPadrao(raiz, plataforma = process.platform) {
  const candidato = plataforma === "win32"
    ? path.join(raiz, ".venv", "Scripts", "python.exe")
    : path.join(raiz, ".venv", "bin", "python");
  if (existsSync(candidato)) return candidato;
  return plataforma === "win32" ? "python" : "python3";
}

function montarArgsPython(parametros, scriptPath) {
  if (parametros.operacao === "listar") {
    return [scriptPath, "--listar", "--json"];
  }
  const args = [
    scriptPath,
    "--dispositivo", parametros.dispositivo,
    "--duracao-ms", String(parametros.duracaoMs),
    "--bloco-ms", String(parametros.blocoMs),
    "--json",
  ];
  if (parametros.api) args.push("--api", parametros.api);
  if (parametros.amostragem !== undefined) args.push("--amostragem", String(parametros.amostragem));
  if (parametros.canal !== undefined) args.push("--canal", String(parametros.canal));
  if (parametros.canais) args.push("--canais", parametros.canais.join(","));
  if (parametros.aoVivo && !parametros.json) args.push("--ao-vivo");
  return args;
}

function executarSubprocesso(executavel, args, { herdarStderr, habilitarAsio, prazoMs = 0 }) {
  return new Promise((resolve) => {
    const filho = spawn(executavel, args, {
      stdio: ["ignore", "pipe", herdarStderr ? "inherit" : "pipe"],
      ...(habilitarAsio ? { env: { ...process.env, SD_ENABLE_ASIO: "1" } } : {}),
      timeout: prazoMs,
    });
    let stdout = "";
    filho.stdout.setEncoding("utf8");
    filho.stdout.on("data", (parte) => { stdout += parte; });
    filho.on("error", () => resolve({ codigo: 1, stdout: "" }));
    filho.on("close", (codigo) => resolve({ codigo: codigo ?? 1, stdout }));
  });
}

async function observarEstadoMesa(mesa, raiz) {
  const { codigo, stdout } = await executarSubprocesso(process.execPath, [
    path.join(raiz, "scripts", "observar-mesa-soundcraft.js"),
    "--endereco", mesa.endereco,
    "--indices", mesa.canais.map((canal) => canal - 1).join(","),
    "--prazo-ms", String(PRAZO_OBSERVACAO_MESA_MS),
  ], { prazoMs: PRAZO_OBSERVACAO_MESA_MS + 2000 });
  const leitura = JSON.parse(stdout);
  const { resultado, transporte, fechamento, observacoes } = leitura;
  return {
    resultado: codigo !== 0 && resultado === "prazo_encerrado" ? "processo_interrompido" : resultado,
    transporte,
    fechamento,
    observacoes: observacoes.map(({ indice, ...observacao }) => ({ canal: indice + 1, ...observacao })),
  };
}

async function observarSemInterromper(observar, mesa, raiz) {
  try {
    return await observar(mesa, raiz);
  } catch {
    return { resultado: "falha_observacao", observacoes: [] };
  }
}

/** Executa o diagnóstico USB somente de leitura via backend Python ou executor injetado. */
export async function executarDiagnosticoUsb(
  parametros,
  {
    raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."),
    executarPython = executarSubprocesso,
    escreverArquivo = gravarArquivoJson,
    observarMesa = observarEstadoMesa,
  } = {},
) {
  if (!parametros || (parametros.operacao !== "listar" && parametros.operacao !== "medir")) {
    throw new TypeError("parametros_invalidos");
  }
  const destinoSalvar = parametros.salvar ? resolverCaminhoSalvar(raiz, parametros.salvar) : null;
  const scriptPath = path.join(raiz, "scripts", "diagnostico-usb.py");
  const executavel = parametros.python ?? caminhoPythonPadrao(raiz);
  const args = montarArgsPython(parametros, scriptPath);
  const antes = parametros.mesa ? await observarSemInterromper(observarMesa, parametros.mesa, raiz) : null;
  const resposta = await executarPython(executavel, args, {
    herdarStderr: Boolean(parametros.aoVivo && !parametros.json),
    habilitarAsio: parametros.api?.toUpperCase() === "ASIO",
  });
  let relatorio;
  try {
    const parsed = JSON.parse(String(resposta?.stdout ?? "").trim());
    if (!parsed || typeof parsed !== "object" || (parsed.resultado !== "ok" && parsed.resultado !== "erro")) {
      relatorio = { resultado: "erro", motivo: "saida_invalida_backend" };
    } else if (resposta.codigo !== 0 && parsed.resultado === "ok") {
      relatorio = { resultado: "erro", motivo: "codigo_saida_inesperado" };
    } else {
      relatorio = parsed;
    }
  } catch {
    relatorio = { resultado: "erro", motivo: "saida_invalida_backend" };
  }
  if (parametros.mesa) {
    const depois = await observarSemInterromper(observarMesa, parametros.mesa, raiz);
    relatorio.estado_mesa = { formato: "soundcraft.estado_canais_diagnostico.v1", antes, depois };
  }
  if (destinoSalvar) {
    escreverArquivo(destinoSalvar, `${JSON.stringify(relatorio, null, 2)}\n`);
  }
  return relatorio;
}

function textoAjuda() {
  return [
    "Uso (somente leitura, sem alterar a mesa):",
    "  node scripts/diagnostico-usb.js --listar [--salvar logs/dispositivos.json] [--json]",
    "  node scripts/diagnostico-usb.js --dispositivo <INDICE_OU_NOME> [--api WASAPI|ASIO] [--duracao-ms 5000] [--bloco-ms 100] [--amostragem 48000] [--canal N | --canais N,M] [--ao-vivo] [--salvar logs/medicao.json] [--json]",
    "  Para incluir o estado da mesa no relatório: --mesa-ip <IPV4> --mesa-canais N,M",
  ].join("\n");
}

async function principal(argv) {
  const parametros = argumentosCli(argv);
  if (parametros.operacao === "ajuda") {
    process.stdout.write(`${textoAjuda()}\n`);
    return;
  }
  const relatorio = await executarDiagnosticoUsb(parametros);
  if (parametros.json) {
    process.stdout.write(`${JSON.stringify(relatorio)}\n`);
  } else {
    if (relatorio.resultado !== "ok") {
      process.stderr.write(`Erro: ${relatorio.motivo ?? "diagnostico_falhou"}\n`);
    } else if (relatorio.operacao === "listar") {
      process.stdout.write(`${formatarListagemDispositivos(relatorio)}\n`);
    } else {
      process.stdout.write(`${formatarMedicaoCanais(relatorio)}\n`);
    }
    if (parametros.salvar) {
      process.stdout.write(`Relatório salvo em: ${parametros.salvar}\n`);
    }
  }
  process.exitCode = relatorio.resultado === "ok" ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  principal(process.argv.slice(2)).catch((erro) => {
    process.stderr.write(`${erro instanceof TypeError ? erro.message : "diagnostico_falhou"}\n`);
    process.exitCode = 1;
  });
}
