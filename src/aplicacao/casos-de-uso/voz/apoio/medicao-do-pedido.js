/**
 * Junta, ao longo de um pedido da escuta, o que vai à linha do registro de comandos. Os laços anotam por aqui
 * a etapa, as ações propostas e as chamadas; o texto do pedido não passa por este objeto.
 * Contrato: docs/especificacoes/aplicacao/avaliacao-comandos-voz.md#registro-de-comandos.
 */
import { codigo, identificadorTecnico } from "../../../../dominio/analise/campos-registro.js";
import { moeda, parametrosDoComando, resultadoDaAcao, semConfirmacao } from "../../../../dominio/analise/comandos-voz.js";

const SEM_ACESSO = new Set(["negado", "contexto_obsoleto", "politica_acl_pendente", "consulta_nao_autorizada"]);
const TABELAS = Object.freeze({ canal: "canais", destino: "destinos", saida: "destinos" });

/** Troca os IDs opacos do plano pelos locais; o que não está no mapa fica de fora. */
export function acoesPropostas(acoes, mapa) {
  return acoes.map(({ operacao_id, parametros = {} }) => ({
    operacao: operacao_id, origem: "interprete",
    parametros: parametrosDoComando(Object.fromEntries(Object.entries(parametros).map(([nome, valor]) => {
      const tabela = mapa[TABELAS[nome]];
      return [nome, tabela && Object.hasOwn(tabela, valor) ? tabela[valor] : valor];
    }))),
  }));
}

/** Medidas de uma fala: a de várias partes soma tempos e guarda o primeiro nível. */
export function somarFalas(anterior, atual) {
  if (!anterior) return atual;
  const soma = (campo) => anterior[campo] + atual[campo];
  return { ...atual, fala: soma("fala"), fila: soma("fila"), transcricao: soma("transcricao"),
    nivel_dbfs: anterior.nivel_dbfs ?? atual.nivel_dbfs, ruido_dbfs: anterior.ruido_dbfs ?? atual.ruido_dbfs,
    saturado: anterior.saturado || atual.saturado };
}

const semVazios = (dados) => Object.fromEntries(Object.entries(dados).filter(([, valor]) => valor !== undefined && valor !== null));
const aceito = (valor, validar) => (validar(valor) ? valor : undefined);
const motivoAceito = (motivo) => (codigo(motivo) ? { motivo } : {});

