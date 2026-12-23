import { execFile, execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs, promisify } from "node:util";
import { criarMesaUiSimulada } from "../test/fixtures/mesa-ui-simulada.js";

const executar = promisify(execFile);
const raiz = fileURLToPath(new URL("..", import.meta.url));
const CLI = fileURLToPath(new URL("../src/interfaces/soundcraft.js", import.meta.url));
const COLETAR = fileURLToPath(new URL("./coletar-leitura-m1.js", import.meta.url));
const CAPTURAR = fileURLToPath(new URL("./capturar-mesa-ui.js", import.meta.url));
const VALIDAR = fileURLToPath(new URL("./validar-leitura-m1.js", import.meta.url));

export const FORMATO_ENSAIO_VISITA_M1 = "soundcraft.ensaio_visita_m1.v1";
const MESA = "mesa-ensaio";
const OPERADOR = "operador-ensaio";
const MODELO = "ui24";
const FIRMWARE_RECEBIDO = "3.4.8318";
const FIRMWARE_DECLARADO = "3.4.8318-ui24";
const USO = "Uso: node scripts/ensaiar-visita-m1.js --saida PASTA [--sem-eco] [--canal 20] [--aux 10] [--prazo-ms 1000]";

function argumentos(argv) {
  const { values } = parseArgs({ args: argv, options: {
    saida: { type: "string" }, "sem-eco": { type: "boolean", default: false },
    canal: { type: "string", default: "20" }, aux: { type: "string", default: "10" },
    "prazo-ms": { type: "string", default: "1000" }, ajuda: { type: "boolean", short: "h" },
  } });
  if (values.ajuda) return values;
  const { saida, canal, aux, "prazo-ms": prazo } = values;
  if (typeof saida !== "string" || !saida.trim()
    || ![[canal, 1, 24], [aux, 1, 10], [prazo, 250, 60_000]].every(([v, min, max]) =>
      /^\d+$/.test(v) && Number(v) >= min && Number(v) <= max)) {
    throw new TypeError("argumentos_de_ensaio_invalidos");
  }
  return values;
}

async function rodar(arquivo, args, env, timeout) {
  try {
    const { stdout } = await executar(process.execPath, [arquivo, ...args], {
      cwd: raiz, windowsHide: true, timeout, maxBuffer: 256 * 1024, env,
    });
    return { codigo: 0, stdout };
  } catch (erro) {
    return { codigo: Number.isInteger(erro.code) ? erro.code : null, stdout: erro.stdout ?? "" };
  }
}

