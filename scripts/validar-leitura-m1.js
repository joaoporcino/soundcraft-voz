import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { classificarLeitura, FASES_LEITURA_M1, FORMATO_LEITURA_M1 } from "./coletar-leitura-m1.js";

const USO = "Uso: node scripts/validar-leitura-m1.js ARQUIVO_1 ARQUIVO_2 ARQUIVO_3";
const METADADOS_COMUNS = ["versao", "firmware", "mesa", "endereco", "canal", "aux"];
const OBSERVACOES = { mute: "canal", fader: "canal", muteEnvio: "envio", nivelEnvio: "envio" };
const objeto = (valor) => valor !== null && typeof valor === "object" && !Array.isArray(valor);
const texto = (valor) => typeof valor === "string" && valor.trim() !== "";
const indice = (valor, maximo) => Number.isInteger(valor) && valor >= 1 && valor <= maximo;
const versaoCompleta = (valor) => typeof valor === "string"
  && /^(?:[a-f0-9]{40}|[a-f0-9]{64})(?![\s\S])/.test(valor) && !/^0+$/.test(valor);

function campoInvalido(relatorio) {
  if (!objeto(relatorio) || relatorio.formato !== FORMATO_LEITURA_M1) return "formato";
  if (!FASES_LEITURA_M1.includes(relatorio.fase)) return "fase";
  if (!versaoCompleta(relatorio.versao)) return "versao";
  for (const campo of ["firmware", "mesa", "endereco"]) {
    if (!texto(relatorio[campo])) return campo;
  }
  if (!indice(relatorio.canal, 24)) return "canal";
  if (!indice(relatorio.aux, 10)) return "aux";
  if (relatorio.codigo_cli !== null && !Number.isInteger(relatorio.codigo_cli)) return "codigo_cli";
  if (!objeto(relatorio.leitura)) return "leitura";
}

function observacaoInvalida({ leitura, canal, aux }) {
  if (leitura.status !== "OPEN") return "leitura.status";
  for (const [campo, tipo] of Object.entries(OBSERVACOES)) {
    const observacao = leitura.observacoes[campo];
    const prefixo = `leitura.observacoes.${campo}`;
    const saida = tipo === "envio" ? `indice-${aux - 1}` : undefined;
    if (observacao.alvo?.canal !== `indice-${canal - 1}` || observacao.alvo?.saida !== saida) {
      return `${prefixo}.alvo`;
    }
    const valorValido = campo.startsWith("mute") ? typeof observacao.valor === "boolean" : Number.isFinite(observacao.valor);
    if (!valorValido) return `${prefixo}.valor`;
  }
}

function recusar(motivo, detalhe = {}) {
  return { estado: "recusada", motivo, ...detalhe };
}

export function validarRelatoriosLeituraM1(relatorios) {
  if (!Array.isArray(relatorios) || relatorios.length !== FASES_LEITURA_M1.length) return recusar("quantidade_invalida");
  const porFase = new Map();
  for (const [indiceArquivo, relatorio] of relatorios.entries()) {
    const campo = campoInvalido(relatorio);
    if (campo) return recusar("relatorio_invalido", { arquivo: indiceArquivo + 1, campo });
    const { fase } = relatorio;
    if (porFase.has(fase)) return recusar("fase_repetida", { fase });
    porFase.set(fase, relatorio);
  }

  const inicial = porFase.get("inicial");
  const fases = [];
  for (const fase of FASES_LEITURA_M1) {
    const relatorio = porFase.get(fase);
    const campo = METADADOS_COMUNS.find((nome) => relatorio[nome] !== inicial[nome]);
    if (campo) return recusar("metadados_divergentes", { fase, campo });

    const { codigo_cli, leitura } = relatorio;
    const resultado = classificarLeitura(fase, codigo_cli, leitura);
    if (resultado !== relatorio.resultado) return recusar("resultado_divergente", { fase });
    const esperado = fase === "indisponivel" ? "indisponibilidade_observada" : "leitura_confirmada";
    if (resultado !== esperado) return recusar("fase_nao_comprovada", { fase });
    if (resultado === "leitura_confirmada") {
      const observacao = observacaoInvalida(relatorio);
      if (observacao) return recusar("observacao_invalida", { fase, campo: observacao });
    }
    fases.push({ fase, resultado, encerramento: leitura.encerramento });
  }

  return { estado: "validada", fases };
}

function erro(motivo, detalhe = {}) {
  return { estado: "erro", motivo, ...detalhe };
}

async function principal(argv) {
  let argumentos;
  try {
    argumentos = parseArgs({ args: argv, allowPositionals: true, options: {
      ajuda: { type: "boolean", short: "h" }, help: { type: "boolean" },
    } });
  } catch {
    return erro("argumentos_invalidos");
  }
  if (argumentos.values.ajuda || argumentos.values.help) return USO;
  if (argumentos.positionals.length !== FASES_LEITURA_M1.length) return erro("argumentos_invalidos");

  const relatorios = [];
  for (const [indiceArquivo, caminho] of argumentos.positionals.entries()) {
    const arquivo = indiceArquivo + 1;
    let conteudo;
    try { conteudo = await readFile(caminho, "utf8"); }
    catch { return erro("arquivo_ilegivel", { arquivo }); }
    try { relatorios.push(JSON.parse(conteudo)); }
    catch { return erro("json_invalido", { arquivo }); }
  }
  return validarRelatoriosLeituraM1(relatorios);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const resultado = await principal(process.argv.slice(2));
  console.log(typeof resultado === "string" ? resultado : JSON.stringify(resultado));
  process.exitCode = resultado.estado === "erro" ? 2 : resultado.estado === "recusada" ? 1 : 0;
}
