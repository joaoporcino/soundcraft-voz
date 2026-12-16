import { readdirSync } from 'node:fs';
import path from 'node:path';

export const MAPA_GERADO = 'docs/especificacoes/dominio/mapa-gerado.md';

/** Caminhos Markdown e PDF relativos à raiz, com barras normais e ordem independente do sistema. */
export function listarDocumentos(raiz, pasta = 'docs') {
  const arquivos = [];
  function visitar(diretorio) {
    for (const entrada of readdirSync(path.join(raiz, diretorio), { withFileTypes: true })) {
      const arquivo = diretorio ? `${diretorio}/${entrada.name}` : entrada.name;
      if (entrada.isDirectory()) visitar(arquivo);
      else if (entrada.isFile() && /\.(md|pdf)$/i.test(entrada.name)) arquivos.push(arquivo);
    }
  }
  visitar(pasta);
  return arquivos.sort();
}

export function indexarEntregasPorDocumento(entregas) {
  const porDocumento = new Map();
  for (const entrega of entregas) {
    for (const arquivo of entrega.spec ?? []) {
      if (!porDocumento.has(arquivo)) porDocumento.set(arquivo, new Map());
      porDocumento.get(arquivo).set(entrega.id, entrega);
    }
  }
  return porDocumento;
}
