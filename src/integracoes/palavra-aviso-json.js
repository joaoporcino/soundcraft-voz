import { normalizarPalavra, PALAVRA_PADRAO, palavraValida } from "../dominio/voz/palavra-de-aviso.js";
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
  revisao: banco.palavraDeAviso?.revisao ?? 0,
  origem: banco.palavraDeAviso ? "configurada" : "padrao",
});

/** Palavra de aviso na configuração da instalação; a consulta não grava o padrão no documento. */
export function criarPalavraAvisoJson(ler, alterar) {
  return Object.freeze({
    consultar: () => ler(atualDe),
    definir: ({ palavra, revisao }) => alterar((banco) => {
      if (!palavraValida(palavra)) throw new RangeError("palavra_invalida");
      const atual = atualDe(banco);
      if (revisao !== atual.revisao) throw new RangeError("conflito_revisao");
      const texto = normalizarPalavra(palavra);
      if (atual.origem === "configurada" && atual.palavra === texto) return { estado: "inalterado", ...atual };
      banco.palavraDeAviso = { texto, revisao: incrementar(atual.revisao) };
      return { estado: "palavra_salva", ...atualDe(banco) };
    }),
  });
}
