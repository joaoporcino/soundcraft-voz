import { dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const raizFonte = fileURLToPath(new URL("../src/", import.meta.url));
const relativo = (caminho) => relative(raizFonte, caminho).split(sep).join("/");

export const dependenciasEntreCamadas = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      camada: "A camada {{camada}} não pode importar {{destino}}. Use um módulo permitido ou uma porta injetada.",
      literal: "Use um caminho de importação literal para permitir a verificação da fronteira.",
    },
  },
  create(context) {
    const origem = context.physicalFilename;
    const dominio = relativo(origem).startsWith("dominio/");

    function conferir(entrada) {
      if (typeof entrada.value !== "string") {
        context.report({ node: entrada, messageId: "literal" });
        return;
      }
      const referencia = entrada.value;
      const local = referencia.startsWith("./") || referencia.startsWith("../");
      const destino = local ? relativo(resolve(dirname(origem), referencia)) : "";
      if (destino.startsWith("dominio/") || (!dominio && destino.startsWith("aplicacao/casos-de-uso/"))) return;
      context.report({
        node: entrada,
        messageId: "camada",
        data: { camada: dominio ? "de domínio" : "de casos de uso", destino: referencia },
      });
    }

    return {
      ImportDeclaration(node) { conferir(node.source); },
      ExportNamedDeclaration(node) { if (node.source) conferir(node.source); },
      ExportAllDeclaration(node) { conferir(node.source); },
      ImportExpression(node) { conferir(node.source); },
    };
  },
};
