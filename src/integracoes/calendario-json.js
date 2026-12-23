/**
 * Calendário, seleção manual e limite de inatividade na extensão de cadastros do JSON. As regras são do domínio;
 * aqui cada escrita usa a trava do documento e apaga antes a seleção vencida ou substituída.
 */
import {
  exigirOcorrenciaRemovivel, novaOcorrencia, ocorrenciaAlterada, ocorrenciasNoPeriodo,
} from "../dominio/eventos/ocorrencia.js";
import {
  encerrarEventoAtual, marcarPedido, resolverEventoAtual, selecionarEvento,
} from "../dominio/eventos/resolver-evento-atual.js";
import { LIMITE_PADRAO_HORAS, limiteValido } from "../dominio/instalacao/limite-evento.js";
import { buscar, incrementar } from "./cadastros-json.js";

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

export function criarCalendarioJson(ler, alterar, relogio) {
  const momento = () => ({ agora: relogio.agora(), fuso: relogio.fuso() });

  /** Escrita com o estado vigente resolvido; `ultimoEvento` de documento anterior não é convertido. */
  function gravar(executar) {
    return alterar((banco) => {
      const { agora, fuso } = momento();
      const antes = JSON.stringify(banco);
      if (resolverEventoAtual(dadosDe(banco), agora, fuso).descarte) banco.selecaoEvento = null;
      const valor = executar(banco, { ...dadosDe(banco), agora, fuso });
      if (JSON.stringify(banco) !== antes) banco.ultimoEvento = null;
      return valor;
    });
  }

  return Object.freeze({
    ler: () => ler((banco) => ({ ...dadosDe(banco), ...momento() })),
    criarOcorrencia: (dados) => gravar((banco, estado) => {
      const ocorrencia = novaOcorrencia(dados, { ...estado, eventoExiste: Boolean(buscar(banco.eventos, dados.evento)) });
      banco.ocorrencias = [...estado.ocorrencias, ocorrencia];
      return ocorrencia;
    }),
    alterarOcorrencia: (dados) => gravar((banco, estado) => {
      const ocorrencia = ocorrenciaAlterada(dados, estado);
      const alterada = ocorrencia !== buscar(estado.ocorrencias, dados.id);
      if (alterada) banco.ocorrencias = estado.ocorrencias.map((item) => (item.id === ocorrencia.id ? ocorrencia : item));
      return { estado: alterada ? "ocorrencia_alterada" : "inalterada", ocorrencia };
    }),
    removerOcorrencia: (dados) => gravar((banco, estado) => {
      const ocorrencia = exigirOcorrenciaRemovivel(dados, estado);
      banco.ocorrencias = estado.ocorrencias.filter((item) => item.id !== ocorrencia.id);
      return ocorrencia;
    }),
    listarOcorrencias: (filtro) => ler((banco) => ocorrenciasNoPeriodo(filtro, {
      ...dadosDe(banco), ...momento(), eventoExiste: Boolean(buscar(banco.eventos, filtro.evento)),
    })),
    selecionar: (evento) => gravar((banco, estado) => {
      if (!buscar(banco.eventos, evento)) throw new ReferenceError("evento_nao_encontrado");
      const resultado = selecionarEvento(estado, evento, estado.agora, estado.fuso);
      if (resultado.estado !== "inalterado") banco.selecaoEvento = resultado.selecaoEvento;
      return { estado: resultado.estado, id: evento };
    }),
    encerrar: (pedido) => gravar((banco, estado) => {
      const { estado: situacao, anterior, ocorrencias } = encerrarEventoAtual(estado, pedido, estado.agora, estado.fuso);
      if (situacao === "inalterado") return { estado: situacao };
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
            if (selecao) banco.selecaoEvento = selecao;
          });
        },
      });
    },
    consultarLimite: () => ler(limiteDe),
    definirLimite: ({ horas, revisao }) => gravar((banco) => {
      if (!limiteValido(horas)) throw new RangeError("horas_invalidas");
      const atual = limiteDe(banco);
      if (revisao !== atual.revisao) throw new RangeError("conflito_revisao");
      if (atual.origem === "configurado" && atual.horas === horas) return { estado: "inalterado", limite: atual };
      banco.limiteInatividadeEventoSemData = { horas, revisao: incrementar(atual.revisao) };
      return { estado: "limite_salvo", limite: limiteDe(banco) };
    }),
  });
}
