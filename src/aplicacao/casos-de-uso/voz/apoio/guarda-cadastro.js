/**
 * Conferência determinística da frase de um pedido de cadastro, além do julgamento do provedor: negação,
 * número dito e não usado e verbo explícito nas operações que mudam o que já vale.
 */
const semAcentos = (texto) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const palavrasDe = (texto) => semAcentos(texto).match(/[\p{L}\p{N}]+/gu) ?? [];

const NEGACOES = new Set(["nao", "nem", "nunca", "jamais"]);

/** "um" e "uma" são artigos na maioria das frases e não contam. */
const UNIDADES = ["dois", "tres", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze",
  "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const NUMEROS = new Map([
  ...UNIDADES.map((palavra, indice) => [palavra, indice + 2]),
  ["duas", 2], ["catorze", 14], ["vinte", 20], ["trinta", 30],
]);
const UNIDADE_COMPOSTA = new Map([["um", 1], ["uma", 1],
  ...UNIDADES.slice(0, 8).map((palavra, indice) => [palavra, indice + 2]), ["duas", 2]]);

/** Números soltos da frase, em algarismos ou por extenso; "SM58" é nome, não número. */
function numerosDe(texto) {
  const palavras = palavrasDe(texto);
  const numeros = [];
  for (let indice = 0; indice < palavras.length; indice += 1) {
    const palavra = palavras[indice];
    if (/^\d+$/.test(palavra)) numeros.push(Number(palavra));
    else if (NUMEROS.has(palavra)) {
      let valor = NUMEROS.get(palavra);
      if (valor >= 20 && palavras[indice + 1] === "e" && UNIDADE_COMPOSTA.has(palavras[indice + 2])) {
        valor += UNIDADE_COMPOSTA.get(palavras[indice + 2]);
        indice += 2;
      }
      numeros.push(valor);
    }
  }
  return numeros;
}

const formas = (...verbos) => new Set(verbos);
const REMOVER = formas("remove", "remova", "remover", "tira", "tire", "tirar", "retira", "retire",
  "retirar", "desvincula", "desvincule", "desvincular", "desfaz", "desfaca", "desfazer");
const INATIVAR = formas("inativa", "inative", "inativar", "desativa", "desative", "desativar");
const REATIVAR = formas("reativa", "reative", "reativar");
const CONEXAO = formas("configura", "configure", "configurar", "altera", "altere", "alterar", "muda", "mude", "mudar", "define", "defina", "definir");
const ATUALIZAR = formas("altera", "altere", "alterar", "atualiza", "atualize", "atualizar", "renomeia",
  "renomeie", "renomear", "muda", "mude", "mudar", "troca", "troque", "trocar");
/** Sem o verbo na frase, a operação escolhida não é um pedido explícito. */
const VERBOS = Object.freeze({
  evento_selecionar: formas("seleciona", "selecione", "selecionar", "ativa", "ative", "ativar", "aplica",
    "aplique", "aplicar", "inicia", "inicie", "iniciar", "comeca", "comece", "comecar", "muda", "mude", "mudar",
    "troca", "troque", "trocar", "agora"),
  evento_encerrar: formas("encerra", "encerre", "encerrar", "termina", "termine", "terminar", "terminou",
    "acaba", "acabe", "acabar", "acabou", "finaliza", "finalize", "finalizar", "fecha", "feche", "fechar"),
  evento_etapa_trocar: formas("troca", "troque", "trocar", "muda", "mude", "mudar", "passa", "passe", "passar",
    "vai", "vamos", "comeca", "comece", "comecar", "inicia", "inicie", "iniciar", "volta", "volte", "voltar",
    "agora"),
  pessoa_inativar: INATIVAR,
  pessoa_reativar: REATIVAR,
  equipamento_inativar: INATIVAR,
  equipamento_reativar: REATIVAR,
  conexao_mesa_salvar: CONEXAO,
  acl_conceder: formas("concede", "conceda", "conceder", "permite", "permita", "permitir", "libera", "libere", "liberar"),
  acl_revogar: formas("revoga", "revogue", "revogar", "retira", "retire", "retirar", "remove", "remova", "remover"),
  papel_cadastrar: formas("cria", "crie", "criar", "cadastra", "cadastre", "cadastrar"),
  papel_atualizar: ATUALIZAR,
  papel_excluir: formas("exclui", "exclua", "excluir", "apaga", "apague", "apagar", "deleta", "delete", "deletar"),
  equipe_excluir: formas("exclui", "exclua", "excluir", "apaga", "apague", "apagar", "deleta", "delete", "deletar"),
  evento_excluir: formas("exclui", "exclua", "excluir", "apaga", "apague", "apagar", "deleta", "delete", "deletar"),
  equipe_criar: formas("cria", "crie", "criar", "cadastra", "cadastre", "cadastrar"),
  equipe_atualizar: ATUALIZAR,
  evento_atualizar: ATUALIZAR,
  evento_etapa_renomear: ATUALIZAR,
  conexao_portas_conectar: formas("conecta", "conecte", "conectar", "liga", "ligue", "ligar"),
  vinculo_entrada_remover: REMOVER,
  vinculo_retorno_remover: REMOVER,
  evento_remover_participante: REMOVER,
  evento_remover_equipamento: REMOVER,
  pessoa_remover_papel: REMOVER,
  pessoa_remover_equipamento: REMOVER,
  equipe_remover_integrante: REMOVER,
});

