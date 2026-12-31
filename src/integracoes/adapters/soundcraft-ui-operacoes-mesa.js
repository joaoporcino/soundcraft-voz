import { randomUUID } from "node:crypto";
import { criarConexoesSoundcraft } from "./soundcraft-ui-conexoes.js";

// Contrato: docs/especificacoes/integracoes/adapters/soundcraft-ui.md#porta-das-operações-de-nível-e-mute

const ENTRADAS = 24;
const AUXES = 10;
const PRINCIPAL = "principal";
const UNIDADE = "pontos";

function numeroDe(id, prefixo, limite) {
  const numero = Number(new RegExp(`^${prefixo}-([1-9]\\d?)$`).exec(id ?? "")?.[1]);
  return numero <= limite ? numero : null;
}

/** Traduz o alvo do catálogo em índices e chaves da mesa; `null` quando não há correspondência. */
function destinoDe(alvo) {
  const canal = numeroDe(alvo?.canal, "canal", ENTRADAS);
  const envio = alvo?.saida !== PRINCIPAL;
  const aux = envio ? numeroDe(alvo?.saida, "aux", AUXES) : null;
  if (!canal || (envio && !aux)) return null;
  const prefixo = envio ? `i.${canal - 1}.aux.${aux - 1}` : `i.${canal - 1}`;
  return {
    canal, aux, envio,
    alvo: { mesa: alvo.mesa, canal: alvo.canal, saida: alvo.saida },
    chaveNivel: `${prefixo}.${envio ? "value" : "mix"}`,
    chaveMute: `${prefixo}.mute`,
  };
}

/** Uma escrita pela fachada do fork, no adapter do destino. */
function emitirNoAdapter(destino, campo, valor, escritas, { mixer, conexaoPronta, escopoCompleto }) {
  const ids = { solicitacaoId: randomUUID(), tentativaId: randomUUID() };
  const { alvo, canal, aux, envio } = destino;
  const resolverCanal = () => canal;
  if (envio) {
    const solicitacao = { ...ids, alvo: { tipo: "modelo.envio", ...alvo } };
    const dependencias = { mixer, resolverCanal, resolverAux: () => aux, escopoCompleto, conexaoPronta };
    return campo === "nivel"
      ? escritas.nivelEnvio({ ...solicitacao, valor }, { ...dependencias, nivelEnvioSuportado: () => true })
      : escritas.muteEnvio({ ...solicitacao, mute: valor }, { ...dependencias, muteEnvioSuportado: () => true });
  }
  if (campo === "nivel") {
    return escritas.nivelCanal(
      { ...ids, alvo: { tipo: "modelo.canal", mesa: alvo.mesa, canal: alvo.canal }, valor },
      { mixer, conexaoPronta, resolverCanal, nivelCanalSuportado: () => true },
    );
  }
  return escritas.muteCanal(
    { ...ids, alvo: { tipo: "modelo.canal", id: alvo.canal, escopo: alvo.mesa }, mute: valor },
    { mixer, conexaoPronta, resolverCanal },
  );
}

/**
 * Porta de mesa em pontos (0 a 100) sobre o par de conexões da mesa: uma escreve e a outra só lê. A topologia
 * e a confirmação vêm somente do que a mesa envia à conexão de leitura. Os mapeamentos de escrita são
 * injetados pela composição (`escritas`): sem eles a porta não altera a mesa.
 */