export function medirPedido({ fala, escuta, agora }) {
  const inicio = agora();
  const tempos = { fala: fala.fala, fila: fala.fila, transcricao: fala.transcricao,
    espera_continuacao: inicio - fala.transcritoEm };
  const chamadas = [];
  let propostas = [];
  let tipo = "indefinido";
  let etapa = "escuta";
  let interpretou = false;
  let executou = false;
  let suspensoEm;
  let suspenso = 0;

  async function cronometrar(nome, trabalho) {
    const comeco = agora();
    try { return await trabalho(); } finally { tempos[nome] = (tempos[nome] ?? 0) + agora() - comeco; }
  }

  function acoesDoPedido({ estado, acoes = [], pendentes = [] }, divulgado, incerto) {
    const feitas = new Map(acoes.map((acao) => [acao.posicao, acao]));
    if (tipo === "leitura" && executou) return propostas.map((acao, indice) => ({ ...acao, posicao: indice + 1,
      resultado: resultadoDaAcao(divulgado.estado, divulgado.motivo), ...motivoAceito(divulgado.motivo) }));
    const esperando = new Map(pendentes.map((acao) => [acao.posicao, acao]));
    const consultaNegada = (posicao) => feitas.get(posicao).consulta && !divulgado.acoes?.find((acao) => acao.posicao === posicao)?.consulta;
    // Plano de cadastro que não passou pela proposta: vale o que ele tentou ou deixou pendente.
    const base = propostas.length ? propostas : [...acoes, ...pendentes].sort((a, b) => a.posicao - b.posicao)
      .map((acao) => ({ operacao: acao.operacao ?? acao.operacao_id, origem: "interprete" }));
    let falta = incerto;
    return base.map((acao, indice) => {
      const posicao = indice + 1;
      const feita = feitas.get(posicao);
      if (feita && consultaNegada(posicao)) return { ...acao, posicao, motivo: "consulta_nao_autorizada", resultado: "recusada" };
      if (feita) {
        const desfecho = feita.estado ?? feita.resultado;
        return { ...acao, posicao, ...motivoAceito(feita.motivo ?? (desfecho === "sem_alteracao" ? desfecho : undefined)),
          resultado: resultadoDaAcao(desfecho, feita.motivo) };
      }
      // A execução parou sem dizer o que houve com a primeira ação que não consta nem como feita nem como pendente.
      if (falta && !esperando.has(posicao)) {
        falta = false;
        return { ...acao, posicao, resultado: "desconhecida" };
      }
      return { ...acao, posicao, ...motivoAceito(esperando.get(posicao)?.motivo),
        resultado: estado === "duvida" && !feitas.size ? "duvida" : "nao_tentada" };
    });
  }

  return Object.freeze({
    definirTipo(novo) { tipo = novo; },
    entrar(nova) {
      etapa = nova;
      interpretou ||= nova === "interpretacao";
    },
    propor(acoes) { propostas = acoes; },
    chamada({ provedor, modelo, revisao_selecao, desfecho, duracao_ms, tokens_entrada, tokens_saida, custo }) {
      chamadas.push(semVazios({ provedor, modelo: aceito(modelo ?? revisao_selecao, identificadorTecnico), resultado: desfecho,
        duracao_ms, tokens_entrada, tokens_saida, custo: custo && moeda(custo.moeda) ? custo : undefined }));
    },
    /** A espera pela resposta da pessoa não conta no tempo total. */
    suspender() { suspensoEm = agora(); },
    retomar() {
      if (suspensoEm !== undefined) suspenso += agora() - suspensoEm;
      suspensoEm = undefined;
      // A proposta anterior à resposta não é a do pedido refeito.
      propostas = [];
    },
    interpretar: (trabalho) => cronometrar("interpretacao", trabalho),
    executar(trabalho) {
      executou = true;
      return cronometrar("execucao", trabalho);
    },
    /** A linha do pedido concluído. Motivo fora do formato de código é omitido, porque pode trazer conteúdo. */
    linha({ pedidoId, data, vinculo, resultado, divulgado = resultado }) {
      const { estado } = divulgado;
      // A exceção na execução não diz se algo chegou à mesa; na leitura, nada chega.
      const motivo = executou && estado === "falha_execucao" && tipo !== "leitura" ? "resultado_desconhecido" : divulgado.motivo;
      const incerto = executou && semConfirmacao({ estado, motivo });
      const barrado = executou && (SEM_ACESSO.has(estado) || SEM_ACESSO.has(motivo));
      const agiu = executou && (tipo === "leitura" || resultado.acoes?.length || incerto);
      const final = barrado ? "autorizacao" : agiu ? "execucao" : etapa;
      const medidos = { ...tempos };
      if (!interpretou && !chamadas.length) delete medidos.interpretacao;
      if (!barrado && !agiu) delete medidos.execucao;
      return {
        tipo: "comando_voz", pedido_id: pedidoId, iniciado_em: data, pessoa_id: vinculo.pessoa,
        canal_origem: vinculo.pessoa === undefined ? vinculo.canalMesa : undefined,
        tipo_pedido: tipo, etapa_final: final, resultado: estado, ...motivoAceito(motivo),
        acoes: acoesDoPedido(resultado, divulgado, incerto), chamadas,
        tempos_ms: { ...medidos, total: (suspensoEm ?? agora()) - fala.chegou - suspenso },
        sinal: semVazios({ nivel_dbfs: fala.nivel_dbfs, ruido_dbfs: fala.ruido_dbfs, saturado: fala.saturado, ...escuta }),
      };
    },
  });
}
