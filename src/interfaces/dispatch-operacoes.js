import { errosDeParametros } from "../aplicacao/operacoes/validacao-parametros.js";
import { ehTerminalLocal } from "../aplicacao/casos-de-uso/acesso/index.js";

function objeto(valor, nome) {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) {
    throw new TypeError(`${nome} deve ser objeto`);
  }
  return valor;
}

function textoNaoVazio(valor, nome) {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new TypeError(`${nome} deve ser texto não vazio`);
  }
  return valor;
}

function validarChaves(valor, permitidas, nome) {
  objeto(valor, nome);
  if (Object.keys(valor).some((chave) => !permitidas.includes(chave))) {
    throw new TypeError(`${nome} contém campo não permitido`);
  }
}

/** Despacho experimental em processo; não autentica nem implementa ACL. */
export class DespachanteOperacoes {
  #operacoes = new Map();

  constructor(registros) {
    if (!Array.isArray(registros)) throw new TypeError('registros deve ser lista');
    for (const registro of registros) {
      validarChaves(registro, ['id', 'autorizar', 'executar'], 'registro de operação');
      const id = textoNaoVazio(registro.id, 'id da operação');
      if (typeof registro.autorizar !== 'function' || typeof registro.executar !== 'function') {
        throw new TypeError('autorizar e executar devem ser funções');
      }
      if (this.#operacoes.has(id)) throw new RangeError(`operação duplicada: ${id}`);
      this.#operacoes.set(id, { autorizar: registro.autorizar, executar: registro.executar });
    }
  }

  async despachar(solicitacao) {
    validarChaves(solicitacao, ['ator', 'operacao', 'parametros'], 'solicitação');
    if (!Object.hasOwn(solicitacao, 'ator') || solicitacao.ator === null || solicitacao.ator === undefined) {
      throw new TypeError('ator confiável deve ser fornecido separadamente');
    }
    const operacao = textoNaoVazio(solicitacao.operacao, 'operação');
    objeto(solicitacao.parametros, 'parâmetros');
    const registro = this.#operacoes.get(operacao);
    if (registro === undefined) throw new ReferenceError(`operação não registrada: ${operacao}`);

    const ator = structuredClone(solicitacao.ator);
    const parametros = structuredClone(solicitacao.parametros);
    const contexto = {
      ator: structuredClone(ator),
      operacao,
      parametros: structuredClone(parametros),
    };
    if (await registro.autorizar(contexto) !== true) return { estado: 'negado' };
    const resultado = await registro.executar({ ator: structuredClone(ator), operacao, parametros: structuredClone(parametros) });
    return { estado: 'executado', resultado };
  }
}

/** Recusa de identidade ou de ACL e falha não contam como pedido (calendario.md, limite de inatividade). */
function aceito(resultado) {
  if (typeof resultado === "number") return resultado === 0;
  return typeof resultado?.estado === "string" && !/negado|indisponivel|falha|invalid/.test(resultado.estado);
}

/**
 * Guarda a chegada do pedido de uma pessoa; a marca só é gravada se ele for aceito. O carregamento de tela é só
 * leitura: `carregamentoDeTela` apenas dispensa a marca, sem mudar identidade, ACL ou execução.
 */
function iniciarPedido(contexto) {
  if (contexto?.carregamentoDeTela === true) return undefined;
  if (!ehTerminalLocal(contexto?.terminal)) return undefined;
  return contexto.cadastros?.calendario?.iniciarPedido();
}

function confirmarPedido(marca, contexto) {
  try {
    marca?.confirmar();
  } catch {
    // Falha na marca é registrada, sem negar o pedido.
    contexto.stderr?.write("Falha ao registrar o último pedido.\n");
  }
}

/** Falha ao gravar a troca de evento é publicada, sem negar o pedido; a pendência fica para o próximo. */
async function registrarTrocas(contexto) {
  try {
    await contexto?.registro?.registrarTrocas?.();
  } catch {
    contexto.stderr?.write("Falha ao registrar a troca de evento.\n");
  }
}

export function criarFachadaOperacoes(registros) {
  const catalogo = new Map();
  for (const registro of registros) {
    if (catalogo.has(registro.id)) throw new RangeError(`operação duplicada: ${registro.id}`);
    catalogo.set(registro.id, registro);
  }
  const exposta = (registro, interfaceOperacao) => Object.hasOwn(registro.exposicao, interfaceOperacao);

  return Object.freeze({
    listar(interfaceOperacao) {
      return [...catalogo.values()].filter((registro) => exposta(registro, interfaceOperacao))
        .map(({ id, descricao, parametros, exposicao }) => ({
          id, descricao, parametros: structuredClone(parametros),
          exposicao: { [interfaceOperacao]: { ...exposicao[interfaceOperacao] } },
        }));
    },
    async despachar(interfaceOperacao, pedido, contexto) {
      const registro = catalogo.get(pedido.operacao);
      if (!registro || !exposta(registro, interfaceOperacao)) return { estado: "negado" };
      // A CLI valida no parser; a exposição que pede validação na fachada recebe erros por campo antes do despacho.
      if (registro.exposicao[interfaceOperacao].validarParametros) {
        const erros = errosDeParametros(registro.parametros, objeto(pedido.parametros, "parâmetros"));
        if (erros.length) return { estado: "invalido", erros };
      }
      // Operação que promete não gravar nada não conta como pedido nem leva troca de evento ao histórico.
      const grava = registro.semEscritaLocal !== true;
      if (grava) await registrarTrocas(contexto);
      const marca = grava ? iniciarPedido(contexto) : undefined;
      const execucao = marca ? { ...contexto, pedidoEm: marca.instante } : contexto;
      const despachante = new DespachanteOperacoes([{
        id: registro.id,
        autorizar: (solicitacao) => registro.autorizar(solicitacao, execucao),
        executar: ({ parametros }) => registro.executar(parametros, execucao),
      }]);
      const resposta = await despachante.despachar(pedido);
      if (resposta.estado === "executado" && aceito(resposta.resultado)) confirmarPedido(marca, contexto);
      if (grava) await registrarTrocas(contexto);
      return resposta;
    },
  });
}
