/** Classificação pura das respostas da porta. Estado não reconhecido nunca vira sucesso nem lista vazia. */

const CONSULTAS = new Set(["lido", "consultado"]);
const PERSISTIDOS = new Set(["pessoa_cadastrada", "pessoa_atualizada", "pessoa_inativada", "pessoa_reativada",
  "equipamento_cadastrado", "equipamento_atualizado", "porta_atualizada", "equipamento_inativado",
  "equipamento_reativado", "conexao_salva"]);
const NEGADOS = new Set(["negado", "acesso_negado", "escopo_negado"]);
const INDISPONIVEIS = new Set(["cadastros_indisponiveis", "indisponivel"]);
const CONFLITOS = new Set(["conflito", "conflito_revisao"]);
const ERROS_DE_CAMPO = { obrigatorio: "Obrigatório.", invalido: "Valor inválido.", desconhecido: "Campo não aceito." };

/** Remove caracteres de controle de dados e da digitação, para que não alterem o terminal. */
export const limpar = (valor) => String(valor).replace(/\p{Cc}/gu, "");

/** Só repete códigos e mensagens conhecidas do domínio; outro texto de exceção pode conter caminho ou dado. */
function motivoLegivel(motivo) {
  if (typeof motivo !== "string") return "a aplicação recusou o pedido";
  const conhecido = motivo === "porta não encontrada"
    || /^[a-z_]+(: [a-z_.[\]0-9]+)?$/.test(motivo) || /^ID já cadastrado: /.test(motivo)
    || /^(id|nome) deve ser texto não vazio$/.test(motivo) || /^\S+ (não encontrado|inativo): /.test(motivo);
  return conhecido ? limpar(motivo) : "a aplicação recusou o pedido";
}

export function classificar(resposta, { mutacao = false } = {}) {
  const { estado, motivo } = resposta ?? {};
  if (CONSULTAS.has(estado) && !mutacao) {
    const lista = Object.values(resposta).find(Array.isArray);
    return { tipo: lista && !lista.length ? "vazio" : "dados", mensagem: "" };
  }
  if (PERSISTIDOS.has(estado) && mutacao) return { tipo: "persistido", mensagem: "" };
  if (NEGADOS.has(estado)) return { tipo: "recusado", mensagem: "Acesso negado pela aplicação." };
  if (estado === "invalido" && Array.isArray(resposta.erros)) {
    const campos = Object.fromEntries(resposta.erros.map(({ campo, codigo }) => [campo, ERROS_DE_CAMPO[codigo] ?? "Valor inválido."]));
    return { tipo: "invalido", mensagem: "Confira os campos.", campos };
  }
  if (CONFLITOS.has(estado) || (estado === "recusado" && CONFLITOS.has(motivo))) {
    return { tipo: "conflito", mensagem: "Conflito de revisão. Recarregue antes de repetir." };
  }
  if (estado === "recusado") return { tipo: "recusado", mensagem: `Recusado: ${motivoLegivel(motivo)}` };
  if (estado === "nao_encontrado") return { tipo: "ausente", mensagem: "Registro não encontrado." };
  if (INDISPONIVEIS.has(estado)) return { tipo: "indisponivel", mensagem: "Cadastros indisponíveis." };
  if (mutacao) return { tipo: "efeito_desconhecido", mensagem: "Efeito desconhecido. Consulte o cadastro antes de repetir." };
  return { tipo: "falha", mensagem: "Falha na consulta." };
}
