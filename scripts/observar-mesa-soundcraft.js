import { pathToFileURL } from "node:url";
import { validarIndicesDiagnostico } from "../src/integracoes/adapters/soundcraft-ui-diagnostico-leitura.js";

function argumentosCli(argv) {
  const valores = {};
  for (let i = 0; i < argv.length; i += 1) {
    const nome = argv[i];
    if (!["--endereco", "--indice", "--indices", "--prazo-ms"].includes(nome) || valores[nome]) {
      throw new TypeError("argumentos_invalidos");
    }
    valores[nome] = argv[++i];
    if (!valores[nome]) throw new TypeError("argumentos_invalidos");
  }
  if (Object.keys(valores).length !== 3) throw new TypeError("argumentos_invalidos");
  return {
    endereco: valores["--endereco"],
    indice: valores["--indice"],
    indices: valores["--indices"]?.split(","),
    prazoMs: Number(valores["--prazo-ms"]),
  };
}

async function principal(argv) {
  const parametros = argumentosCli(argv);
  validarIndicesDiagnostico(parametros);
  const { conectarSomenteParaObservacao } = await import("../src/integracoes/adapters/soundcraft-ui-diagnostico-rede.js");
  const resultado = await conectarSomenteParaObservacao(parametros);
  process.stdout.write(`${JSON.stringify(resultado)}\n`);
  process.exitCode = codigoSaidaDiagnostico(resultado?.resultado);
}

export function codigoSaidaDiagnostico(resultado) {
  return resultado === "prazo_encerrado" ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  principal(process.argv.slice(2)).catch((erro) => {
    process.stderr.write(`${erro instanceof TypeError ? erro.message : "diagnostico_falhou"}\n`);
    process.exitCode = 1;
  });
}
