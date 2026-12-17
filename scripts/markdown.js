/** Leitura mínima de Markdown compartilhada pelos verificadores: blocos de código, títulos e âncoras. */

const CERCA = /^( {0,3})(`{3,}|~{3,})(.*)$/;
const TITULO = /^ {0,3}(#{1,6})[\t ]+(.+?)(?:[\t ]+#+)?[\t ]*$/;

function* linhasComCerca(texto) {
  let cerca = null;
  for (const linha of texto.split(/\r?\n/)) {
    const [, recuo, marca, resto] = CERCA.exec(linha) ?? [];
    if (cerca) {
      if (marca && marca[0] === cerca[0] && marca.length >= cerca.length && !resto.trim()) {
        cerca = null;
        yield { linha, codigo: true, fechamento: true };
      } else {
        yield { linha, codigo: true };
      }
    } else if (marca && !(marca[0] === "`" && resto.includes("`"))) {
      cerca = marca;
      yield { linha, codigo: true, abertura: { recuo: recuo.length, linguagem: resto.trim().split(/\s+/, 1)[0] } };
    } else {
      yield { linha, codigo: false };
    }
  }
}

/** Marca cada linha como código cercado ou não, seguindo a regra de fechamento do CommonMark. */
export function linhasForaDeCodigo(texto) {
  return Array.from(linhasComCerca(texto), ({ linha, codigo }) => ({ linha, codigo }));
}

/** Blocos cercados e fechados, com a linguagem da abertura e o texto de cada bloco. */
export function blocosDeCodigo(texto) {
  const blocos = [];
  let bloco;
  for (const { linha, abertura, fechamento } of linhasComCerca(texto)) {
    if (abertura) {
      bloco = { ...abertura, linhas: [] };
    } else if (fechamento) {
      blocos.push({ linguagem: bloco.linguagem, texto: bloco.linhas.join("\n") });
      bloco = undefined;
    } else if (bloco) {
      const espacos = /^ {0,3}/.exec(linha)[0].length;
      const inicio = Math.min(bloco.recuo, espacos);
      bloco.linhas.push(linha.slice(inicio));
    }
  }
  return blocos;
}

/** Texto exibido de um título: links inline e tags HTML viram o texto visível. */
function textoExibido(titulo) {
  return titulo.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/<[^>]+>/g, "");
}

/** Âncora no formato gerado pelo GitHub, sem o sufixo de repetição. */
export function slug(titulo) {
  return textoExibido(titulo).toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, "").replace(/ /g, "-");
}

/** Títulos ATX fora de blocos de código, com índice da linha, nível e âncora única. */
export function titulos(texto) {
  const contagem = new Map();
  const resultado = [];
  for (const [indice, { linha, codigo }] of linhasForaDeCodigo(texto).entries()) {
    if (codigo) continue;
    const titulo = TITULO.exec(linha);
    if (!titulo) continue;
    const base = slug(titulo[2]);
    const numero = contagem.get(base) ?? 0;
    contagem.set(base, numero + 1);
    resultado.push({ indice, nivel: titulo[1].length, texto: titulo[2], ancora: numero ? `${base}-${numero}` : base });
  }
  return resultado;
}

/** Âncoras de títulos e de elementos HTML `<a id>` ou `<a name>` fora de blocos de código. */
export function ancoras(texto) {
  const resultado = new Set(titulos(texto).map(({ ancora }) => ancora));
  for (const { linha, codigo } of linhasForaDeCodigo(texto)) {
    if (codigo) continue;
    for (const [, nome] of linha.matchAll(/<a\s+(?:[^>]*\s)?(?:id|name)="([^"]+)"/gi)) resultado.add(nome);
  }
  return resultado;
}

/** Trecho da seção com a âncora pedida, até o próximo título de nível igual ou superior; null se ausente. */
export function secao(texto, ancora) {
  const lista = titulos(texto);
  const posicao = lista.findIndex((titulo) => titulo.ancora === ancora);
  if (posicao < 0) return null;
  const { indice, nivel } = lista[posicao];
  const proximo = lista.slice(posicao + 1).find((titulo) => titulo.nivel <= nivel);
  return texto.split(/\r?\n/).slice(indice, proximo?.indice).join("\n");
}

/** Padrão de links inline usado pelos verificadores de documentação. */
export function linksMarkdown() {
  return /!?\[[^\]\n]*\]\((<[^>\n]+>|[^\s)]+)(?:\s+["'][^\n)]*["'])?\)/g;
}
