import { criarConexoesSoundcraft } from "../integracoes/adapters/soundcraft-ui-conexoes.js";
import { criarComposicaoMesaOperacoes } from "./mesa-operacoes.js";
import { criarComposicaoProcessamentos } from "./processamentos.js";

/** Monta a porta de nível e mute e a de processamentos e controles sobre o mesmo par de conexões por mesa. */
export function criarComposicaoPortasMesa(opcoes) {
  const conexoes = criarConexoesSoundcraft(opcoes.conferirConexao);
  const mesaOperacoes = criarComposicaoMesaOperacoes({ ...opcoes, conexoes });
  const processamentos = criarComposicaoProcessamentos({ ...opcoes, conexoes });
  return Object.freeze({
    mesaOperacoes, processamentos,
    async encerrar() {
      await Promise.all([mesaOperacoes.encerrar(), processamentos.encerrar()]);
    },
  });
}
