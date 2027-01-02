import { criarIntencaoNivel } from "../../../dominio/mesa/envio.js";
import { atorDeAcessoValido } from "../../../dominio/acesso/ator.js";

function texto(valor) {
  return typeof valor === "string" && valor.trim() !== "";
}

function alvoValido(alvo) {
  return alvo !== null && typeof alvo === "object" && !Array.isArray(alvo)
    && ["mesa", "canal", "saida"].every((campo) => texto(alvo[campo]));
}

// Acesso e mesa chegam por portas injetadas. Consumidores: o executor de operações e o ajuste do retorno simulado.
export async function executarFaderEnvioSimulado({ ator, alvo, nivel, sinal, acesso, mesa, conferirLimite } = {}) {
  const relativo = nivel?.variacao !== undefined;
  if (!atorDeAcessoValido(ator) || !alvoValido(alvo) || nivel === null || typeof nivel !== "object"
    || Array.isArray(nivel) || !Number.isFinite(relativo ? nivel.variacao : nivel.valor) || !texto(nivel.unidade)) {
    return { estado: "invalido" };
  }
  const destino = { mesa: alvo.mesa, canal: alvo.canal, saida: alvo.saida };
  const pedido = { valor: nivel.valor, variacao: nivel.variacao, unidade: nivel.unidade };

  const cancelado = () => {
    try { return sinal?.aborted === true; } catch { return true; }
  };
  const concedido = async () => {
    try {
      return await acesso.permite({ ator, operacao: "nivel_envio", alvo: { ...destino } }) === true;
    } catch {
      return false;
    }
  };
  if (cancelado()) return { estado: "cancelado" };
  if (!await concedido()) return { estado: "negado" };
  if (cancelado()) return { estado: "cancelado" };

  let observacao;
  try {
    const resposta = await mesa.observar({ ...destino });
    if (resposta === null || typeof resposta !== "object" || Array.isArray(resposta)
      || resposta.suportado !== true || !texto(resposta.revisao)
      || !texto(resposta.unidade) || !Number.isFinite(resposta.minimo)
      || !Number.isFinite(resposta.maximo) || resposta.minimo > resposta.maximo) {
      return { estado: "indisponivel" };
    }
    observacao = {
      suportado: true,
      revisao: resposta.revisao,
      unidade: resposta.unidade,
      minimo: resposta.minimo,
      maximo: resposta.maximo,
      nivel: resposta.nivel,
    };
  } catch {
    return { estado: "indisponivel" };
  }

  // A variação é aplicada sobre o nível observado; sem ele não há como calcular o alvo.
  if (relativo && !Number.isFinite(observacao.nivel)) return { estado: "indisponivel" };
  const valor = { valor: relativo ? observacao.nivel + pedido.variacao : pedido.valor, unidade: pedido.unidade };

  let intencao;
  try {
    const capacidade = {
      suportado: true,
      unidade: observacao.unidade,
      minimo: observacao.minimo,
      maximo: observacao.maximo,
    };
    intencao = criarIntencaoNivel(destino, valor, capacidade);
  } catch {
    return { estado: "invalido" };
  }
  if (cancelado()) return { estado: "cancelado" };
  // A confirmação pode demorar: a concessão é relida depois dela, e a revisão da mesa recusa o nível que mudou.
  let recusa;
  try { recusa = await conferirLimite?.({ anterior: observacao.nivel, valor: intencao.nivel.valor }); } catch { return { estado: "negado" }; }
  if (cancelado()) return { estado: "cancelado" };
  if (recusa) return { estado: "negado", ...recusa };
  if (!await concedido()) return { estado: "negado" };
  if (cancelado()) return { estado: "cancelado" };

  try {
    const resultado = await mesa.aplicarNivel({
      alvo: { ...intencao.alvo },
      nivel: { ...intencao.nivel },
      revisao: observacao.revisao,
    });
    if (resultado === "aplicado_simulado") return { estado: "aplicado_simulado" };
    if (resultado === "conflito") return { estado: "conflito" };
    return { estado: "resultado_desconhecido" };
  } catch {
    return { estado: "resultado_desconhecido" };
  }
}
