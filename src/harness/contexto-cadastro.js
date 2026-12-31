/**
 * Candidatos locais de um pedido de cadastro. Só entra o cadastro citado na frase, com um ID opaco por
 * pedido e um rótulo formado pelas palavras ditas: nem o ID local nem palavra não citada podem sair.
 * A autorização e a consulta dos cadastros são do chamador.
 */
import { gerarCandidatosTrechoPaginados } from "./candidatos-trecho.js";

const PALAVRA = /[\p{L}\p{N}](?:\S*[\p{L}\p{M}\p{N}])?/gu;
/** Palavras de ligação não bastam para citar um cadastro. */
const LIGACOES = new Set(["a", "as", "o", "os", "e", "de", "da", "do", "das", "dos"]);

const texto = (valor) => typeof valor === "string" && valor.trim() !== "";
const normalizar = (valor) => valor.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const palavras = (valor) => valor.match(PALAVRA) ?? [];
const parametrosDe = (catalogo) => catalogo.flatMap(({ parametros }) => parametros);

function citar(rotulo, ditas) {
  const citadas = [...new Set(palavras(rotulo).map(normalizar).filter((palavra) => ditas.has(palavra)))];
  return {
    rotulo: citadas.map((palavra) => ditas.get(palavra)).join(" "),
    significativas: new Set(citadas.filter((palavra) => !LIGACOES.has(palavra))),
  };
}

/** Outro candidato que casa com todas as palavras ditas deste torna a escolha indistinguível. */
function ambiguo(item, itens) {
  return itens.some((outro) => outro !== item && [...item.significativas].every((p) => outro.significativas.has(p)));
}

function mencoesDeEtapa(pedido, item) {
  if (!texto(item.rotuloEtapa) || !texto(item.rotuloEvento)) return false;
  const termos = palavras(normalizar(pedido));
  const limite = termos.findIndex((termo) => termo === "para" || termo === "como");
  if (limite < 0) return false;
  const antes = termos.slice(0, limite);
  const etapa = palavras(normalizar(item.rotuloEtapa));
  const evento = palavras(normalizar(item.rotuloEvento));
  if (!etapa.length || !evento.length || etapa.join(" ") === evento.join(" ")) return false;
  const posicoes = (marcador, nome) => antes.flatMap((palavra, indice) => {
    if (palavra !== marcador || !nome.every((parte, i) => antes[indice + i + 1] === parte)) return [];
    const fim = indice + nome.length;
    const proxima = antes[fim + 1];
    const fronteira = proxima === undefined || (marcador === "evento" && ["renomeie", "renomear"].includes(proxima))
      || (marcador === "etapa" && ["do", "no"].includes(proxima) && antes[fim + 2] === "evento");
    return fronteira ? [{ inicio: indice, fim }] : [];
  });
  return posicoes("etapa", etapa).some((a) => posicoes("evento", evento).some((b) => a.fim < b.inicio || b.fim < a.inicio));
}

function mencoesDePorta(pedido, item) {
  if (!texto(item.rotuloPorta) || !texto(item.rotuloEquipamento)) return false;
  const termos = palavras(normalizar(pedido));
  const porta = palavras(normalizar(item.rotuloPorta));
  const equipamento = palavras(normalizar(item.rotuloEquipamento));
  if (!porta.length || !equipamento.length) return false;
  return termos.some((termo, inicio) => {
    if (termo !== "porta" || !porta.every((parte, i) => termos[inicio + 1 + i] === parte)) return false;
    const marcador = inicio + 1 + porta.length;
    if (termos[marcador] !== "do" || termos[marcador + 1] !== "equipamento"
      || !equipamento.every((parte, i) => termos[marcador + 2 + i] === parte)) return false;
    const fim = marcador + 2 + equipamento.length;
    return termos[fim] === undefined || (["e", "com", "a"].includes(termos[fim]) && termos[fim + 1] === "porta");
  });
}

/**
 * `cadastros` associa o tipo da referência a `{ id, rotulo, escopo? }`, já filtrados pela autorização.
 * O `mapa` e as `opcoes` ficam locais; somente `projecao` pode sair.
 */
