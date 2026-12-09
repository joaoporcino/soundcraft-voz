import { readdirSync } from 'node:fs';
import path from 'node:path';

const INICIO = '<!-- inicio:eap-documentacao -->';
const FIM = '<!-- fim:eap-documentacao -->';
const percentual = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

function listarDocumentos(raiz, pasta = 'docs') {
  return readdirSync(path.join(raiz, pasta), { withFileTypes: true }).flatMap((entrada) => {
    const arquivo = `${pasta}/${entrada.name}`;
    if (entrada.isDirectory()) return listarDocumentos(raiz, arquivo);
    return entrada.isFile() && /\.(md|pdf)$/i.test(entrada.name) ? [arquivo] : [];
  });
}

function novaPasta() {
  return { pastas: new Map(), documentos: [], entregas: new Set() };
}

function montarArvore(arquivos, entregasPorArquivo) {
  const arvore = novaPasta();
  for (const arquivo of arquivos) {
    const partes = arquivo.split('/').slice(1);
    const nome = partes.pop();
    const entregas = entregasPorArquivo.get(arquivo) ?? new Set();
    let pasta = arvore;
    for (const subpasta of partes) {
      for (const entrega of entregas) pasta.entregas.add(entrega);
      if (!pasta.pastas.has(subpasta)) pasta.pastas.set(subpasta, novaPasta());
      pasta = pasta.pastas.get(subpasta);
    }
    for (const entrega of entregas) pasta.entregas.add(entrega);
    pasta.documentos.push({ nome, arquivo, entregas });
  }
  return arvore;
}

function progresso(entregas, implementadas) {
  if (!entregas.size) return 'Sem entrega vinculada';
  let feitas = 0;
  for (const id of entregas) if (implementadas.has(id)) feitas++;
  return `${percentual.format(100 * feitas / entregas.size)}% (${feitas}/${entregas.size})`;
}

function linhasDosDocumentos(documentos, implementadas, prefixo) {
  return documentos.map(({ nome, arquivo, entregas }) => {
    const rotulo = nome.replace(/[\\[\]<>]/g, '\\$&');
    const destino = arquivo.slice('docs/'.length).split('/').map((parte) =>
      encodeURIComponent(parte).replaceAll('(', '%28').replaceAll(')', '%29')).join('/');
    return `${prefixo}- [${rotulo}](${destino}) — ${progresso(entregas, implementadas)}`;
  });
}

function linhasDaPasta(pasta, implementadas, prefixo = '') {
  const linhas = linhasDosDocumentos(pasta.documentos, implementadas, prefixo);
  for (const [nome, subpasta] of pasta.pastas) {
    linhas.push(`${prefixo}- **${nome}/** — ${progresso(subpasta.entregas, implementadas)}`);
    linhas.push(...linhasDaPasta(subpasta, implementadas, `${prefixo}  `));
  }
  return linhas;
}

export function atualizarEapDocumentacao(readme, raiz, entregas, niveisImplementados, arquivosGerados) {
  const inicio = readme.indexOf(INICIO);
  const fim = readme.indexOf(FIM);
  if (inicio < 0 || fim < inicio || inicio !== readme.lastIndexOf(INICIO) || fim !== readme.lastIndexOf(FIM)) return null;

  const entregasPorArquivo = new Map();
  const implementadas = new Set();
  for (const entrega of entregas) {
    if (entrega.andamento === 'descartado') continue;
    if (niveisImplementados.includes(entrega.nivel)) implementadas.add(entrega.id);
    for (const arquivo of entrega.spec ?? []) {
      if (!entregasPorArquivo.has(arquivo)) entregasPorArquivo.set(arquivo, new Set());
      entregasPorArquivo.get(arquivo).add(entrega.id);
    }
  }

  const arquivos = [...new Set([...listarDocumentos(raiz), ...arquivosGerados])].sort();
  const arvore = montarArvore(arquivos, entregasPorArquivo);
  const linhas = [
    `**Total em docs/** — ${progresso(arvore.entregas, implementadas)}`,
    '',
    'O percentual conta entregas vinculadas com código e testes automatizados (nível `simulado` ou superior). Cada pasta conta uma vez as entregas vinculadas aos seus documentos e subpastas.',
    '',
    'Gerado por `npm run estado`. [Como o progresso é calculado](estado/README.md#eap-de-implementação-por-documento).',
    '',
    ...linhasDosDocumentos(arvore.documentos, implementadas, ''),
  ];
  for (const [nome, pasta] of arvore.pastas) {
    linhas.push('', '<details>', `<summary>${nome}/ — ${progresso(pasta.entregas, implementadas)}</summary>`, '',
      ...linhasDaPasta(pasta, implementadas), '', '</details>');
  }

  const quebra = readme.startsWith('\r\n', inicio + INICIO.length) ? '\r\n' : '\n';
  const bloco = ['', '', ...linhas, '', ''].join(quebra);
  return readme.slice(0, inicio + INICIO.length) + bloco + readme.slice(fim);
}
