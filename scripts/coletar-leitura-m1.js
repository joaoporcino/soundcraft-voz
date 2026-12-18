import { execFile, execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs, promisify } from "node:util";

const executar = promisify(execFile);
const cli = fileURLToPath(new URL("../src/interfaces/cli-leitura.js", import.meta.url));
const raiz = fileURLToPath(new URL("..", import.meta.url));
export const FASES_LEITURA_M1 = Object.freeze(["inicial", "indisponivel", "restabelecida"]);
export const FORMATO_LEITURA_M1 = "soundcraft.leitura_m1.v1";
const campos = ["mute", "fader", "muteEnvio", "nivelEnvio"];
const falhasDeConexao = new Set([
  "connect_rejeitado", "prazo_sem_open", "status_alterado", "status_stream_encerrado",
  "connect_resolvida_sem_status",
]);

function argumentos(argv) {
  const { values } = parseArgs({ args: argv, options: {
    fase: { type: "string" }, mesa: { type: "string" }, firmware: { type: "string" },
    endereco: { type: "string" }, canal: { type: "string" }, aux: { type: "string" },
    "prazo-ms": { type: "string", default: "5000" }, salvar: { type: "string" },
    ajuda: { type: "boolean", short: "h" },
  } });
  if (values.ajuda) return values;
  const { fase, mesa, firmware, endereco, canal, aux, "prazo-ms": prazo, salvar } = values;
  if (!FASES_LEITURA_M1.includes(fase) || ![mesa, firmware, endereco, salvar].every((v) => typeof v === "string" && v.trim())
    || ![[canal, 1, 24], [aux, 1, 10], [prazo, 250, 60_000]].every(([v, min, max]) =>
      /^\d+$/.test(v) && Number(v) >= min && Number(v) <= max)) {
    throw new TypeError("argumentos_de_leitura_invalidos");
  }
  return values;
}

async function consultar({ endereco, canal, aux, "prazo-ms": prazo }) {
  const args = [cli, "observar", "--endereco", endereco, "--canal", canal, "--aux", aux, "--prazo-ms", prazo];
  try {
    const { stdout } = await executar(process.execPath, args, {
      cwd: raiz, windowsHide: true, timeout: Number(prazo) + 13_000, maxBuffer: 128 * 1024,
    });
    return { codigo: 0, stdout };
  } catch (erro) {
    return { codigo: Number.isInteger(erro.code) ? erro.code : null, stdout: erro.stdout };
  }
}

export function classificarLeitura(fase, codigo, leitura) {
  if (!leitura || !["confirmado", "incerto"].includes(leitura.encerramento)) return "falha_coleta";
  const observacoes = campos.map((campo) => leitura.observacoes?.[campo]);
  const todosObservados = observacoes.every((valor) => valor?.situacao === "observado");
  const nenhumAtual = observacoes.every((valor) => valor?.situacao !== "observado" && !Object.hasOwn(valor ?? {}, "valor"));
  if (fase === "indisponivel") {
    const conexaoFalhou = falhasDeConexao.has(leitura.motivo) && leitura.status !== "OPEN";
    const camposIndisponiveis = leitura.encerramento === "confirmado" && observacoes.every(Boolean);
    return nenhumAtual && (conexaoFalhou || camposIndisponiveis) ? "indisponibilidade_observada" : "fase_nao_comprovada";
  }
  return codigo === 0 && leitura.encerramento === "confirmado" && todosObservados
    ? "leitura_confirmada" : "fase_nao_comprovada";
}

async function principal() {
  const opcoes = argumentos(process.argv.slice(2));
  if (opcoes.ajuda) {
    console.log("Uso: node scripts/coletar-leitura-m1.js --fase inicial|indisponivel|restabelecida --mesa MODELO --firmware VERSAO --endereco IP[:PORTA] --canal N --aux N --salvar ARQUIVO.json [--prazo-ms 5000]");
    return;
  }
  const destino = resolve(opcoes.salvar);
  await mkdir(dirname(destino), { recursive: true });
  const versao = execFileSync("git", ["rev-parse", "HEAD"], { cwd: raiz, encoding: "utf8", windowsHide: true }).trim();
  const iniciadoEm = new Date().toISOString();
  const { codigo, stdout } = await consultar(opcoes);
  let leitura = null;
  try {
    leitura = JSON.parse(stdout);
  } catch { /* ausência de resposta válida fica registrada como falha da coleta */ }
  const resultado = classificarLeitura(opcoes.fase, codigo, leitura);
  const relatorio = {
    formato: FORMATO_LEITURA_M1, fase: opcoes.fase, iniciado_em: iniciadoEm, versao,
    mesa: opcoes.mesa, firmware: opcoes.firmware, endereco: opcoes.endereco,
    canal: Number(opcoes.canal), aux: Number(opcoes.aux), prazo_ms: Number(opcoes["prazo-ms"]),
    codigo_cli: codigo, resultado, leitura,
  };
  await writeFile(destino, JSON.stringify(relatorio, null, 2) + "\n", { flag: "wx" });
  console.log(JSON.stringify({ resultado, fase: opcoes.fase, relatorio: destino }));
  process.exitCode = ["indisponibilidade_observada", "leitura_confirmada"].includes(resultado) ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  principal().catch((erro) => {
    console.error(erro.code === "EEXIST" ? "relatorio_ja_existe" : erro instanceof TypeError ? erro.message : "falha_coleta_leitura");
    process.exitCode = 1;
  });
}
