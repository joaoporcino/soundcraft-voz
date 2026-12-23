/**
 * Composição do cadastro por voz. O ator é a pessoa da entrada de áudio; a identidade do terminal não entra.
 */
import { criarAcessoPeloEventoAtual } from "../aplicacao/casos-de-uso/acesso/index.js";
import { idEventoAtual } from "../aplicacao/casos-de-uso/eventos/index.js";
import { criarComposicaoOperacoesMesa } from "../aplicacao/composicao-operacoes-mesa.js";
import { concessoesIniciais } from "../aplicacao/perfis-iniciais.js";

/** Origem atual do ator: a pessoa ligada à via de captura na configuração do piloto. */
export function atorDaEntradaDoPiloto(config, pessoa) {
  return config.pessoas.find(({ id, canal_usb }) => id === pessoa && canal_usb !== undefined)?.id;
}

/** Confere `gestao_<id>` da pessoa no evento atual ou, sem evento, no perfil de operador de mesa. */
export function criarPermissaoCadastroVoz({ banco, pessoa }) {
  const { fabricaAcesso } = criarComposicaoOperacoesMesa({ banco, mesa: undefined, operador: pessoa });
  const acessoDaOperacao = criarAcessoPeloEventoAtual({
    eventoAtual: () => idEventoAtual(banco),
    acessoDoEvento: fabricaAcesso,
    concessoesPadrao: (contexto) => concessoesIniciais({ contexto, envios: [], canais: [] }),
  });
  return async (registro) => await acessoDaOperacao().permite({
    ator: pessoa, operacao: `gestao_${registro.id}`, alvo: { cadastro: registro.exposicao.cli.caminho[0] },
  }) === true;
}

/** Nomes de quem tem o equipamento como opção ou o usa no evento atual, para o rótulo local. */
function quemUsa(banco, equipamento) {
  const evento = idEventoAtual(banco);
  const { participantes = [], usosEquipamento = [] } = (evento && banco.eventos.consultarEvento(evento)) || {};
  const noEvento = new Set(usosEquipamento.filter((uso) => uso.equipamento === equipamento)
    .map((uso) => participantes.find(({ id }) => id === uso.participante)?.pessoa));
  return banco.pessoas.listarPessoas()
    .filter(({ id }) => noEvento.has(id) || banco.pessoas.consultarPessoa(id).equipamentos?.includes(equipamento))
    .map(({ nome }) => nome);
}

/** Candidatos ativos de um tipo de referência; a mesa não é candidata. */
export function criarListaCandidatosVoz({ banco }) {
  return (tipo) => {
    if (tipo === "modelo.pessoa") {
      return banco.pessoas.listarPessoas().map(({ id, nome }) => ({ id, rotulo: nome }));
    }
    if (tipo !== "modelo.equipamento") return [];
    const mesa = banco.vinculosEntrada.mesa();
    return banco.equipamentos.listarEquipamentos().filter(({ id }) => id !== mesa)
      .map(({ id, nome }) => ({ id, rotulo: [nome, ...quemUsa(banco, id)].join(" ") }));
  };
}