export const ehEscala = (id) => /^evento_(adicionar|remover)_(participante|equipamento)$/.test(id);

export const temNegacao = (texto) => palavrasDe(texto).some((palavra) => NEGACOES.has(palavra));

function nomeNovoDaEtapaConfere(texto, nome) {
  if (typeof texto !== "string" || typeof nome !== "string" || !nome.trim()) return false;
  const separador = /\b(?:para|como)\b/iu.exec(texto);
  if (!separador) return false;
  const depois = texto.slice(separador.index + separador[0].length).split(/[,;]/u, 1)[0]
    .trim().replace(/[.!?]+$/u, "").trim();
  const normalizar = (valor) => semAcentos(valor).replace(/\s+/gu, " ");
  return Boolean(depois) && normalizar(depois) === normalizar(nome.trim());
}

/**
 * `acoes` traz os parâmetros como o laço os devolveu e `rotulos` os dos candidatos referenciados. Devolve o
 * motivo da dúvida ou `null`.
 */
export function motivoDaDuvidaNoCadastro(texto, acoes, rotulos = [], eventos = []) {
  if (acoes.some(({ operacao_id, parametros }) => operacao_id === "evento_etapa_renomear"
    && !nomeNovoDaEtapaConfere(texto, parametros.nome))) return "duvida";
  if (eventos.length && acoes.some(({ operacao_id, parametros }) =>
    (ehEscala(operacao_id) && parametros.id === undefined)
      || (operacao_id === "evento_etapa_criar" && parametros.evento === undefined))) {
    return "duvida";
  }
  const palavras = new Set(palavrasDe(texto));
  const administracaoAcl = acoes.filter(({ operacao_id }) => ["acl_conceder", "acl_revogar"].includes(operacao_id));
  if (administracaoAcl.length) {
    const sequencia = palavrasDe(texto).join(" ");
    const permissao = administracaoAcl[0].parametros.permissao;
    const termos = typeof permissao === "string" ? palavrasDe(permissao).join(" ") : "";
    const trechoExato = (trecho) => (` ${sequencia} `).includes(` ${trecho} `);
    if (acoes.length !== 1 || !termos || !trechoExato(`permissao ${termos}`) || !trechoExato("alcance qualquer")
      || ["proprio", "propria", "proprios", "proprias", "fixo", "fixa", "somente", "apenas"].some((p) => palavras.has(p))) {
      return "pedido_ambiguo";
    }
  }
  const semVerbo = acoes.some(({ operacao_id: id }) => Object.hasOwn(VERBOS, id)
    && ![...VERBOS[id]].some((verbo) => palavras.has(verbo)));
  if (semVerbo) return "pedido_sem_verbo_explicito";
  const usados = new Set([
    ...acoes.flatMap(({ parametros }) => Object.values(parametros)
      .flatMap((valor) => (Number.isInteger(valor) ? [valor] : typeof valor === "string" ? numerosDe(valor) : []))),
    ...rotulos.flatMap(numerosDe),
  ]);
  return numerosDe(texto).every((numero) => usados.has(numero)) ? null : "numero_nao_usado";
}
