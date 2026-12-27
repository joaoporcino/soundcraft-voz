import { FIM_PADRAO, normalizarPalavra, PALAVRA_PADRAO, palavraValida, somenteAPalavra } from "../dominio/voz/palavra-de-aviso.js";
import { alterarServicoVoz, servicoVozVazio } from "../dominio/voz/configuracao-servico-voz.js";
import { incrementar } from "./cadastros-json.js";

const servicoDe = (banco) => banco.servicoVoz ?? servicoVozVazio();

export function criarServicoVozJson(ler, alterar) {
  return Object.freeze({
    consultar: () => ler(servicoDe),
    definir: (valores) => alterar((banco) => {
      const atual = servicoDe(banco);
      const proximo = alterarServicoVoz(atual, valores);
      if (proximo === atual) {
        return { estado: "inalterado", servico: atual };
      }
      banco.servicoVoz = { ...proximo, revisao: incrementar(atual.revisao) };
      return { estado: "servico_salvo", servico: banco.servicoVoz };
    }),
  });
}

const atualDe = (banco) => ({
  palavra: banco.palavraDeAviso?.texto ?? PALAVRA_PADRAO,
  ...(banco.palavraDeAviso?.fim && { fim: banco.palavraDeAviso.fim }),
  revisao: banco.palavraDeAviso?.revisao ?? 0,
  origem: banco.palavraDeAviso ? "configurada" : "padrao",
});

/** Palavra de aviso na configuração da instalação; a consulta não grava o padrão no documento. */
export function criarPalavraAvisoJson(ler, alterar) {
  return Object.freeze({
    consultar: () => ler(atualDe),
    definir: ({ palavra, fim, revisao }) => alterar((banco) => {
      const atual = atualDe(banco);
      const inicio = palavra ?? atual.palavra;
      const fechamento = fim ?? atual.fim;
      if ((palavra === undefined && fim === undefined) || !palavraValida(inicio)
        || !palavraValida(fechamento ?? FIM_PADRAO) || somenteAPalavra(inicio, fechamento ?? FIM_PADRAO)) {
        throw new RangeError("palavra_invalida");
      }
      if (revisao !== atual.revisao) throw new RangeError("conflito_revisao");
      const texto = normalizarPalavra(inicio);
      const final = fechamento && normalizarPalavra(fechamento);
      if (atual.origem === "configurada" && atual.palavra === texto && atual.fim === final) {
        return { estado: "inalterado", ...atual };
      }
      banco.palavraDeAviso = { texto, ...(final && { fim: final }), revisao: incrementar(atual.revisao) };
      return { estado: "palavra_salva", ...atualDe(banco) };
    }),
  });
}
