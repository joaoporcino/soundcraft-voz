import { isBuiltin } from "node:module";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const raizFonte = fileURLToPath(new URL("../src/", import.meta.url));
const relativo = (caminho) => relative(raizFonte, caminho).split(sep).join("/");

/**
 * Direção das dependências por camada de src/, da mais específica para a mais geral.
 * `permite` lista as únicas camadas aceitas; `proibe` lista as recusadas quando não há `permite`.
 * Contrato: docs/especificacoes/infra/aderencia.md#dependências-entre-camadas.
 */
export const CAMADAS = [
  { prefixo: "dominio/", nome: "de domínio", permite: ["dominio/"], nativos: false, pacotes: false },
  { prefixo: "aplicacao/casos-de-uso/", nome: "de casos de uso", permite: ["dominio/", "aplicacao/casos-de-uso/"], nativos: false, pacotes: false },
  { prefixo: "harness/", nome: "do harness", permite: ["harness/", "dominio/"], nativos: true, pacotes: false },
  { prefixo: "integracoes/", nome: "de integrações", proibe: ["aplicacao/", "composicao/", "harness/", "interfaces/"], nativos: true, pacotes: true },
  { prefixo: "composicao/", nome: "de composição", proibe: ["interfaces/"], nativos: true, pacotes: true },
  { prefixo: "aplicacao/composicao-", nome: "de composição", proibe: ["composicao/", "interfaces/"], nativos: true, pacotes: true },
  { prefixo: "aplicacao/", nome: "de aplicação", proibe: ["composicao/", "integracoes/", "interfaces/"], nativos: true, pacotes: false },
  { prefixo: "interfaces/tui/", nome: "de telas do terminal", permite: ["interfaces/tui/"], nativos: false, pacotes: ["ink", "react"] },
  { prefixo: "interfaces/", nome: "de interfaces", proibe: ["integracoes/"], nativos: true, pacotes: true },
  { prefixo: "", nome: "de src", proibe: ["composicao/", "interfaces/"], nativos: true, pacotes: true },
];

/**
 * Violações existentes aceitas uma a uma: arquivo relativo a src/ e caminho importado como escrito.
 * Um teste falha quando o import deixa de existir, para que a exceção seja retirada.
 */
export const EXCECOES = [];

/**
 * Módulos de aplicação que ainda importam integrações e seguem a regra da composição até serem organizados.
 * A lista só diminui: um teste falha quando um item não existe mais ou já não importa integrações.
 */
export const NAO_CLASSIFICADOS = [
  "aplicacao/acesso-retorno-texto.js",
  "aplicacao/jev-retorno-experimental.js",
  "aplicacao/retorno-texto-acl.js",
];

/**
 * Adapters que emitem escrita para a mesa. Só outro adapter da lista ou a composição podem importá-los;
 * a composição os entrega ao executor, que autoriza o efeito. Um teste confere a lista contra as chamadas de escrita.
 */
export const ESCRITA_MESA = [
  "integracoes/adapters/soundcraft-ui-controle-retorno.js",
  "integracoes/adapters/soundcraft-ui-fader-canal.js",
  "integracoes/adapters/soundcraft-ui-fader-envio.js",
  "integracoes/adapters/soundcraft-ui-mute.js",
  "integracoes/adapters/soundcraft-ui-operacoes-mesa.js",
  "integracoes/adapters/soundcraft-ui-pontos-envio.js",
  "integracoes/adapters/soundcraft-ui-processamento-escrita.js",
];

/** Dependências que não passam por imports JavaScript. */
export const PROCESSOS_EXTERNOS = [{
  origem: "src/integracoes/adapters/captura-usb-trecho.js",
  script: "scripts/diagnostico-usb.py",
  executavel: "pythonCaptura",
}, {
  origem: "src/integracoes/adapters/captura-continua-sounddevice.js",
  script: "scripts/captura-continua.py",
  executavel: "python",
}];

/** A composição mora em composicao/; os arquivos aplicacao/composicao-* ainda não foram movidos. */
const COMPOSICAO_A_MOVER = "aplicacao/composicao-";
const PREFIXOS_COMPOSICAO = ["composicao/", COMPOSICAO_A_MOVER];

const camadaDe = (caminho) => CAMADAS.find(({ prefixo }) => caminho.startsWith(prefixo));
/** Camada aplicada à origem: módulo não classificado segue a regra da composição. */
const camadaDaOrigem = (origem) => (NAO_CLASSIFICADOS.includes(origem) ? camadaDe(COMPOSICAO_A_MOVER) : camadaDe(origem));

