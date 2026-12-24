/**
 * Resultado de uma operação de mesa em linguagem simples. Puro. Recusa conhecida afirma que nada foi escrito;
 * exceção ou estado não reconhecido é resultado desconhecido. Nada aqui reenvia.
 */
import { limpar } from "./desfechos.js";

const CONFERIR = "Resultado desconhecido: o comando pode ou não ter chegado. Confira na mesa antes de repetir; nada foi reenviado.";

const MOTIVOS = {
  mesa_fora_da_simulacao: "esta tela só opera a mesa simulada, e o endereço cadastrado para a mesa não é de loopback (127.0.0.1:porta).",
  conexao_mesa_indisponivel: "não há conexão de rede cadastrada para esta mesa. Cadastre em Equipamentos e conexões.",
  falha_consulta_conexao: "não foi possível ler a conexão cadastrada da mesa.",
  leitura_falhou: "não foi possível ler a mesa. Confira se o simulador está em execução.",
  canal_nao_resolvido: "o canal não existe na mesa.",
  vinculo_desconhecido: "o vínculo estéreo do canal não é conhecido.",
  vinculo_estereo: "o canal está em par estéreo, e esta operação não aceita par.",
  topologia_indisponivel: "a mesa não informou o vínculo estéreo, o modo do AUX ou o valor atual. Confira o "
    + "simulador e a conexão cadastrada: só a mesa em loopback é aberta.",
  aux_em_modo_matriz: "o AUX está em modo matriz.",
  master_fora_do_envio: "a principal não é uma saída de envio.",
  valor_atual_desconhecido: "a mesa ainda não informou o valor atual.",
  revisao_desconhecida: "a mesa ainda não informou o estado atual.",
  sem_campos: "informe ao menos um campo para ajustar.",
  campo_sem_mapeamento: "esta mesa não tem este campo.",
  valor_invalido: "valor inválido.",
  fora_da_faixa: "valor fora da faixa.",
  fora_do_passo: "valor fora do passo aceito.",
};

const motivoLegivel = (motivo) => (Object.hasOwn(MOTIVOS, motivo ?? "") ? MOTIVOS[motivo]
  : /^[a-z_]+$/.test(motivo ?? "") ? `${motivo}.` : "a aplicação recusou o pedido.");

const RECUSADOS = new Set(["invalido", "negado", "escopo_negado", "indisponivel", "conflito", "cancelado",
  "mesa_indisponivel"]);
const SEM_MOTIVO = {
  invalido: "os valores não combinam entre si; confira os campos.",
  negado: "acesso negado.",
  conflito: "a mesa mudou desde a leitura.",
  cancelado: "o pedido foi cancelado.",
  mesa_indisponivel: "não há ligação com a mesa para esta operação.",
};
const ERROS_DE_CAMPO = { obrigatorio: "Obrigatório.", invalido: "Valor inválido.", desconhecido: "Campo não aceito." };

const comPar = (canais) => (canais?.length > 1 ? ` Vale para o par ${canais.map(limpar).join(" e ")}.` : "");

/** `{tipo, texto, campos?}`; `tipo` é o da mensagem na tela: ok, info, aviso ou erro. */
function simples(resposta) {
  const { estado, motivo, campo, erros } = resposta ?? {};
  if (estado === "aplicado_simulado") return { tipo: "ok", texto: `Aplicado na mesa simulada.${comPar(resposta.canais)}` };
  if (estado === "sem_alteracao") return { tipo: "info", texto: "Sem alteração: a mesa já estava assim." };
  if (estado === "consultado") return { tipo: "ok", texto: "Consultado na mesa simulada." };
  if (estado === "sem_ajuste_para_desfazer") {
    return { tipo: "aviso", texto: "Não há ajuste desta sessão para desfazer." };
  }
  if (estado === "invalido" && Array.isArray(erros)) {
    return {
      tipo: "erro", texto: "Recusado: confira os campos. Nada foi escrito.",
      campos: Object.fromEntries(erros.map((erro) => [erro.campo, ERROS_DE_CAMPO[erro.codigo] ?? "Valor inválido."])),
    };
  }
  if (RECUSADOS.has(estado)) {
    const explicacao = motivo ? motivoLegivel(motivo) : SEM_MOTIVO[estado] ?? "a aplicação recusou o pedido.";
    return {
      tipo: estado === "conflito" ? "aviso" : "erro",
      texto: `Recusado: ${campo ? `${limpar(campo)}: ` : ""}${explicacao} Nada foi escrito.`,
      ...(campo ? { campos: { [campo]: explicacao } } : {}),
    };
  }
  return { tipo: "aviso", texto: `${CONFERIR}${comPar(resposta?.canais)}` };
}

/** Com várias mixagens, cada uma tem o seu resultado, e uma recusa pode vir depois de outra já aplicada. */
export function resultadoDaMesa(resposta) {
  if (resposta?.explicacao) return { tipo: "erro", texto: limpar(resposta.explicacao) };
  const geral = simples(resposta);
  const partes = resposta?.resultados;
  if (!Array.isArray(partes) || !partes.length) return geral;
  const linhas = partes.map((parte) => `${limpar(parte.saida)}: ${simples(parte).texto}`);
  const parcial = resposta.estado !== "aplicado_simulado" && partes.some(({ estado }) => estado === "aplicado_simulado");
  return { ...geral, linhas, ...(parcial ? {
    tipo: "aviso", texto: "Aplicado só em parte. Confira cada mixagem; as seguintes à falha não foram tentadas.",
  } : {}) };
}

const VINCULOS = { sem_vinculo: "sem par estéreo", vinculado: "par estéreo" };
// A razão é "n:1": a unidade cola no número.
const unidadeDe = (limite) => (!limite?.unidade ? "" : limite.unidade.startsWith(":") ? limite.unidade : ` ${limite.unidade}`);

/** Valor lido da mesa, com a unidade do limite. */
export function valorLido(valor, limite) {
  if (typeof valor === "boolean") return valor ? "sim" : "não";
  return `${limpar(valor)}${unidadeDe(limite)}`;
}

/** Faixa aceita de um campo, como a mesa a informou. */
export function faixaDe(limite) {
  if (!limite || limite.tipo === "booleano") return undefined;
  const aceitos = limite.valores ? `aceita ${limite.valores.join(", ")}`
    : `faixa ${limite.minimo} a ${limite.maximo}, passo ${limite.passo}`;
  return `${aceitos}${unidadeDe(limite)}`;
}

/** Linhas de uma leitura: os processamentos em seções; outra resposta, campo a campo. */
export function linhasDaLeitura({ estado: _estado, limites = {}, ...resposta }) {
  const linhas = [];
  function percorrer(chave, valor, recuo, limite) {
    if (valor !== null && typeof valor === "object" && !Array.isArray(valor)) {
      linhas.push(`${recuo}${limpar(chave)}`);
      for (const [filho, interno] of Object.entries(valor)) percorrer(filho, interno, `${recuo}  `, limite?.[filho]);
      return;
    }
    const texto = Array.isArray(valor) ? valor.map(limpar).join(", ") : valorLido(valor, limite);
    linhas.push(`${recuo}${limpar(chave)}: ${texto}`);
  }
  for (const [chave, valor] of Object.entries(resposta)) {
    if (chave !== "processamentos") percorrer(chave, chave === "vinculo" ? VINCULOS[valor] ?? valor : valor, "");
    else for (const [secao, campos] of Object.entries(valor)) percorrer(secao, campos, "", limites[secao]);
  }
  return linhas;
}
