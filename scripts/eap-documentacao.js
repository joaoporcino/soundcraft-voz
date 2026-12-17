import { indexarEntregasPorDocumento, listarDocumentos } from './documentacao.js';

const INICIO = '<!-- inicio:eap-documentacao -->';
const FIM = '<!-- fim:eap-documentacao -->';
const percentual = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

function novaPasta() {
  return { pastas: new Map(), documentos: [], entregas: new Set(), criterios: new Set() };
}

function incluirNaPasta(pasta, documento) {
  for (const entrega of documento.entregas) pasta.entregas.add(entrega);
  for (const criterio of documento.criterios) pasta.criterios.add(criterio);
}

function montarArvore(arquivos, entregasPorArquivo, criteriosPorArquivo) {
  const arvore = novaPasta();
  for (const arquivo of arquivos) {
    const partes = arquivo.split('/').slice(1);
    const nome = partes.pop();
    const documento = {
      nome, arquivo, entregas: new Set(entregasPorArquivo.get(arquivo)?.keys()),
      criterios: criteriosPorArquivo.get(arquivo) ?? new Set(),
    };
    let pasta = arvore;
    incluirNaPasta(pasta, documento);
    for (const subpasta of partes) {
      if (!pasta.pastas.has(subpasta)) pasta.pastas.set(subpasta, novaPasta());
      pasta = pasta.pastas.get(subpasta);
      incluirNaPasta(pasta, documento);
    }
    pasta.documentos.push(documento);
  }
  return arvore;
}

function indicadores({ entregas, criterios }, implementadas) {
  const total = entregas.size;
  if (!total) return 'Sem entrega vinculada';
  let feitas = 0;
  for (const id of entregas) if (implementadas.has(id)) feitas++;
  const quantidade = criterios.size;
  const rotulo = quantidade === 1 ? 'critério declarado' : 'critérios declarados';
  return `${percentual.format(100 * feitas / total)}% (${feitas}/${total}) · ${quantidade} ${rotulo}`;
}

function linhasDosDocumentos(documentos, implementadas, prefixo) {
  return documentos.map((documento) => {
    const { nome, arquivo } = documento;
    const rotulo = nome.replace(/[\\[\]<>]/g, '\\$&');
    const destino = arquivo.slice('docs/'.length).split('/').map((parte) =>
      encodeURIComponent(parte).replaceAll('(', '%28').replaceAll(')', '%29')).join('/');
    return `${prefixo}- [${rotulo}](${destino}) — ${indicadores(documento, implementadas)}`;
  });
}

function linhasDaPasta(pasta, implementadas, prefixo = '') {
  const linhas = linhasDosDocumentos(pasta.documentos, implementadas, prefixo);
  for (const [nome, subpasta] of pasta.pastas) {
    linhas.push(`${prefixo}- **${nome}/** — ${indicadores(subpasta, implementadas)}`);
    linhas.push(...linhasDaPasta(subpasta, implementadas, `${prefixo}  `));
  }
  return linhas;
}

export function atualizarEapDocumentacao(readme, raiz, entregas, niveisImplementados, arquivosGerados) {
  const inicio = readme.indexOf(INICIO);
  const fim = readme.indexOf(FIM);
  if (inicio < 0 || fim < inicio || inicio !== readme.lastIndexOf(INICIO) || fim !== readme.lastIndexOf(FIM)) return null;

  const ativas = entregas.filter(({ andamento }) => andamento !== 'descartado');
  const entregasPorArquivo = indexarEntregasPorDocumento(ativas);
  const criteriosPorArquivo = new Map();
  const implementadas = new Set();
  for (const entrega of ativas) {
    if (niveisImplementados.includes(entrega.nivel)) implementadas.add(entrega.id);
    for (const { id, secao } of entrega.rastreabilidade ?? []) {
      const arquivo = secao.split('#')[0];
      if (!criteriosPorArquivo.has(arquivo)) criteriosPorArquivo.set(arquivo, new Set());
      criteriosPorArquivo.get(arquivo).add(`${entrega.id}/${id}`);
    }
  }

  const arquivos = [...new Set([...listarDocumentos(raiz), ...arquivosGerados])].sort();
  const arvore = montarArvore(arquivos, entregasPorArquivo, criteriosPorArquivo);
  const linhas = [
    `**Total em docs/** — ${indicadores(arvore, implementadas)}`,
    '',
    'O percentual conta entregas vinculadas no nível `simulado` ou superior. A contagem de critérios indica onde há rastreabilidade declarada.',
    '',
    'Gerado por `npm run estado`. [Como o progresso é calculado](estado/README.md#eap-de-implementação-por-documento).',
    '',
    ...linhasDosDocumentos(arvore.documentos, implementadas, ''),
  ];
  for (const [nome, pasta] of arvore.pastas) {
    linhas.push('', '<details>', `<summary>${nome}/ — ${indicadores(pasta, implementadas)}</summary>`, '',
      ...linhasDaPasta(pasta, implementadas), '', '</details>');
  }

  const quebra = readme.startsWith('\r\n', inicio + INICIO.length) ? '\r\n' : '\n';
  const bloco = ['', '', ...linhas, '', ''].join(quebra);
  return readme.slice(0, inicio + INICIO.length) + bloco + readme.slice(fim);
}