export const dependenciasEntreCamadas = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      camada: "A camada {{camada}} não pode importar {{destino}}: {{regra}}. Use um módulo permitido ou uma porta injetada.",
      literal: "Use um caminho de importação literal para permitir a verificação da fronteira.",
    },
  },
  create(context) {
    const caminhoOrigem = context.physicalFilename;
    const origem = relativo(caminhoOrigem);
    if (origem.startsWith("..") || isAbsolute(origem)) return {};
    const camada = camadaDaOrigem(origem);
    const podeEscrever = ESCRITA_MESA.includes(origem) || PREFIXOS_COMPOSICAO.some((prefixo) => origem.startsWith(prefixo));
    const excecoes = new Set(EXCECOES.filter(({ arquivo }) => arquivo === origem).map(({ importa }) => importa));

    /** Regra violada pelo import, ou null quando permitido. */
    function regraVioladaPor(referencia) {
      if (!referencia.startsWith("./") && !referencia.startsWith("../")) {
        if (isBuiltin(referencia)) return camada.nativos ? null : "módulo nativo";
        const aceito = Array.isArray(camada.pacotes) ? camada.pacotes.includes(referencia) : camada.pacotes;
        return aceito ? null : "pacote externo";
      }
      const destino = relativo(resolve(dirname(caminhoOrigem), referencia));
      if (destino.startsWith("..") || isAbsolute(destino)) return "caminho fora de src";
      if (ESCRITA_MESA.includes(destino) && !podeEscrever) return "adapter de escrita na mesa, só importável pela composição";
      const alvo = camadaDe(destino);
      const nomeAlvo = `camada ${alvo.nome}`;
      if (camada.permite) return camada.permite.some((prefixo) => destino.startsWith(prefixo)) ? null : nomeAlvo;
      return camada.proibe.some((prefixo) => destino.startsWith(prefixo)) ? nomeAlvo : null;
    }

    function conferir(entrada) {
      if (typeof entrada.value !== "string") {
        context.report({ node: entrada, messageId: "literal" });
        return;
      }
      const referencia = entrada.value;
      const regra = regraVioladaPor(referencia);
      if (!regra || excecoes.has(referencia)) return;
      context.report({ node: entrada, messageId: "camada", data: { camada: camada.nome, destino: referencia, regra } });
    }

    return {
      ImportDeclaration(node) { conferir(node.source); },
      ExportNamedDeclaration(node) { if (node.source) conferir(node.source); },
      ExportAllDeclaration(node) { conferir(node.source); },
      ImportExpression(node) { conferir(node.source); },
    };
  },
};

export function listarDependenciasProcessoAusentes(raiz, processos = PROCESSOS_EXTERNOS) {
  return processos.flatMap(({ origem, script }) => [origem, script].filter((arquivo) => {
    try { return !statSync(resolve(raiz, arquivo)).isFile(); } catch (erro) {
      if (erro.code === "ENOENT" || erro.code === "ENOTDIR") return true;
      throw erro;
    }
  }));
}

async function verificarEfeitos() {
  const { analisarFonteJS } = await import("./analisar-fronteiras.js");
  const classificadas = new Set(ESCRITA_MESA);
  const observadas = new Set();
  const fontes = readdirSync(raizFonte, { recursive: true, withFileTypes: true }).filter((entrada) =>
    entrada.isFile() && entrada.name.endsWith(".js"))
    .map((entrada) => resolve(entrada.parentPath, entrada.name)).sort();
  for (const fonte of fontes) {
    const arquivo = relativo(fonte);
    const contextoSoundcraft = classificadas.has(arquivo) || arquivo.startsWith("integracoes/adapters/soundcraft-ui-");
    const { escritas, dinamicos } = analisarFonteJS(readFileSync(fonte, "utf8"), { arquivo, contextoSoundcraft });
    if (escritas.length) observadas.add(arquivo);
    for (const { linha, motivo } of dinamicos) console.log(`Revisão de escrita dinâmica src/${arquivo}:${linha}: ${motivo}`);
  }
  const ausentes = listarDependenciasProcessoAusentes(fileURLToPath(new URL("../", import.meta.url)));
  for (const { origem, executavel, script } of PROCESSOS_EXTERNOS) console.log(`Processo externo: ${origem} → ${executavel} ${script}`);
  const erros = [
    ...[...observadas].filter((arquivo) => !classificadas.has(arquivo)).map((arquivo) => `Escrita conhecida fora de ESCRITA_MESA: src/${arquivo}`),
    ...ESCRITA_MESA.filter((arquivo) => !observadas.has(arquivo)).map((arquivo) => `Adapter sem escrita conhecida em ESCRITA_MESA: src/${arquivo}`),
    ...ausentes.map((arquivo) => `Dependência de execução ausente: ${arquivo}`),
  ];
  for (const erro of erros) console.error(erro);
  console.log(`Fronteiras: ${NAO_CLASSIFICADOS.length} módulos de aplicação não classificados; ${ESCRITA_MESA.length} adapters de escrita na mesa.`);
  return erros.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { process.exitCode = await verificarEfeitos(); } catch (erro) {
    console.error(`Erro ao verificar fronteiras: ${erro.message}`);
    process.exitCode = 2;
  }
}
