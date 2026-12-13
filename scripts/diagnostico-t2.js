import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { capturarTrechoUsb, parametrosCapturaUsbValidos } from "../src/integracoes/adapters/captura-usb-trecho.js";
import { criarSessaoParakeet } from "../src/integracoes/adapters/parakeet-local.js";
import { criarTranscritorLocal } from "../src/integracoes/transcricao-porta.js";

const falha = (motivo) => ({ estado: "falha", motivo });

function entradaValida(opcoes) {
  const { python, modelo, entradaMesa } = opcoes;
  return [python, modelo].every((v) => typeof v === "string" && v.trim())
    && parametrosCapturaUsbValidos(opcoes)
    && (entradaMesa === undefined || Number.isSafeInteger(entradaMesa) && entradaMesa >= 1 && entradaMesa <= 24);
}

export async function diagnosticarT2(opcoes, {
  capturarAudio, criarSessao = criarSessaoParakeet, avisarInicio = () => {},
} = {}) {
  const relatorio = {
    formato: "soundcraft.diagnostico_t2.v1", iniciado_em: new Date().toISOString(),
    alvo_informado: { dispositivo: opcoes.dispositivo, api: opcoes.api, via_usb: opcoes.canal, entrada_mesa: opcoes.entradaMesa },
    etapas_ms: {},
  };
  if (opcoes.consentimento !== true) return { ...relatorio, estado: "recusado", motivo: "consentimento_local_obrigatorio" };
  if (!entradaValida(opcoes)) return { ...relatorio, ...falha("parametros_t2_invalidos") };
  const sessao = criarSessao({ python: opcoes.python, modelo: opcoes.modelo });
  try {
    let inicio = performance.now();
    const carga = await sessao.iniciar();
    relatorio.etapas_ms.carga = performance.now() - inicio;
    if (carga.estado !== "pronto") return { ...relatorio, ...falha(carga.motivo ?? "motor_indisponivel") };

    inicio = performance.now();
    const trecho = await capturarTrechoUsb(opcoes, { capturarAudio, avisarInicio });
    relatorio.etapas_ms.captura_e_entrega = performance.now() - inicio;
    if (trecho.estado !== "capturado") return { ...relatorio, ...trecho };

    relatorio.origem_observada = trecho.origem;
    relatorio.formato_audio = { taxa_hz: trecho.taxa, canais: 1, bits: 16, quadros: trecho.quadros };
    relatorio.etapas_ms.captura = trecho.capturaMs;
    const porta = criarTranscritorLocal({ motor: sessao.motor });
    inicio = performance.now();
    const resultado = await porta.transcrever({ audio: trecho.audio, solicitacao: randomUUID(), consentimento: true });
    relatorio.etapas_ms.transcricao = performance.now() - inicio;
    return { ...relatorio, estado: resultado.estado, ...(resultado.motivo && { motivo: resultado.motivo }) };
  } finally {
    await sessao.encerrar();
  }
}

function lerArgumentos(argv) {
  const { values: a } = parseArgs({ args: argv, options: {
    python: { type: "string" }, "python-captura": { type: "string" }, modelo: { type: "string" },
    dispositivo: { type: "string" }, api: { type: "string" }, canal: { type: "string" },
    taxa: { type: "string", default: "48000" }, "duracao-ms": { type: "string", default: "5000" },
    "entrada-mesa": { type: "string" }, "autorizar-local": { type: "string" },
    salvar: { type: "string" }, ajuda: { type: "boolean", short: "h" },
  } });
  return {
    python: a.python, pythonCaptura: a["python-captura"] ?? a.python, modelo: a.modelo,
    dispositivo: a.dispositivo, api: a.api, canal: Number(a.canal), taxa: Number(a.taxa),
    duracao: Number(a["duracao-ms"]), entradaMesa: a["entrada-mesa"] === undefined ? undefined : Number(a["entrada-mesa"]),
    consentimento: a["autorizar-local"] === "true", salvar: a.salvar, ajuda: a.ajuda,
  };
}

async function principal() {
  const opcoes = lerArgumentos(process.argv.slice(2));
  if (opcoes.ajuda) {
    console.log("Uso: node scripts/diagnostico-t2.js --python EXECUTAVEL --modelo DIRETORIO --dispositivo NOME_OU_INDICE --api ASIO --canal VIA_USB --autorizar-local true [--entrada-mesa N] [--taxa 48000] [--duracao-ms 5000] [--python-captura EXECUTAVEL] [--salvar ARQUIVO.json]");
    return;
  }
  const relatorio = await diagnosticarT2(opcoes, {
    avisarInicio: () => console.error("Captura aberta. Fale durante a janela configurada."),
  });
  const saida = JSON.stringify(relatorio, null, 2) + "\n";
  if (opcoes.salvar) {
    const destino = resolve(opcoes.salvar);
    await mkdir(dirname(destino), { recursive: true });
    await writeFile(destino, saida, { flag: "wx" });
  }
  process.stdout.write(saida);
  process.exitCode = ["transcrito", "sem_fala"].includes(relatorio.estado) ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  principal().catch((erro) => {
    console.error(erro.code === "EEXIST" ? "relatorio_ja_existe" : "falha_diagnostico_t2");
    process.exitCode = 1;
  });
}
