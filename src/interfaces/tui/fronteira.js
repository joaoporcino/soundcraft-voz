/**
 * Porta das telas: `listar()` devolve a projeção "tui" do catálogo comum e `despachar()` usa a fachada.
 * O operador e as dependências vêm da composição, separados dos parâmetros coletados na tela.
 * `carregamentoDeTela` marca a consulta feita para montar a tela, que não conta como pedido (calendario.md).
 */
export function criarFronteiraTui({ fachada, ator, contexto }) {
  return Object.freeze({
    autorizarInstalacao: () => contexto.autorizarInstalacao?.(contexto.terminal),
    migrarCredencialJev() {
      return contexto.migrarCredencialJev?.(contexto.terminal) ?? "cofre_indisponivel";
    },
    guardarCredencialJev(valor) {
      return contexto.guardarCredencialJev?.(contexto.terminal, valor) ?? "cofre_indisponivel";
    },
    listar: () => fachada.listar("tui"),
    async despachar(operacao, parametros = {}, { sinal, carregamentoDeTela = false } = {}) {
      let publicado;
      try {
        const resposta = await fachada.despachar("tui", { ator, operacao, parametros }, {
          ...contexto, carregamentoDeTela, sinalAbortar: sinal, publicar: (resultado) => { publicado = resultado; },
        });
        if (resposta.estado !== "executado") return resposta;
        // As operações de gestão publicam o resultado; as de mesa o devolvem.
        const resultado = publicado ?? (typeof resposta.resultado?.estado === "string"
          ? resposta.resultado : { estado: "falha" });
        // A composição explica a falha do arquivo de cadastro; a tela não conhece o armazenamento.
        const explicacao = contexto.instalacao?.explicarFalha(resultado, { diagnosticar: true });
        return explicacao ? { ...resultado, explicacao } : resultado;
      } catch {
        return { estado: "falha" };
      }
    },
  });
}
