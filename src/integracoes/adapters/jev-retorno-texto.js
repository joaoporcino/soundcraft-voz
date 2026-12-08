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
  if (fonte.choice === INDEFINIDO || nivel.choice === INDEFINIDO) return { estado: "duvida" };
  if (opcoes.get(fonte.choice)?.rotulo !== comando.rotulo || Number(nivel.choice) !== comando.nivel) {
    return { estado: "interpretacao_invalida" };
  }
  return { estado: "proposta", fonte: fonte.choice, nivel: Number(nivel.choice) };
}