function json(texto) {
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

/** Expectativa do T5 por modo de eco: sem eco o controlador não observa o próprio ajuste. */
export function esperadoComissionamento(eco) {
  return eco
    ? { estado: "comprovado", codigo: 0, nivelFinal: 0, escritas: ["0.01", "0"] }
    : { estado: "inconclusivo", codigo: 1, nivelFinal: 0.01, escritas: ["0.01"], recuperacao: "verificar_e_restaurar_manualmente" };
}

export async function ensaiarVisita({ saida, eco, canal, aux, prazoMs }) {
  const destino = resolve(saida);
  await mkdir(destino);
  const temporaria = await mkdtemp(join(tmpdir(), "soundcraft-ensaio-visita-"));
  const banco = join(temporaria, "instalacao.json");
  await writeFile(banco, JSON.stringify({
    formato: "soundcraft.cadastro_instalacao.v1", estado: "levantamento",
    mesa: { id: MESA, tipo: "mesa_digital", marca: "Fictícia", modelo: "Mesa de ensaio",
      portas: [{ id: "entrada-1", tipo: "entrada" }], saidasLogicas: [] },
    equipamentos: [], conexoesPortas: [], fontesNoMixer: [], retornosDeOuvido: [],
  }), { flag: "wx" });
  const env = { ...process.env, SOUNDCRAFT_BANCO: banco, SOUNDCRAFT_OPERADOR: OPERADOR, SOUNDCRAFT_REGISTRO: "" };
  delete env.TYPESAFE_API_KEY;
  const campo = `i.${canal - 1}.aux.${aux - 1}.value`;
  const identidade = { model: MODELO, firmware: FIRMWARE_RECEBIDO };
  let mesa = criarMesaUiSimulada({ sobrescritas: { ...identidade, [campo]: 0 }, eco });
  const porta = await mesa.listen();
  const endereco = `127.0.0.1:${porta}`;
  const escritas = [];
  const etapas = [];
  const prazo = String(prazoMs);
  const alvo = ["--canal", String(canal), "--aux", String(aux)];

  const registrar = (id, comando, codigo, resultado, esperado) => {
    const conferida = resultado === esperado;
    etapas.push({ id, comando, codigo, resultado, esperado, conferida });
    return conferida;
  };
  const coletar = async (fase) => {
    const arquivo = join(destino, `leitura-${fase}.json`);
    const args = ["--fase", fase, "--mesa", MODELO, "--firmware", FIRMWARE_DECLARADO, "--endereco", endereco,
      ...alvo, "--prazo-ms", prazo, "--salvar", arquivo];
    const { codigo, stdout } = await rodar(COLETAR, args, env, prazoMs + 20_000);
    const esperado = fase === "indisponivel" ? "indisponibilidade_observada" : "leitura_confirmada";
    registrar(`leitura_${fase}`, ["node", "scripts/coletar-leitura-m1.js", ...args.slice(0, -1), `leitura-${fase}.json`],
      codigo, json(stdout)?.resultado ?? "sem_resposta", esperado);
    return arquivo;
  };

  try {
    const cadastro = ["instalacao", "conexao", "salvar", "--mesa", MESA, "--endereco", endereco, "--adapter", "fork-fixado",
      "--revisao", "0", "--json"];
    const salvo = await rodar(CLI, cadastro, env, 15_000);
    const revisao = json(salvo.stdout)?.conexao?.revisao ?? json(salvo.stdout)?.revisao;
    if (!registrar("cadastrar_conexao", ["soundcraft", ...cadastro], salvo.codigo,
      Number.isInteger(revisao) ? "conexao_salva" : "falha_cadastro", "conexao_salva")) {
      throw new Error("cadastro_indisponivel");
    }

    const relatorios = [await coletar("inicial")];
    const estadoAntesDaQueda = mesa.snapshot();
    escritas.push(...mesa.comandos);
    await mesa.close();
    relatorios.push(await coletar("indisponivel"));
    mesa = criarMesaUiSimulada({ estado: estadoAntesDaQueda, eco });
    await mesa.listen({ porta });
    relatorios.push(await coletar("restabelecida"));

    const validacao = await rodar(VALIDAR, relatorios, env, 15_000);
    registrar("validar_leitura", ["node", "scripts/validar-leitura-m1.js", ...relatorios.map((r) => r.slice(destino.length + 1))],
      validacao.codigo, json(validacao.stdout)?.estado ?? "sem_resposta", "validada");
    const escritasNaLeitura = [...escritas, ...mesa.comandos];
    registrar("leitura_sem_escrita", [], null, escritasNaLeitura.length === 0 ? "sem_escrita" : "escrita_emitida", "sem_escrita");

    const verificarEco = ["--endereco", endereco, "--duracao-s", "4", "--escrever", `SETD^${campo}^0.01`, "--autorizado",
      "--saida", join(destino, "verificacao-eco.jsonl")];
    const ecoMedido = await rodar(CAPTURAR, verificarEco, env, 30_000);
    const escrita = json(ecoMedido.stdout.slice(ecoMedido.stdout.indexOf("\n") + 1))?.escrita;
    const descreverEco = (e) => (e ? `eco_ao_emissor=${e.ecoAoEmissor} repasse=${e.repasseAoObservador} restaurada=${e.restauracaoObservada}` : "sem_resposta");
    registrar("verificar_eco", ["node", "scripts/capturar-mesa-ui.js", ...verificarEco.slice(0, -1), "verificacao-eco.jsonl"],
      ecoMedido.codigo, descreverEco(escrita), descreverEco({ ecoAoEmissor: eco, repasseAoObservador: true, restauracaoObservada: true }));
    escritas.push(...mesa.comandos);
    mesa.comandos.length = 0;

    const esperado = esperadoComissionamento(eco);
    const comissionar = ["retorno", "comissionar-envio", "--mesa", MESA, "--revisao-conexao", String(revisao),
      ...alvo, "--firmware", FIRMWARE_DECLARADO, "--autorizar-teste", "true", "--prazo-ms", prazo, "--json"];
    const t5 = await rodar(CLI, comissionar, env, prazoMs * 8 + 20_000);
    const evidencia = json(t5.stdout);
    if (evidencia) await writeFile(join(destino, "comissionamento.json"), JSON.stringify(evidencia, null, 2) + "\n", { flag: "wx" });
    const recuperacaoConfere = (evidencia?.recuperacao ?? null) === (esperado.recuperacao ?? null);
    registrar("comissionar_envio", ["soundcraft", ...comissionar], t5.codigo,
      evidencia?.estado ?? "sem_resposta", esperado.estado);
    const prefixo = `3:::SETD^${campo}^`;
    const escritasT5 = mesa.comandos.map((c) => (c.startsWith(prefixo) ? c.slice(prefixo.length) : `fora_do_alvo:${c}`));
    escritas.push(...mesa.comandos);
    registrar("escritas_do_t5", [], null, JSON.stringify(escritasT5), JSON.stringify(esperado.escritas));
    const nivelFinal = mesa.ler(campo);
    registrar("nivel_final", [], null, String(nivelFinal), String(esperado.nivelFinal));
    if (!recuperacaoConfere || t5.codigo !== esperado.codigo) {
      registrar("desfecho_do_t5", [], t5.codigo, `${t5.codigo}/${evidencia?.recuperacao ?? "sem_recuperacao"}`,
        `${esperado.codigo}/${esperado.recuperacao ?? "sem_recuperacao"}`);
    }

    const achados = [];
    if (nivelFinal !== 0) achados.push("restauracao_manual_necessaria");
    if (escrita && !escrita.ecoAoEmissor) achados.push("controlador_sem_eco_nao_confirma_ajuste");
    return finalizar({ destino, eco, canal, aux, etapas, escritas, nivelFinal, achados });
  } catch (erro) {
    if (erro.message !== "cadastro_indisponivel") throw erro;
    return finalizar({ destino, eco, canal, aux, etapas, escritas, nivelFinal: mesa.ler(campo), achados: [] });
  } finally {
    await mesa.close().catch(() => {});
    await rm(temporaria, { recursive: true, force: true });
  }
}

async function finalizar({ destino, eco, canal, aux, etapas, escritas, nivelFinal, achados }) {
  const relatorio = {
    formato: FORMATO_ENSAIO_VISITA_M1,
    versao: execFileSync("git", ["rev-parse", "HEAD"], { cwd: raiz, encoding: "utf8", windowsHide: true }).trim(),
    concluido_em: new Date().toISOString(),
    origem: "simulada", eco,
    alvo: { mesa: MESA, canal, aux },
    identidade_simulada: { modelo: MODELO, firmware: FIRMWARE_RECEBIDO },
    etapas, escritas_recebidas: escritas, nivel_final: nivelFinal ?? null, achados,
    conclusao: etapas.length && etapas.every((e) => e.conferida) ? "roteiro_conferido" : "divergencia",
  };
  await writeFile(join(destino, "relatorio.json"), JSON.stringify(relatorio, null, 2) + "\n", { flag: "wx" });
  return relatorio;
}

async function principal() {
  const opcoes = argumentos(process.argv.slice(2));
  if (opcoes.ajuda) {
    console.log(USO);
    return;
  }
  const relatorio = await ensaiarVisita({
    saida: opcoes.saida, eco: !opcoes["sem-eco"], canal: Number(opcoes.canal), aux: Number(opcoes.aux),
    prazoMs: Number(opcoes["prazo-ms"]),
  });
  const resumo = {
    conclusao: relatorio.conclusao, eco: relatorio.eco, achados: relatorio.achados,
    divergencias: relatorio.etapas.filter((e) => !e.conferida).map((e) => e.id),
  };
  console.log(JSON.stringify(resumo));
  process.exitCode = relatorio.conclusao === "roteiro_conferido" ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  principal().catch((erro) => {
    if (erro instanceof TypeError || erro.code === "ERR_PARSE_ARGS_UNKNOWN_OPTION") {
      console.error(erro instanceof TypeError && erro.message.endsWith("_invalidos") ? erro.message : "argumentos_de_ensaio_invalidos");
      console.error(USO);
      process.exitCode = 2;
      return;
    }
    console.error(erro.code === "EEXIST" ? "saida_ja_existe" : "falha_ensaio_visita");
    process.exitCode = 1;
  });
}
