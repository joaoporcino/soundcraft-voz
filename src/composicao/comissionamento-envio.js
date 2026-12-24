import { criarControleRetornoSoundcraft } from "../integracoes/adapters/soundcraft-ui-controle-retorno.js";
import { ehTerminalLocal } from "../aplicacao/casos-de-uso/acesso/index.js";
import { comissionarEnvio, NIVEL_COMISSIONAMENTO } from "../aplicacao/casos-de-uso/mesa/index.js";

const MODELOS_UI24R = new Set(["ui24", "ui24r"]);
const VERSAO_UI24R = /^([0-9]{1,4}\.[0-9]{1,8}\.[0-9]{1,8})(?:-ui24)?$/;

function conexaoRevisada(cadastros, { mesa, revisao }) {
  try {
    const conexao = cadastros?.conexaoMesa?.consultar(mesa);
    return conexao?.mesa === mesa && conexao.revisao === revisao && conexao.adapter === "fork-fixado" ? conexao : null;
  } catch {
    return null;
  }
}

function versaoIdentificada(firmware) {
  return typeof firmware === "string" ? VERSAO_UI24R.exec(firmware)?.[1] : undefined;
}

export function validarComissionamentoEnvio({ mesa, revisao, canal, aux, firmware, autorizarTeste, prazoMs }, { cadastros, terminal }) {
  const recusar = (motivo) => ({ estado: "recusado", motivo });
  if (!ehTerminalLocal(terminal)) return recusar("acesso_negado");
  if (autorizarTeste !== true) return recusar("teste_nao_autorizado");
  const versao = versaoIdentificada(firmware);
  if (!versao || !Number.isSafeInteger(revisao) || revisao < 1
    || !Number.isSafeInteger(canal) || canal < 1 || canal > 24
    || !Number.isSafeInteger(aux) || aux < 1 || aux > 10
    || !Number.isSafeInteger(prazoMs) || prazoMs < 250 || prazoMs > 60_000) return recusar("argumentos_invalidos");

  const alvo = { mesa, revisao, canal, aux };
  const conexao = conexaoRevisada(cadastros, alvo);
  if (!conexao) return recusar("conexao_ou_revisao_indisponivel");
  return { alvo, conexao, versao };
}

export async function executarComissionamentoEnvio(pedido, deps) {
  const validacao = validarComissionamentoEnvio(pedido, deps);
  if (validacao.estado === "recusado") return validacao;
  const { alvo, conexao, versao } = validacao;
  const { canal, aux } = alvo;
  const { prazoMs, firmware, sinal } = pedido;
  const { cadastros } = deps;
  const opcoes = { endereco: conexao.endereco, pares: [{ canal, aux }], prazoMs };
  const observador = criarControleRetornoSoundcraft({ ...opcoes, nivelEnvioSuportado: () => false });
  let geracoes;
  const controle = criarControleRetornoSoundcraft({ ...opcoes, nivelEnvioSuportado: (pedido) =>
    pedido.canal === canal && pedido.aux === aux && pedido.geracao === geracoes?.controle
    && (pedido.valor === 0 || pedido.valor === NIVEL_COMISSIONAMENTO) && contextoValido(),
  });
  function identificar() {
    return { controle: controle.identidadeAtual(), observador: observador.identidadeAtual() };
  }
  function contextoValido() {
    if (!geracoes || controle.geracaoAtual() !== geracoes.controle || observador.geracaoAtual() !== geracoes.observador
      || conexaoRevisada(cadastros, alvo)?.endereco !== conexao.endereco) return false;
    return Object.values(identificar()).every((identidade) =>
      identidade && MODELOS_UI24R.has(identidade.modelo) && versaoIdentificada(identidade.firmware) === versao,
    );
  }
  const resultado = await comissionarEnvio({ alvo, firmware, sinal }, {
    controle, observador, contextoValido, identificar, fixarGeracoes: (observadas) => { geracoes = observadas; },
  });
  return { ...resultado, adapter: conexao.adapter };
}
