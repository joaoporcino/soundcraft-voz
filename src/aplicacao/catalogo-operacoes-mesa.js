import { executarOperacaoMesa, MUTE_CONTRIBUICOES } from './executor-operacoes-mesa.js';

function parametro(nome, tipo, descricao, extras = {}) {
  return { nome, tipo, descricao, obrigatorio: true, ...extras };
}

const MESA = parametro('mesa', 'texto', 'Identificador da mesa.');
const CANAL = parametro('canal', 'texto', 'Identificador do canal.');
const SAIDA = parametro('saida', 'texto', 'Identificador da saída (envio AUX) do canal.');
const SAIDAS = parametro('saidas', 'lista', 'Identificadores das mixagens, na ordem de aplicação, separados por vírgula.');
const MUTE = parametro('mute', 'booleano', 'true para silenciar, false para liberar.');
const NIVEL = parametro('nivel', 'numero', 'Nível absoluto, na unidade informada.');
const UNIDADE = parametro('unidade', 'texto', 'Unidade do nível, conforme a capacidade da mesa.');

function operacao(id, caminho, descricao, parametros, harness) {
  return {
    id,
    descricao,
    parametros,
    exposicao: {
      cli: {
        caminho,
        apresentar(resultado, publicar) {
          publicar(resultado);
          return resultado.estado === 'aplicado_simulado' ? 0 : 1;
        },
      },
      ...(harness ? { harness } : {}),
    },
    autorizar: (_solicitacao, contexto) => typeof contexto?.operador === 'string' && contexto.operador.trim() !== '',
    async executar(valores, contexto) {
      if (!contexto.mesaOperacoes || typeof contexto.fabricaAcesso !== 'function') {
        return { estado: 'mesa_indisponivel' };
      }
      return executarOperacaoMesa({
        operacao: id,
        ator: contexto.operador,
        parametros: valores,
        sinal: contexto.sinalAbortar,
        acesso: contexto.fabricaAcesso(),
        mesa: contexto.mesaOperacoes,
      });
    },
  };
}

/** Operações de mesa expostas por interface. Exigem operador e ACL persistida da composição. */
export function criarCatalogoOperacoesMesa() {
  return [
    operacao(MUTE_CONTRIBUICOES, ['mesa', 'mute'], 'Silencia ou reativa um canal nas mixagens selecionadas.',
      [MESA, CANAL, SAIDAS, MUTE], {
        escopo: 'mesa', efeito: 'mesa', capacidade: MUTE_CONTRIBUICOES,
        confirmacao: 'politica_local', revisao_exigida: true,
      }),
    operacao('mute_envio_mesa', ['mesa', 'envio', 'mute'], 'Silencia ou libera o envio de um canal.', [MESA, CANAL, SAIDA, MUTE]),
    operacao('nivel_envio_mesa', ['mesa', 'envio', 'nivel'], 'Ajusta o nível absoluto do envio de um canal.', [MESA, CANAL, SAIDA, NIVEL, UNIDADE]),
    operacao('mute_canal_mesa', ['mesa', 'canal', 'mute'], 'Silencia ou reativa a contribuição na mixagem principal.', [MESA, CANAL, MUTE]),
    operacao('nivel_canal_mesa', ['mesa', 'canal', 'nivel'], 'Ajusta o nível absoluto de um canal.', [MESA, CANAL, NIVEL, UNIDADE]),
  ];
}