export function montarContextoCadastro({ pedido, catalogo, cadastros = {}, revisoes } = {}) {
  if (!texto(pedido) || !Array.isArray(catalogo)) return { valido: false, erro: "entrada_invalida" };
  const parametros = parametrosDe(catalogo);
  const projecao = { pedido, plano: [] };

  if (parametros.some(({ restricoes }) => restricoes.origem === "trecho")) {
    const gerados = gerarCandidatosTrechoPaginados(pedido);
    if (!gerados.valido) return { valido: false, erro: gerados.erro };
    projecao.trechos = gerados.trechos;
  }

  const ditas = new Map();
  for (const palavra of palavras(pedido)) {
    if (!ditas.has(normalizar(palavra))) ditas.set(normalizar(palavra), palavra);
  }
  const opcoes = new Map();
  const referencias = {};
  const portasLocais = [];
  projecao.candidatos = {};
  const tipos = new Set(parametros.filter(({ tipo }) => tipo === "referencia").map(({ restricoes }) => restricoes.tipo));
  for (const tipo of tipos) {
    const lista = Object.hasOwn(cadastros, tipo) ? cadastros[tipo] : [];
    if (!Array.isArray(lista) || !lista.every((item) => texto(item?.id) && texto(item?.rotulo))) {
      return { valido: false, erro: "entrada_invalida" };
    }
    const citados = lista.filter((item) => (tipo !== "modelo.etapa_em_evento" || mencoesDeEtapa(pedido, item))
        && (tipo !== "modelo.porta_equipamento" || pedido.split(/[,;]/u).some((trecho) => mencoesDePorta(trecho, item))))
      .map((item) => ({ id: item.id, escopo: item.escopo ?? null, local: item, ...citar(item.rotulo, ditas) }))
      .filter(({ significativas }) => significativas.size);
    projecao.candidatos[tipo] = citados.map((item) => {
      const opaco = `r${opcoes.size + 1}`;
      opcoes.set(opaco, { tipo, ambiguo: ambiguo(item, citados) });
      referencias[opaco] = { tipo, id: item.id, escopo: item.escopo };
      if (tipo === "modelo.porta_equipamento") portasLocais.push({ opaco, item: item.local });
      return { id: opaco, rotulo: item.rotulo };
    });
  }
  let conexoesInvalidas = false;
  const paresPortas = pedido.split(/[,;]/u).flatMap((trecho) => {
    const termos = palavras(normalizar(trecho));
    const verbos = ["conecte", "conecta", "conectar", "ligue", "liga", "ligar"];
    if (!termos.some((termo) => verbos.includes(termo)) || !termos.includes("porta")) return [];
    if (!verbos.includes(termos[0]) || termos.filter((termo) => termo === "porta").length !== 2) {
      conexoesInvalidas = true;
      return [];
    }
    const citadas = portasLocais.filter(({ item }) => mencoesDePorta(trecho, item));
    const textoDaPorta = ({ item }) => ["porta", ...palavras(normalizar(item.rotuloPorta)), "do", "equipamento",
      ...palavras(normalizar(item.rotuloEquipamento))];
    const pares = citadas.flatMap((a) => citadas.filter((b) => b !== a).flatMap((b) => ["e", "com", "a"].flatMap((conector) => {
      const esperado = [termos[0], ...textoDaPorta(a), conector, ...textoDaPorta(b)];
      return esperado.length === termos.length && esperado.every((valor, indice) => valor === termos[indice])
        ? [[a.opaco, b.opaco]] : [];
    })));
    if (pares.length !== 1) { conexoesInvalidas = true; return []; }
    return pares;
  });
  return { valido: true, projecao, catalogo, opcoes, mapa: { referencias, paresPortas, conexoesInvalidas }, revisoes };
}

/** Cada ação deve usar um par dito na mesma cláusula e cada ocorrência só autoriza uma ação. */
export function conferirParesDePortas(acoes, { mapa }) {
  if (mapa.conexoesInvalidas) return false;
  const disponiveis = (mapa.paresPortas ?? []).map((par) => [...par]);
  for (const acao of acoes.filter(({ operacao_id }) => operacao_id === "conexao_portas_conectar")) {
    const a = acao.parametros?.["porta-a"];
    const b = acao.parametros?.["porta-b"];
    const indice = disponiveis.findIndex(([x, y]) => (a === x && b === y) || (a === y && b === x));
    if (indice < 0) return false;
    disponiveis.splice(indice, 1);
  }
  return disponiveis.length === 0;
}

/**
 * Troca os IDs opacos do plano do laço pelas referências locais, na forma que o preflight recebe.
 * Referência a item de ação anterior segue como veio; chave desconhecida também, e o preflight a recusa.
 */
export function traduzirReferenciasCadastro(acoes, { catalogo, mapa, projecao }) {
  return acoes.map(({ posicao, operacao_id, parametros }) => {
    const declarados = catalogo.find(({ id }) => id === operacao_id)?.parametros ?? [];
    const ehOpaco = (nome, valor) => declarados.some((p) => p.nome === nome && p.tipo === "referencia")
      && typeof valor === "string" && Object.hasOwn(mapa.referencias, valor);
    return {
      posicao,
      operacao_id,
      parametros: Object.fromEntries(Object.entries(parametros)
        .map(([nome, valor]) => [nome, ehOpaco(nome, valor) ? { ...mapa.referencias[valor] } : valor])),
      trecho: projecao.pedido,
    };
  });
}
