import {
  bibliotecaControleCompativel, carregarConfigPiloto, lerConfigPiloto, paresConfiguradosPiloto,
} from "../integracoes/configuracao-piloto.js";

/** Escolhe o leitor da configuração do piloto; a interface informa apenas o arquivo pedido no comando. */
export function criarLeitorConfiguracaoPiloto() {
  return Object.freeze({
    ler: lerConfigPiloto,
    carregar: carregarConfigPiloto,
    bibliotecaCompativel: bibliotecaControleCompativel,
    paresConfigurados: paresConfiguradosPiloto,
  });
}
