/**
 * Calendário, seleção manual e limite de inatividade na extensão de cadastros do JSON. As regras são do domínio;
 * aqui cada escrita usa a trava do documento e apaga antes a seleção vencida ou substituída.
 * As trocas do evento atual ficam pendentes no próprio documento até o registro confirmar a gravação.
 */
import { randomUUID } from "node:crypto";
import {
  exigirOcorrenciaRemovivel, instanteLocal, novaOcorrencia, ocorrenciaAlterada, ocorrenciasNoPeriodo,
} from "../dominio/eventos/ocorrencia.js";
import {
  encerrarEventoAtual, encerrarSessaoServico, expiracaoSelecao, iniciarSessaoServico, marcarPedido, resolverEventoAtual, selecionarEvento,
} from "../dominio/eventos/resolver-evento-atual.js";
import { ID_EVENTO_PADRAO, exigirEventoEditavel, temConteudo } from "../dominio/eventos/evento-padrao.js";
import { registroDaEtapaVigente } from "../dominio/eventos/etapa.js";
import { estadoDaTroca, trocaPorPedido, trocasAutomaticas } from "../dominio/eventos/troca-evento.js";
import { LIMITE_PADRAO_HORAS, limiteValido } from "../dominio/instalacao/limite-evento.js";
import { buscar, incrementar } from "./cadastros-json.js";

function esvaziarPadrao(banco, esperado = ID_EVENTO_PADRAO) {
  const evento = buscar(banco.eventos, ID_EVENTO_PADRAO);
  if (!temConteudo(evento)) return false;
  if (esperado !== ID_EVENTO_PADRAO) throw new RangeError("evento_divergente");
  evento.participantes = [];
  evento.usosEquipamento = [];
  evento.etapas = [];
  evento.revisao.contador = incrementar(evento.revisao.contador);
  if (banco.etapaAtual?.evento === ID_EVENTO_PADRAO) delete banco.etapaAtual;
  return true;
}

function dadosDe(banco) {
  return {
    ocorrencias: banco.ocorrencias ?? [],
    selecaoEvento: banco.selecaoEvento ?? null,
    limiteHoras: banco.limiteInatividadeEventoSemData?.horas ?? LIMITE_PADRAO_HORAS,
  };
}

const limiteDe = (banco) => ({
  horas: dadosDe(banco).limiteHoras,
  revisao: banco.limiteInatividadeEventoSemData?.revisao ?? 0,
  origem: banco.limiteInatividadeEventoSemData ? "configurado" : "padrao",
});

/** Sem registro configurado as pendências não são consumidas; o documento não cresce sem limite. */
const MAXIMO_TROCAS_PENDENTES = 200;

function guardarTrocas(banco, trocas, agora, fuso) {
  const pendentes = [...(banco.trocasEvento?.pendentes ?? []), ...trocas.map((troca) => ({ id: randomUUID(), ...troca }))];
  banco.trocasEvento = {
    observado: { ...estadoDaTroca(resolverEventoAtual(dadosDe(banco), agora, fuso)), em: new Date(agora).toISOString() },
    pendentes: pendentes.slice(-MAXIMO_TROCAS_PENDENTES),
  };
  banco.revisaoOrigemEvento = incrementar(banco.revisaoOrigemEvento ?? 0);
}

/** Marcos temporais invalidam um retrato mesmo quando a origem retorna ao padrão entre leituras. */
function revisaoDaOrigem(banco, agora, fuso) {
  const dados = dadosDe(banco);
  const marcos = dados.ocorrencias.flatMap((item) => [
    instanteLocal(item.inicio, fuso), instanteLocal(item.fim, fuso), Date.parse(item.vigenteDesde),
  ]);
  if (dados.selecaoEvento) marcos.push(Date.parse(expiracaoSelecao(dados, fuso)));
  const passado = marcos.filter((instante) => Number.isFinite(instante) && instante <= agora);
  return JSON.stringify([banco.revisaoOrigemEvento ?? 0, fuso,
    passado.reduce((ultimo, instante) => ultimo === null || instante > ultimo ? instante : ultimo, null)]);
}

/** A etapa trocada não sobrevive à saída do evento dela: ao voltar a ser o atual, vale a passagem de som. */
function descartarEtapaVencida(banco, agora, fuso) {
  if (banco.etapaAtual && !registroDaEtapaVigente(banco.etapaAtual, dadosDe(banco), agora, fuso)) {
    delete banco.etapaAtual;
  }
}

