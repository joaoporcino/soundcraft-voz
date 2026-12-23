/**
 * Porta das telas: `listar()` devolve a projeção "tui" do catálogo comum e `despachar()` usa a fachada.
 * O operador e as dependências vêm da composição, separados dos parâmetros coletados na tela.
 */
export function criarFronteiraTui({ fachada, ator, contexto }) {
  return Object.freeze({
    listar: () => fachada.listar("tui"),
    async despachar(operacao, parametros = {}, { sinal } = {}) {
      let publicado;
      try {
        const resposta = await fachada.despachar("tui", { ator, operacao, parametros }, {
          ...contexto, sinalAbortar: sinal, publicar: (resultado) => { publicado = resultado; },
        });
        if (resposta.estado !== "executado") return resposta;
        return publicado ?? { estado: "falha" };
      } catch {
        return { estado: "falha" };
      }
    },
  });
}
