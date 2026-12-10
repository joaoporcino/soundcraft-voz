export async function consultarEscolhaJev({ texto, instrucoes, criterios }, { transportar, signal }) {
  const resposta = await transportar({
    state: { pedido: texto },
    questions: { comando: { type: "choice", instructions: instrucoes, criteria: criterios } },
    expectativas: [{ id: "comando", opcoes: Object.keys(criterios) }],
  }, { signal });
  return resposta.answers.comando.choice;
}
