import { gerarCandidatosTrechoPaginados } from "./candidatos-trecho.js";
import { criarPlanoAcoes } from "./criar-plano-acoes.js";
import { resolverReferenciaContexto } from "./resolver-referencia-contexto.js";
import { resolverReferenciasAcoes } from "./resolver-referencias-acoes.js";
import { erroDeclaracaoSchema, violacaoSchema } from "./schema-parametro.js";
import { validarEnvelopeResposta } from "./validar-envelope-resposta.js";

const TIPOS_PARAMETRO = new Set(["texto", "numero", "inteiro", "booleano", "enum", "referencia", "objeto", "lista"]);
const TIPOS_ESCALARES = new Set(["texto", "numero", "inteiro", "booleano", "enum"]);
const EFEITOS = new Set(["leitura", "cadastro", "mesa", "administracao"]);
const TIPOS_COMPOSTOS = new Set(["objeto", "lista"]);
const CONFIRMACOES = new Set(["exigida", "politica_local"]);

function ehObjeto(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function textoNaoVazio(valor) {
  return typeof valor === "string" && valor.trim() !== "";
}

function chavesExatas(valor, esperadas) {
  if (!ehObjeto(valor)) return false;
  const chaves = Object.keys(valor).sort();
  const ordenadas = [...esperadas].sort();
  return chaves.length === ordenadas.length && chaves.every((chave, indice) => chave === ordenadas[indice]);
}

function falha(erro) {
  return { valido: false, erro };
}

function validarPedido(pedido, contexto) {
  const campos = ["versao", "pedido_id", "texto", "origem", "origem_voz", "provedor", "consentimento_id", "retrato_id", "catalogo_versao"];
  if (!chavesExatas(pedido, campos)) return "pedido_invalido";
  if (pedido.versao !== "harness.v1" || !textoNaoVazio(pedido.pedido_id)
    || !textoNaoVazio(pedido.texto) || !textoNaoVazio(pedido.provedor)
    || !textoNaoVazio(pedido.consentimento_id) || !textoNaoVazio(pedido.retrato_id)
    || !textoNaoVazio(pedido.catalogo_versao)
    || !["texto", "transcricao"].includes(pedido.origem)) return "pedido_invalido";

  if (pedido.origem === "transcricao" && pedido.origem_voz === null) return "origem_voz_ausente";
  if (pedido.origem_voz !== null) {
    if (!chavesExatas(pedido.origem_voz, ["tipo", "id", "escopo"])
      || pedido.origem_voz.tipo !== "modelo.origem_captura_voz") {
      return "origem_voz_invalida";
    }
    const resolucao = resolverReferenciaContexto(pedido.origem_voz, contexto);
    if (!resolucao.resolvida) return resolucao.erro;
  }
  return null;
}

function validarContexto(contexto, pedido) {
  const campos = ["versao", "retrato_id", "gerado_em", "completude", "escopo", "entidades", "observacoes"];
  if (!chavesExatas(contexto, campos) || contexto.versao !== "harness.v1"
    || contexto.retrato_id !== pedido.retrato_id || typeof contexto.gerado_em !== "string"
    || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(contexto.gerado_em)
    || !Number.isFinite(Date.parse(contexto.gerado_em))
    || !["completa_no_escopo", "parcial"].includes(contexto.completude)
    || !textoNaoVazio(contexto.escopo) || !Array.isArray(contexto.entidades)
    || !Array.isArray(contexto.observacoes)) return "contexto_invalido";
  return null;
}

function validarCatalogo(catalogo, pedido) {
  const campos = ["versao", "completude", "operacoes"];
  if (!chavesExatas(catalogo, campos) || !textoNaoVazio(catalogo.versao)
    || catalogo.versao !== pedido.catalogo_versao
    || !["completa_no_escopo", "parcial"].includes(catalogo.completude)
    || !Array.isArray(catalogo.operacoes)) return "catalogo_invalido";

  const ids = new Set();
  for (const operacao of catalogo.operacoes) {
    const opcionais = ehObjeto(operacao) && Object.hasOwn(operacao, "cria") ? ["cria"] : [];
    if (!chavesExatas(operacao, ["id", "descricao", "parametros", "efeito", "capacidade", "confirmacao", "revisao_exigida", ...opcionais])
      || (opcionais.length && !textoNaoVazio(operacao.cria))) {
      return "operacao_catalogo_invalida";
    }
    if (!textoNaoVazio(operacao.id) || ids.has(operacao.id) || !textoNaoVazio(operacao.descricao)
      || !Array.isArray(operacao.parametros) || !EFEITOS.has(operacao.efeito)
      || !(operacao.capacidade === null || textoNaoVazio(operacao.capacidade))
      || !CONFIRMACOES.has(operacao.confirmacao) || typeof operacao.revisao_exigida !== "boolean") {
      return ids.has(operacao.id) ? "operacao_catalogo_duplicada" : "operacao_catalogo_invalida";
    }
    ids.add(operacao.id);

    const nomes = new Set();
    for (const parametro of operacao.parametros) {
      if (!chavesExatas(parametro, ["nome", "tipo", "obrigatorio", "restricoes"])) return "parametro_catalogo_invalido";
      if (!textoNaoVazio(parametro.nome) || nomes.has(parametro.nome) || !TIPOS_PARAMETRO.has(parametro.tipo)
        || typeof parametro.obrigatorio !== "boolean" || !ehObjeto(parametro.restricoes)) {
        return nomes.has(parametro.nome) ? "parametro_catalogo_duplicado" : "parametro_catalogo_invalido";
      }
      nomes.add(parametro.nome);
      if (parametro.tipo === "referencia" && !textoNaoVazio(parametro.restricoes.tipo)) {
        return "tipo_referencia_catalogo_invalido";
      }
      if (TIPOS_COMPOSTOS.has(parametro.tipo) && erroDeclaracaoSchema(parametro)) {
        return "schema_catalogo_invalido";
      }
    }
  }
  return null;
}

function tipoEstruturalValido(valor, tipo) {
  if (valor === null || valor === undefined) return false;
  switch (tipo) {
    case "texto": return typeof valor === "string";
    case "numero": return typeof valor === "number" && Number.isFinite(valor);
    case "inteiro": return Number.isInteger(valor);
    case "booleano": return typeof valor === "boolean";
    case "enum": return typeof valor === "string" || typeof valor === "boolean"
      || (typeof valor === "number" && Number.isFinite(valor));
    case "referencia": return ehObjeto(valor);
    case "objeto": return ehObjeto(valor);
    case "lista": return Array.isArray(valor);
    default: return false;
  }
}

function validarParametrosAcao(acao, operacao) {
  if (!ehObjeto(acao.parametros)) return { erro: "parametros_acao_invalidos" };
  const definicoes = new Map(operacao.parametros.map((parametro) => [parametro.nome, parametro]));
  for (const nome of Object.keys(acao.parametros)) {
    if (!definicoes.has(nome)) return { erro: "parametro_acao_desconhecido" };
  }
  for (const parametro of operacao.parametros) {
    const presente = Object.hasOwn(acao.parametros, parametro.nome);
    if (!presente) {
      if (parametro.obrigatorio) return { erro: "parametro_obrigatorio_ausente" };
      continue;
    }
    const valor = acao.parametros[parametro.nome];
    if (valor === null && TIPOS_ESCALARES.has(parametro.tipo)
      && Object.hasOwn(parametro.restricoes, "nulo_permitido")
      && parametro.restricoes.nulo_permitido === true) continue;
    if (!tipoEstruturalValido(valor, parametro.tipo)) return { erro: "tipo_parametro_invalido" };
    if (TIPOS_COMPOSTOS.has(parametro.tipo)) {
      const violacao = violacaoSchema(valor, parametro.restricoes.schema);
      if (violacao) return { ...violacao, parametro: parametro.nome };
    }
    if (parametro.tipo === "referencia" && !chavesExatas(valor, ["tipo", "id", "escopo"])
      && !chavesExatas(valor, ["tipo", "acao"])) {
      return { erro: "referencia_invalida" };
    }
  }
  return null;
}

/** Valor de origem `trecho` precisa ser um dos trechos do texto do pedido, como no laço. */
function validarTrechos(acao, operacao, texto) {
  const ditos = operacao.parametros.filter(({ nome, restricoes }) => restricoes.origem === "trecho"
    && Object.hasOwn(acao.parametros, nome) && acao.parametros[nome] !== null);
  if (!ditos.length) return null;
  const gerados = gerarCandidatosTrechoPaginados(texto);
  if (!gerados.valido) return { erro: "limite_trechos" };
  const fora = ditos.find(({ nome }) => !gerados.trechos.includes(acao.parametros[nome]));
  return fora ? { erro: "trecho_fora_do_pedido", parametro: fora.nome } : null;
}

/** Valida integralmente o envelope e a estrutura das ações antes do planejador/fila de teste. */
export function preflightLoteProposto({ pedido, catalogo, contexto, resultado } = {}) {
  if (!ehObjeto(pedido) || !ehObjeto(contexto) || !ehObjeto(catalogo) || !ehObjeto(resultado)) {
    return falha("entrada_invalida");
  }

  const erroPedido = validarPedido(pedido, contexto);
  if (erroPedido) return falha(erroPedido);
  const erroContexto = validarContexto(contexto, pedido);
  if (erroContexto) return falha(erroContexto);
  if (contexto.completude !== "completa_no_escopo") return falha("contexto_parcial");
  const erroCatalogo = validarCatalogo(catalogo, pedido);
  if (erroCatalogo) return falha(erroCatalogo);
  if (catalogo.completude !== "completa_no_escopo") return falha("catalogo_parcial");

  if (!chavesExatas(resultado, ["versao", "pedido_id", "retrato_id", "catalogo_versao", "tipo", "acoes", "esclarecimento", "erro"])) {
    return falha("resultado_invalido");
  }
  const envelope = validarEnvelopeResposta(pedido, catalogo, resultado);
  if (!envelope.valido) return { valido: false, erro: "envelope_invalido", detalhes: envelope.erros };
  if (resultado.tipo !== "proposta") return falha("resultado_sem_proposta");

  const plano = criarPlanoAcoes(resultado.acoes);
  if (!plano.valido) return falha("acoes_malformadas");

  // Valida a cópia que sai no plano, não o objeto recebido.
  for (const acao of plano.plano.acoes) {
    const operacao = catalogo.operacoes.find((item) => item.id === acao.operacao_id);
    const erroParametros = validarParametrosAcao(acao, operacao) ?? validarTrechos(acao, operacao, pedido.texto);
    if (erroParametros) return { valido: false, ...erroParametros, posicao: acao.posicao };
  }

  const referencias = resolverReferenciasAcoes(plano.plano.acoes, catalogo, contexto);
  if (!referencias.valido) {
    return {
      valido: false,
      erro: referencias.erro,
      ...(referencias.posicao === undefined ? {} : { posicao: referencias.posicao }),
      ...(referencias.parametro === undefined ? {} : { parametro: referencias.parametro }),
    };
  }

  return {
    valido: true,
    pedido_id: pedido.pedido_id,
    retrato_id: pedido.retrato_id,
    catalogo_versao: pedido.catalogo_versao,
    plano: plano.plano,
    referencias: referencias.acoes,
  };
}