/** Transições por horário desde a última observação; só altera o documento quando há alguma. */
function observarAutomaticas(banco, agora, fuso) {
  const trocas = trocasAutomaticas(banco.trocasEvento?.observado, dadosDe(banco), agora, fuso);
  if (trocas.length) guardarTrocas(banco, trocas, agora, fuso);
}

export function criarCalendarioJson(ler, alterar, relogio) {
  const momento = () => ({ agora: relogio.agora(), fuso: relogio.fuso() });

  /** Anota, na mesma gravação, a transição que a mudança pedida produz. */
  function aplicar(banco, causa, agora, fuso, mudar) {
    observarAutomaticas(banco, agora, fuso);
    descartarEtapaVencida(banco, agora, fuso);
    const antes = JSON.stringify(banco);
    const valor = mudar();
    descartarEtapaVencida(banco, agora, fuso);
    const mudouDados = JSON.stringify(banco) !== antes;
    if (mudouDados) {
      const troca = trocaPorPedido(banco.trocasEvento?.observado, dadosDe(banco), causa, agora, fuso);
      guardarTrocas(banco, troca ? [troca] : [], agora, fuso);
    }
    return { valor, mudouDados };
  }

  /** Escrita com o estado vigente resolvido; `ultimoEvento` de documento anterior não é convertido. */
  function gravar(causa, executar) {
    return alterar((banco) => {
      const { agora, fuso } = momento();
      const { valor, mudouDados } = aplicar(banco, causa, agora, fuso, () => {
        if (resolverEventoAtual(dadosDe(banco), agora, fuso).descarte) banco.selecaoEvento = null;
        return executar(banco, { ...dadosDe(banco), agora, fuso });
      });
      if (mudouDados) banco.ultimoEvento = null;
      return valor;
    });
  }

  return Object.freeze({
    ler: () => ler((banco) => ({ ...dadosDe(banco), ...momento() })),
    revisaoOrigem: () => ler((banco) => {
      const { agora, fuso } = momento();
      return revisaoDaOrigem(banco, agora, fuso);
    }),
    /** Portas do adapter de eventos sobre o documento já aberto por ele. */
    eventoAtual(banco) {
      const { agora, fuso } = momento();
      return resolverEventoAtual(dadosDe(banco), agora, fuso).evento ?? ID_EVENTO_PADRAO;
    },
    etapaVigente(banco) {
      const { agora, fuso } = momento();
      return registroDaEtapaVigente(banco.etapaAtual, dadosDe(banco), agora, fuso);
    },
    registrarEtapa(banco, registro) {
      if (!registro) delete banco.etapaAtual;
      else banco.etapaAtual = { ...registro, desde: new Date(momento().agora).toISOString() };
    },
    criarOcorrencia: (dados) => gravar("inicio_ocorrencia", (banco, estado) => {
      exigirEventoEditavel(dados.evento);
      const ocorrencia = novaOcorrencia(dados, { ...estado, eventoExiste: Boolean(buscar(banco.eventos, dados.evento)) });
      banco.ocorrencias = [...estado.ocorrencias, ocorrencia];
      return ocorrencia;
    }),
    alterarOcorrencia: (dados) => gravar("fim_ocorrencia", (banco, estado) => {
      const ocorrencia = ocorrenciaAlterada(dados, estado);
      const alterada = ocorrencia !== buscar(estado.ocorrencias, dados.id);
      if (alterada) banco.ocorrencias = estado.ocorrencias.map((item) => (item.id === ocorrencia.id ? ocorrencia : item));
      return { estado: alterada ? "ocorrencia_alterada" : "inalterada", ocorrencia };
    }),
    removerOcorrencia: (dados) => gravar("fim_ocorrencia", (banco, estado) => {
      const ocorrencia = exigirOcorrenciaRemovivel(dados, estado);
      banco.ocorrencias = estado.ocorrencias.filter((item) => item.id !== ocorrencia.id);
      return ocorrencia;
    }),
    listarOcorrencias: (filtro) => ler((banco) => ocorrenciasNoPeriodo(filtro, {
      ...dadosDe(banco), ...momento(), eventoExiste: filtro.evento !== ID_EVENTO_PADRAO && Boolean(buscar(banco.eventos, filtro.evento)),
    })),
    selecionar: (evento) => gravar("selecao", (banco, estado) => {
      exigirEventoEditavel(evento);
      if (!buscar(banco.eventos, evento)) throw new ReferenceError("evento_nao_encontrado");
      const resultado = selecionarEvento(estado, evento, estado.agora, estado.fuso);
      if (resultado.estado !== "inalterado") banco.selecaoEvento = resultado.selecaoEvento;
      return { estado: resultado.estado, id: evento };
    }),
    encerrar: (pedido) => gravar("encerramento", (banco, estado) => {
      const { estado: situacao, anterior, ocorrencias } = encerrarEventoAtual(estado, pedido, estado.agora, estado.fuso);
      if (situacao === "inalterado") {
        return esvaziarPadrao(banco, pedido.evento)
          ? { estado: "evento_encerrado", origem: "padrao", evento: ID_EVENTO_PADRAO } : { estado: situacao };
      }
      banco.selecaoEvento = null;
      if (banco.ocorrencias) banco.ocorrencias = ocorrencias;
      return { estado: situacao, ...anterior };
    }),
    /** O despacho guarda a chegada do pedido e só confirma depois que ele é aceito. */
    iniciarPedido() {
      const { agora, fuso } = momento();
      const marcada = (banco) => marcarPedido(dadosDe(banco), agora, fuso);
      return Object.freeze({
        instante: agora,
        confirmar() {
          let pendente;
          // Sem cadastro legível não há seleção a renovar; nada a registrar.
          try { pendente = ler(marcada); } catch { return; }
          if (!pendente) return;
          alterar((banco) => {
            const selecao = marcada(banco);
            if (selecao && JSON.stringify(banco.selecaoEvento) !== JSON.stringify(selecao)) {
              banco.selecaoEvento = selecao;
            }
          });
        },
      });
    },
    /** PU-44: porta do residente de voz. */
    iniciarSessaoServico: () => gravar("encerramento_servico", (banco, estado) => {
      esvaziarPadrao(banco);
      Object.assign(banco, iniciarSessaoServico(banco, estado.agora));
    }),
    encerrarSessaoServico: ({ escutou = true } = {}) => gravar("encerramento_servico", (banco) => {
      Object.assign(banco, encerrarSessaoServico(banco, escutou));
    }),
    /** Exclusão de evento: a escrita é de eventos, e a transição do evento atual é anotada aqui. */
    anotandoTroca(banco, mudar) {
      const { agora, fuso } = momento();
      return aplicar(banco, "encerramento", agora, fuso, mudar).valor;
    },
    /** Percebe as transições por horário e devolve as que ainda não foram confirmadas pelo registro. */
    trocasPendentes() {
      const { agora, fuso } = momento();
      let pendente;
      // Sem cadastro legível não há evento atual a observar.
      try {
        pendente = ler((banco) => trocasAutomaticas(banco.trocasEvento?.observado, dadosDe(banco), agora, fuso).length
          ? "perceber" : banco.trocasEvento?.pendentes ?? []);
      } catch { return []; }
      if (pendente !== "perceber") return pendente;
      return alterar((banco) => {
        observarAutomaticas(banco, agora, fuso);
        return structuredClone(banco.trocasEvento?.pendentes ?? []);
      });
    },
    confirmarTrocas(ids) {
      alterar((banco) => {
        if (!banco.trocasEvento) return;
        banco.trocasEvento.pendentes = banco.trocasEvento.pendentes.filter(({ id }) => !ids.includes(id));
      });
    },
    consultarLimite: () => ler(limiteDe),
    definirLimite: ({ horas, revisao }) => gravar("inatividade", (banco) => {
      if (!limiteValido(horas)) throw new RangeError("horas_invalidas");
      const atual = limiteDe(banco);
      if (revisao !== atual.revisao) throw new RangeError("conflito_revisao");
      if (atual.origem === "configurado" && atual.horas === horas) return { estado: "inalterado", limite: atual };
      banco.limiteInatividadeEventoSemData = { horas, revisao: incrementar(atual.revisao) };
      return { estado: "limite_salvo", limite: limiteDe(banco) };
    }),
  });
}
