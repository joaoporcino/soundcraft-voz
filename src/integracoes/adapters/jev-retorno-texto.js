import { duvida } from "../../dominio/voz/motivo-de-duvida.js";

const INDEFINIDO = "indefinido";

function choice(instructions, criteria) {
  return { type: "choice", instructions, criteria };
}

function requisicao(state, questions) {
  const expectativas = Object.entries(questions).map(([id, pergunta]) => ({
    id, opcoes: Object.keys(pergunta.criteria),
  }));
  return { state, questions, expectativas };
}

export async function interpretarJevRetornoTexto({ texto, operacao, opcoes, comando }, consultar) {
  const classificacao = await consultar(requisicao({ pedido: texto }, {
    operacao: choice("Qual operação foi pedida? Exija um pedido explícito, completo e para o próprio retorno.", {
      [operacao.id]: operacao.descricao,
      sem_comando: "Comentário ou ausência de pedido de ajuste.",
      duvida: "Pedido ambíguo, incompleto ou de outra operação.",
    }),
  }));
  if (classificacao.estado !== "interpretado") return classificacao;
  const intencao = classificacao.resposta.answers.operacao.choice;
  if (intencao === "duvida") return duvida("acao_indefinida");
  if (intencao !== operacao.id) return { estado: intencao };
  if (!comando) return { estado: "interpretacao_invalida" };

  const niveis = { [String(comando.nivel)]: `Nível absoluto ${comando.nivel} explicitamente pedido.` };
  const fontes = Object.fromEntries(Array.from(opcoes, ([id, { rotulo }]) => [id, rotulo]));
  const detalhes = await consultar(requisicao({ pedido: texto, operacao: operacao.id }, {
    fonte: choice("Qual destas fontes o pedido quer ajustar no próprio retorno?", {
      ...fontes, [INDEFINIDO]: "Fonte ausente ou ambígua.",
    }),
    nivel: choice("Qual o nível absoluto explícito pedido para a fonte?", {
      ...niveis, [INDEFINIDO]: "Nível ausente, ambíguo ou mencionado com outro sentido.",
    }),
  }));
  if (detalhes.estado !== "interpretado") return detalhes;
  const { fonte, nivel } = detalhes.resposta.answers;
  if (fonte.choice === INDEFINIDO) return duvida("alvo_indefinido");
  if (nivel.choice === INDEFINIDO) return duvida("valor_indefinido");
  if (opcoes.get(fonte.choice)?.rotulo !== comando.rotulo || Number(nivel.choice) !== comando.nivel) {
    return { estado: "interpretacao_invalida" };
  }
  return { estado: "proposta", parametros: { fonte: fonte.choice, nivel: Number(nivel.choice) } };
}

export function criarEtapasJevRetorno({ texto, operacoes, opcoes }, consultar) {
  const fontes = Object.fromEntries(Array.from(opcoes, ([id, { rotulo }]) => [id, rotulo]));
  const disponiveis = new Map(operacoes.map((operacao) => [operacao.id, operacao]));
  const criteriosOperacoes = Object.fromEntries(operacoes.map(({ id, descricao }) => [id, descricao]));
  // O provedor recebe o plano com os parâmetros no nível da ação.
  const contexto = (plano) => ({
    pedido: texto, fontes,
    plano: plano.map(({ posicao, operacao_id, parametros }) => ({ posicao, operacao_id, ...parametros })),
  });

  return {
    async escolher(plano) {
      const etapa = await consultar(requisicao(contexto(plano), {
        operacao: choice("Considere o pedido integral e o plano na ordem. Escolha a próxima ação ainda não coberta. Use fim se o pedido estiver integralmente coberto ou se for apenas um comentário. Use duvida se uma ação, condição, alvo ou destino não puder ser representado ou se houver ambiguidade. Uma negação não autoriza ajuste.", {
          ...criteriosOperacoes,
          fim: "O pedido está completo com o plano atual ou é um comentário sem ação.",
          duvida: "Pedido ambíguo, incompleto, ou fora das operações, fontes e destino permitidos.",
        }),
      }));
      if (etapa.estado !== "interpretado") return etapa;
      const id = etapa.resposta.answers.operacao.choice;
      if (id === "duvida") return duvida("acao_indefinida");
      return disponiveis.has(id) ? { estado: "operacao", id } : { estado: id };
    },
    async resolver(plano, id) {
      const { minimo, maximo } = disponiveis.get(id).parametros.find(({ nome }) => nome === "nivel").restricoes;
      const niveis = Object.fromEntries(Array.from({ length: maximo - minimo + 1 }, (_, indice) => {
        const valor = minimo + indice;
        return [String(valor), `Nível absoluto ${valor}`];
      }));
      const etapa = await consultar(requisicao({ ...contexto(plano), operacao: id, posicao: plano.length + 1 }, {
        fonte: choice("Qual fonte autorizada é o alvo do próximo ajuste absoluto ainda não coberto no próprio retorno?", {
          ...fontes, [INDEFINIDO]: "Fonte não identificada de forma inequívoca entre as fontes disponíveis.",
        }),
        nivel: choice("Qual inteiro foi pedido explicitamente para essa mesma ação, na ordem do pedido, após as ações no plano?", {
          ...niveis, ausente: "Não foi pedido um nível absoluto.",
          incerto: "O pedido não associa inequivocamente um nível a esta ação.",
          fora_do_dominio: "O nível pedido está fora dos inteiros oferecidos.",
        }),
      }));
      if (etapa.estado !== "interpretado") return etapa;
      const { fonte, nivel } = etapa.resposta.answers;
      if (fonte.choice === INDEFINIDO) return duvida("alvo_indefinido");
      if (!Object.hasOwn(niveis, nivel.choice)) return duvida("valor_indefinido");
      return { estado: "argumentos", parametros: { fonte: fonte.choice, nivel: Number(nivel.choice) } };
    },
  };
}
