/**
 * Conexão externa entre portas de equipamentos (docs/especificacoes/dominio/instalacao/conexao-portas.md).
 * Funções puras: registram a instalação, não comandam a mesa nem comprovam sinal.
 */
export const SENTIDOS_SINAL = Object.freeze(["A_para_B", "B_para_A", "bidirecional", "desconhecido"]);

const mesmaPonta = (a, b) => a.equipamento === b.equipamento && a.porta === b.porta;
const ponta = ({ equipamento, porta }) => ({ equipamento, porta });
const contem = (conexao, extremidade) => mesmaPonta(conexao.extremidadeA, extremidade)
  || mesmaPonta(conexao.extremidadeB, extremidade);
const outraPonta = (conexao, extremidade) => ponta(mesmaPonta(conexao.extremidadeA, extremidade)
  ? conexao.extremidadeB : conexao.extremidadeA);
const liga = (conexao, a, b) => contem(conexao, a) && contem(conexao, b) && !mesmaPonta(a, b);

/** Posição da conexão do par, em qualquer ordem, ou -1. */
export const localizarConexao = (conexoes, a, b) => conexoes.findIndex((conexao) => liga(conexao, a, b));

/**
 * Acrescenta a conexão. A porta já conectada é recusada, informando a outra extremidade: nada é substituído.
 * Devolve `recusa` ou a nova lista em `conexoes`, sem alterar a recebida.
 */
export function ligarPortas(conexoes, { extremidadeA, extremidadeB, sentidoSinal = "desconhecido" }) {
  if (!SENTIDOS_SINAL.includes(sentidoSinal)) return { recusa: { motivo: "sentido_invalido" } };
  if (mesmaPonta(extremidadeA, extremidadeB)) return { recusa: { motivo: "extremidades_iguais" } };
  if (localizarConexao(conexoes, extremidadeA, extremidadeB) >= 0) return { recusa: { motivo: "conexao_ja_existe" } };
  for (const extremidade of [extremidadeA, extremidadeB]) {
    const ocupante = conexoes.find((conexao) => contem(conexao, extremidade));
    if (ocupante) {
      return { recusa: { motivo: "porta_ja_conectada", ...ponta(extremidade),
        conectadaA: outraPonta(ocupante, extremidade) } };
    }
  }
  const conexao = { extremidadeA: ponta(extremidadeA), extremidadeB: ponta(extremidadeB), sentidoSinal };
  return { conexoes: [...conexoes, conexao], conexao };
}

/** Retira a conexão do par, em qualquer ordem; `undefined` quando ela não existe. */
export function desligarPortas(conexoes, a, b) {
  const indice = localizarConexao(conexoes, a, b);
  return indice < 0 ? undefined : { conexoes: conexoes.filter((_, i) => i !== indice), conexao: conexoes[indice] };
}