export function criarPortaOperacoesMesaSoundcraft({
  endereco, escritas, somenteLeitura = false, prazoObservacaoMs = 3000, prazoConfirmacaoMs = 3000,
  conexoes = criarConexoesSoundcraft(),
}) {
  const nomes = ["nivelCanal", "nivelEnvio", "muteCanal", "muteEnvio"];
  if (somenteLeitura ? escritas !== undefined : nomes.some(nome => typeof escritas?.[nome] !== "function")) {
    throw new TypeError("escritas_invalidas");
  }
  const { conexao, soltar } = conexoes.usar(endereco);
  const { escritor, valores, topologia, conectada, aguardar } = conexao;

  /** O fork escolhe os lados de um par pelo próprio estado; ele precisa coincidir com o que a mesa informou. */
  const escritorConcorda = (chave, valor) => conexao.estadoEscritor()[chave] === valor;

  /** Vínculos e modo matriz da geração atual, ou `null` enquanto a observação não estiver completa. */
  function observarTopologia({ canal, aux, envio }) {
    const retrato = topologia.snapshot();
    const entrada = retrato?.observacoes.canais.find(({ indice }) => indice === canal);
    if (!entrada || !escritorConcorda(`i.${canal - 1}.stereoIndex`, entrada.stereoIndex)) return null;
    let saida;
    if (envio) {
      saida = retrato.observacoes.auxs.find(({ indice }) => indice === aux);
      if (!saida || !escritorConcorda(`a.${aux - 1}.stereoIndex`, saida.stereoIndex)
        || !escritorConcorda(`a.${aux - 1}.matrix`, saida.matrix)) return null;
    }
    return {
      geracao: retrato.geracaoAtiva,
      vinculos: [entrada.stereoIndex, saida?.stereoIndex ?? null],
      matriz: saida?.matrix ?? null,
    };
  }

  function retratar(destino) {
    const lida = conectada() ? observarTopologia(destino) : null;
    const nivel = valores.get(destino.chaveNivel)?.valor;
    const mute = valores.get(destino.chaveMute)?.valor;
    if (!lida || !(nivel >= 0 && nivel <= 1) || (mute !== 0 && mute !== 1)) {
      return { suportado: false, topologia: { estado: "indisponivel" } };
    }
    return {
      suportado: true,
      ...(somenteLeitura && { escrita: "capacidade_nao_confirmada" }),
      revisao: JSON.stringify([lida.geracao, destino.chaveNivel, lida.vinculos, lida.matriz, nivel, mute]),
      unidade: UNIDADE, minimo: 0, maximo: 100,
      nivel: Number((nivel * 100).toPrecision(15)),
      mute: mute === 1,
      topologia: {
        estado: "resolvida",
        vinculo_estereo: lida.vinculos.some(indice => indice !== null && indice !== -1),
        modo_matriz: lida.matriz === 1,
      },
    };
  }

  async function observar(alvo) {
    const destino = destinoDe(alvo);
    if (!destino) return { suportado: false, topologia: { estado: "indisponivel" } };
    conexao.iniciar();
    await aguardar(() => retratar(destino).suportado, prazoObservacaoMs);
    return retratar(destino);
  }

  const semVinculoNemMatriz = retrato => retrato.suportado
    && !retrato.topologia.vinculo_estereo && !retrato.topologia.modo_matriz;

  async function aplicar(destino, campo, pedido, revisao) {
    if (somenteLeitura) return "conflito";
    // Sem `await` entre a comparação da revisão e a emissão.
    const atual = retratar(destino);
    if (atual.revisao !== revisao || !semVinculoNemMatriz(atual)) return "conflito";
    const chave = campo === "nivel" ? destino.chaveNivel : destino.chaveMute;
    const reserva = conexao.reserva();
    // Outra emissão sobre a mesma chave ainda espera a mesa.
    if (!reserva.tomar([chave])) return "conflito";
    try {
      const valor = campo === "nivel" ? Number((pedido / 100).toPrecision(15)) : pedido;
      const numero = Number(valor);
      // O valor já observado não é reescrito.
      if (Math.abs(valores.get(chave).valor - numero) < 1e-9) return "aplicado_simulado";

      const antes = conexao.sequencia();
      const [geracao] = JSON.parse(revisao);
      let resposta;
      const restantes = conexao.emitir([`SETD^${chave}^${numero}`], () => {
        resposta = emitirNoAdapter(destino, campo, valor, escritas, {
          mixer: escritor, conexaoPronta: conectada,
          escopoCompleto: () => semVinculoNemMatriz(retratar(destino)),
        });
      });
      if (restantes.size) return resposta.estado === "resultado_desconhecido" ? "resultado_desconhecido" : "conflito";
      const confirmado = () => {
        const recebido = valores.get(chave);
        return topologia.snapshot()?.geracaoAtiva === geracao
          && recebido?.sequencia > antes && recebido.valor === numero;
      };
      return await aguardar(confirmado, prazoConfirmacaoMs) ? "aplicado_simulado" : "resultado_desconhecido";
    } finally {
      reserva.liberar();
    }
  }

  return Object.freeze({
    observar,
    async aplicarNivel({ alvo, nivel, revisao }) {
      const destino = destinoDe(alvo);
      if (!destino || nivel?.unidade !== UNIDADE || !(nivel.valor >= 0 && nivel.valor <= 100)) return "conflito";
      return aplicar(destino, "nivel", nivel.valor, revisao);
    },
    async aplicarMute({ alvo, mute, revisao }) {
      const destino = destinoDe(alvo);
      if (!destino || typeof mute !== "boolean") return "conflito";
      return aplicar(destino, "mute", mute, revisao);
    },
    encerrar: soltar,
  });
}
