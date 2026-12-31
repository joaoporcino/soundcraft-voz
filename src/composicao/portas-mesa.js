import { isIPv4 } from "node:net";
import { criarConexoesSomenteLeitura, criarConexoesSoundcraft } from "../integracoes/adapters/soundcraft-ui-conexoes.js";
import { criarPortaOperacoesMesaSoundcraft } from "../integracoes/adapters/soundcraft-ui-operacoes-mesa.js";
import { criarPortaProcessamentoCanalSoundcraft } from "../integracoes/adapters/soundcraft-ui-processamento-escrita.js";
import { criarComposicaoMesaOperacoes, enderecoSimulado } from "./mesa-operacoes.js";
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

/**
 * A escuta mantém a mesa escolhida até o encerramento. A conexão só abre na primeira observação e não deixa sair
 * comando. `leituraProcessamentos` serve só às perguntas: sem `processamentos`, o laço não oferece esses ajustes.
 */
export function criarPortasDaEscuta({ mesa, endereco, conferirConexao }) {
  const host = endereco.split(":")[0].toLowerCase().replace(/\.$/, "");
  if ((isIPv4(host) && host.startsWith("127.")) || host === "localhost" || host.endsWith(".localhost")) {
    return { falha: { estado: "recusado", motivo: "mesa_simulada_na_escuta" } };
  }
  const conexaoAlterada = { suportado: false, motivo: "conexao_alterada", topologia: { estado: "indisponivel" } };
  const conexoes = criarConexoesSomenteLeitura();
  let porta;
  let processamentos;
  const lerProcessamentos = async (metodo, mesaPedida, pedido) => {
    const alterada = { estado: "indisponivel", motivo: "conexao_alterada" };
    if (mesaPedida !== mesa || !conferirConexao()) return alterada;
    processamentos ??= criarPortaProcessamentoCanalSoundcraft({ endereco, conexoes });
    const leitura = await processamentos[metodo](pedido);
    return conferirConexao() ? leitura : alterada;
  };
  const leituraProcessamentos = Object.freeze({
    observar: (alvo) => lerProcessamentos("observar", alvo?.mesa, alvo),
    observarControles: (pedido) => lerProcessamentos("observarControles", pedido?.itens?.[0]?.alvo?.mesa, pedido),
  });
  const mesaOperacoes = Object.freeze({
    async observar(alvo) {
      if (alvo?.mesa !== mesa || !conferirConexao()) return conexaoAlterada;
      porta ??= criarPortaOperacoesMesaSoundcraft({ endereco, somenteLeitura: true, conexoes });
      const leitura = await porta.observar(alvo);
      return conferirConexao() ? leitura : conexaoAlterada;
    },
    aplicarNivel: (pedido) => porta?.aplicarNivel(pedido) ?? "conflito",
    aplicarMute: (pedido) => porta?.aplicarMute(pedido) ?? "conflito",
  });
  return {
    mesaOperacoes, leituraProcessamentos,
    async encerrar() { await Promise.all([porta?.encerrar(), processamentos?.encerrar()]); },
  };
}

export function criarPortasDaSimulacao({ endereco, consultarConexao, antesDeEnviar }) {
  if (!enderecoSimulado(endereco)) return { falha: { estado: "recusado", motivo: "mesa_fora_da_simulacao" } };
  return criarComposicaoPortasMesa({ consultarConexao, conferirConexao: antesDeEnviar });
}
