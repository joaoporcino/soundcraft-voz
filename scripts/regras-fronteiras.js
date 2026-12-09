import { isBuiltin } from "node:module";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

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
  { prefixo: "integracoes/", nome: "de integrações", proibe: ["aplicacao/", "harness/", "interfaces/"], nativos: true, pacotes: true },
  { prefixo: "aplicacao/", nome: "de aplicação", proibe: ["interfaces/"], nativos: true, pacotes: true },
  { prefixo: "interfaces/", nome: "de interfaces", proibe: [], nativos: true, pacotes: true },
  { prefixo: "", nome: "de src", proibe: ["interfaces/"], nativos: true, pacotes: true },
];

/**
 * Violações existentes aceitas uma a uma: arquivo relativo a src/ e caminho importado como escrito.
 * Um teste falha quando o import deixa de existir, para que a exceção seja retirada.
 */
export const EXCECOES = [
  {
    arquivo: "integracoes/adapters/soundcraft-ui-consulta.js",
    importa: "../../aplicacao/composicao-leitura-mesa.js",
    motivo: "O adapter de consulta compõe a leitura limitada; a composição deve migrar para a aplicação.",
  },
  {
    arquivo: "integracoes/adapters/soundcraft-ui-consulta.js",
    importa: "../../aplicacao/consulta-limitada-mesa.js",
    motivo: "O adapter de consulta compõe a leitura limitada; a composição deve migrar para a aplicação.",
  },
  {
    arquivo: "integracoes/adapters/soundcraft-ui-diagnostico-rede.js",
    importa: "../../../scripts/observar-mesa-soundcraft.js",
    motivo: "O diagnóstico de rede reaproveita o observador do script de captura; o observador deve passar para src/integracoes.",
  },
];

const camadaDe = (caminho) => CAMADAS.find(({ prefixo }) => caminho.startsWith(prefixo));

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
    const camada = camadaDe(origem);
    const excecoes = new Set(EXCECOES.filter(({ arquivo }) => arquivo === origem).map(({ importa }) => importa));

    /** Regra violada pelo import, ou null quando permitido. */
    function regraVioladaPor(referencia) {
      if (!referencia.startsWith("./") && !referencia.startsWith("../")) {
        if (isBuiltin(referencia)) return camada.nativos ? null : "módulo nativo";
        return camada.pacotes ? null : "pacote externo";
      }
      const destino = relativo(resolve(dirname(caminhoOrigem), referencia));
      if (destino.startsWith("..") || isAbsolute(destino)) return "caminho fora de src";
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
