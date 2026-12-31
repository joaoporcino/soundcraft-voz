/**
 * Conferências e parâmetros de origem local de cada operação de cadastro por voz. Operação sem entrada aqui
 * não é executada por voz. Cada entrada devolve `{ parametros }` ou uma recusa, sem gravar.
 */
import { identificadorDoNome, mesmoNome } from "./identificador-cadastro.js";

const recusado = (motivo) => ({ estado: "recusado", motivo });
const politicaAclPendente = () => recusado("politica_acl_pendente");

/** Nome novo: recusa homônimo, ativo ou inativo, e deriva o ID. */
function itemNovo(tipo, parametros, { existentes }) {
  const id = identificadorDoNome(parametros.nome);
  if (!id) return recusado("nome_invalido");
  const itens = existentes(tipo);
  if (itens.some(({ nome }) => mesmoNome(nome, parametros.nome))) return recusado("nome_duplicado");
  if (itens.some((item) => item.id === id)) return recusado("id_duplicado");
  return { parametros: { id, ...parametros } };
}

/** Novo nome de um cadastro existente: recusa o que já é de outro, ativo ou inativo. O ID não muda. */
function renomear(tipo, parametros, { existentes }) {
  const { id, nome } = parametros;
  if (!identificadorDoNome(nome)) return recusado("nome_invalido");
  return existentes(tipo).some((item) => item.id !== id && mesmoNome(item.nome, nome))
    ? recusado("nome_duplicado") : { parametros };
}

function atualizarCadastro(tipo, parametros, portas) {
  if (Object.keys(parametros).length < 2) return recusado("alteracao_invalida");
  return parametros.nome === undefined ? { parametros } : renomear(tipo, parametros, portas);
}

function removerVinculo({ equipamento }, { mesa, vinculosDe, revisaoVinculos }) {
  const id = mesa();
  const vinculos = vinculosDe(id, equipamento);
  if (vinculos.length !== 1) return recusado(vinculos.length ? "porta_ambigua" : "vinculo_nao_encontrado");
  return { parametros: { mesa: id, equipamento, porta: vinculos[0].porta, revisao: revisaoVinculos(id) } };
}

function definirRetorno(parametros, { mesa, revisaoVinculos }) {
  const id = mesa();
  const revisao = revisaoVinculos(id);
  if (revisao === undefined) return recusado("mesa_nao_encontrada_ou_inativa");
  return { parametros: { mesa: id, ...parametros, revisao } };
}

function removerRetorno({ equipamento }, { mesa, retornosDe, revisaoVinculos }) {
  const id = mesa();
  if (!retornosDe(id, equipamento).length) return recusado("vinculo_nao_encontrado");
  return { parametros: { mesa: id, equipamento, revisao: revisaoVinculos(id) } };
}

function naEscala(conferir) {
  return (ditos, portas) => {
    const id = ditos.id ?? portas.eventoAtual();
    if (id === undefined) return recusado("sem_evento_atual");
    const evento = portas.evento(id);
    if (!evento) return recusado("evento_nao_encontrado");
    return conferir({ ...ditos, id }, evento);
  };
}

function adicionarParticipante(parametros, evento) {
  return evento.participantes.some(({ pessoa }) => pessoa === parametros.pessoa)
    ? recusado("participante_duplicado") : { parametros };
}

function removerParticipante(parametros, evento) {
  const alvos = evento.participantes.filter(({ pessoa }) => pessoa === parametros.pessoa);
  if (!alvos.length) return recusado("participante_nao_encontrado");
  if (alvos.length > 1) return recusado("participacao_ambigua");
  return { parametros };
}

function adicionarEquipamento(parametros, evento) {
  const { equipamento, pessoa, canal } = parametros;
  if (pessoa !== undefined && !evento.participantes.some((item) => item.pessoa === pessoa)) {
    return recusado("participante_nao_encontrado");
  }
  return evento.usosEquipamento.some((uso) => uso.equipamento === equipamento && uso.canal === canal)
    ? recusado("uso_duplicado") : { parametros };
}

function removerEquipamento(parametros, evento) {
  const { equipamento, canal } = parametros;
  const usos = evento.usosEquipamento.filter((uso) => uso.equipamento === equipamento
    && (canal === undefined || uso.canal === canal));
  if (!usos.length) return recusado("uso_nao_encontrado");
  if (usos.length > 1) return recusado("uso_ambiguo");
  return { parametros: usos[0].canal === undefined ? parametros : { ...parametros, canal: usos[0].canal } };
}

const vinculo = (parametros) => ({ parametros });

function noEventoAtual(_ditos, { eventoAtual }) {
  const evento = eventoAtual();
  return evento === undefined ? recusado("sem_evento_atual") : { parametros: { evento } };
}

function daMesa(_ditos, { mesa }) {
  const id = mesa();
  return id === undefined ? recusado("mesa_nao_encontrada_ou_inativa") : { parametros: { mesa: id } };
}

/** A voz exige o evento dito e o alcance; não transforma silêncio em regra global. */
function administrarAcl(ditos, portas) {
  const { papel, permissao, alcance, evento } = ditos;
  if (portas.podeLerCampo?.("papel", "id") !== true || portas.podeLerCampo?.("evento", "id") !== true) {
    return recusado("campos_nao_autorizados");
  }
  if (!evento || evento !== portas.eventoAtual()) return recusado("evento_nao_e_o_atual");
  if (alcance !== "qualquer") return recusado("escopo_invalido");
  if (permissao === "atribuir_perfil_administrador" && portas.podeAtribuirAdministrador?.() !== true) {
    return { ...recusado("acesso_negado"), permissao: "atribuir_perfil_administrador" };
  }
  const revisao = portas.revisaoAcl?.();
  if (!Number.isSafeInteger(revisao) || revisao < 0) return recusado("revisao_invalida");
  return { parametros: { papel, permissao, alcance, evento, revisao } };
}

function selecionarEvento({ id }, portas) {
  return portas.evento(id) ? { parametros: { id } } : recusado("evento_nao_encontrado");
}

/** Só o evento atual; o nome dito, quando houver, precisa ser o dele. */
function encerrarEvento({ evento }, { eventoAtual }) {
  const atual = eventoAtual();
  if (atual === undefined) return recusado("sem_evento_atual");
  return evento === undefined || evento === atual ? { parametros: { evento: atual } }
    : recusado("evento_nao_e_o_atual");
}

/** Só a etapa do evento atual, citada pelo nome. */
function trocarEtapa({ id }, { eventoAtual, etapas }) {
  const atual = eventoAtual();
  if (atual === undefined) return recusado("sem_evento_atual");
  return etapas(atual).some((etapa) => etapa.id === id)
    ? { parametros: { evento: atual, id } } : recusado("etapa_nao_encontrada");
}

/** A etapa é criada somente no evento resolvido e com a revisão obtida localmente. */
function criarEtapa({ evento, nome }, portas) {
  if (evento === undefined) return recusado("evento_nao_informado");
  const retrato = portas.eventoComRevisao(evento);
  if (!retrato?.evento) return recusado("evento_nao_encontrado");
  const { encarnacao, contador } = retrato.revisao ?? {};
  if (!Number.isSafeInteger(encarnacao) || encarnacao < 1 || !Number.isSafeInteger(contador) || contador < 0) {
    return recusado("revisao_invalida");
  }
  const novo = itemNovo("modelo.etapa_evento", { nome }, { existentes: () => portas.etapas(evento) });
  return novo.estado ? novo : { parametros: { evento, ...novo.parametros, encarnacao, revisao: contador } };
}

function renomearEtapa({ evento, id, nome }, portas) {
  if (evento === undefined) return recusado("evento_nao_informado");
  const retrato = portas.eventoComRevisao(evento);
  if (!retrato?.evento) return recusado("evento_nao_encontrado");
  const { encarnacao, contador } = retrato.revisao ?? {};
  if (!Number.isSafeInteger(encarnacao) || encarnacao < 1 || !Number.isSafeInteger(contador) || contador < 0) {
    return recusado("revisao_invalida");
  }
  const etapas = portas.etapas(evento);
  if (!etapas.some((etapa) => etapa.id === id)) return recusado("etapa_nao_encontrada");
  const valido = renomear("modelo.etapa_em_evento", { id, nome }, { existentes: () => etapas });
  return valido.estado ? valido : { parametros: { evento, id, nome, encarnacao, revisao: contador } };
}

export const PARAMETROS_LOCAIS = Object.freeze({
  conexao_portas_conectar: (parametros) => ({ parametros: { ...parametros, sentido: "desconhecido" } }),
  acl_conceder: administrarAcl,
  acl_revogar: administrarAcl,
  pessoa_consultar: (parametros) => ({ parametros }),
  pessoa_listar: () => ({ parametros: { inativas: false } }),
  equipe_consultar: (parametros) => ({ parametros }),
  equipe_listar: () => ({ parametros: {} }),
  papel_consultar: (parametros) => ({ parametros }),
  papel_listar: () => ({ parametros: {} }),
  equipamento_consultar: (parametros) => ({ parametros }),
  equipamento_listar: () => ({ parametros: { inativos: false } }),
  evento_consultar: (parametros) => ({ parametros }),
  evento_listar: () => ({ parametros: {} }),
  evento_atual: () => ({ parametros: {} }),
  evento_etapa_atual: noEventoAtual,
  // Sem evento dito vale o atual; a resposta traz o nome do evento consultado.
  evento_etapa_listar: (ditos, portas) => (ditos.evento === undefined ? noEventoAtual(ditos, portas) : { parametros: ditos }),
  evento_ocorrencia_listar: (ditos, { proximosDias }) => ({ parametros: { ...proximosDias(), ...ditos } }),
  vinculo_entrada_consultar: daMesa,
  vinculo_retorno_consultar: daMesa,
  conexao_portas_consultar: vinculo,
  pessoa_vinculos_consultar: vinculo,
  equipamento_vinculos_consultar: vinculo,
  evento_vinculos_consultar: vinculo,
  papel_vinculos_consultar: vinculo,
  equipe_vinculos_consultar: vinculo,
  conexao_mesa_salvar({ mesa, endereco }, portas) {
    if (!portas.mesaAtiva(mesa)) return recusado("mesa_nao_encontrada_ou_inativa");
    const atual = portas.conexaoMesa(mesa);
    return { parametros: { mesa, endereco, adapter: "fork-fixado", revisao: atual?.revisao ?? 0 } };
  },
  // O mesmo ID pode herdar concessões órfãs; falta política para o efeito sobre a ACL.
  papel_cadastrar: politicaAclPendente,
  papel_atualizar: (parametros, portas) => atualizarCadastro("modelo.papel", parametros, portas),
  papel_excluir: politicaAclPendente,
  equipe_excluir: (parametros) => ({ parametros }),
  // Excluir o evento também remove regras ACL do contexto.
  evento_excluir: politicaAclPendente,
  pessoa_cadastrar: (parametros, portas) => itemNovo("modelo.pessoa", parametros, portas),
  equipamento_cadastrar(parametros, portas) {
    const novo = itemNovo("modelo.equipamento", parametros, portas);
    if (novo.estado) return novo;
    // Microfone e instrumento entregam sinal por uma única porta.
    return { parametros: { ...novo.parametros, porta: "saida", "funcao-audio": "saida" } };
  },
  vinculo_entrada_definir(parametros, { mesa, portasDeSaida, revisaoVinculos }) {
    const portas = portasDeSaida(parametros.equipamento);
    if (portas.length !== 1) return recusado(portas.length ? "porta_ambigua" : "porta_invalida");
    const id = mesa();
    const revisao = revisaoVinculos(id);
    if (revisao === undefined) return recusado("mesa_nao_encontrada_ou_inativa");
    return { parametros: { mesa: id, ...parametros, porta: portas[0], revisao } };
  },
  pessoa_atualizar: (parametros, portas) => renomear("modelo.pessoa", parametros, portas),
  pessoa_inativar: (parametros) => ({ parametros }),
  pessoa_reativar: (parametros) => ({ parametros }),
  pessoa_associar_papel: vinculo,
  pessoa_remover_papel: vinculo,
  pessoa_associar_equipamento: vinculo,
  pessoa_remover_equipamento: vinculo,
  equipe_criar: (parametros, portas) => itemNovo("modelo.equipe", parametros, portas),
  equipe_atualizar: (parametros, portas) => atualizarCadastro("modelo.equipe", parametros, portas),
  equipe_adicionar_integrante: vinculo,
  equipe_remover_integrante: vinculo,
  equipamento_atualizar: (parametros, portas) => atualizarCadastro("modelo.equipamento", parametros, portas),
  equipamento_inativar: (parametros) => ({ parametros }),
  equipamento_reativar: (parametros) => ({ parametros }),
  vinculo_entrada_remover: removerVinculo,
  vinculo_retorno_definir: definirRetorno,
  vinculo_retorno_remover: removerRetorno,
  evento_criar: (parametros, portas) => itemNovo("modelo.evento", parametros, portas),
  evento_atualizar: (parametros, portas) => renomear("modelo.evento", parametros, portas),
  evento_adicionar_participante: naEscala(adicionarParticipante),
  evento_remover_participante: naEscala(removerParticipante),
  evento_adicionar_equipamento: naEscala(adicionarEquipamento),
  evento_remover_equipamento: naEscala(removerEquipamento),
  evento_selecionar: selecionarEvento,
  evento_encerrar: encerrarEvento,
  evento_etapa_trocar: trocarEtapa,
  evento_etapa_criar: criarEtapa,
  evento_etapa_renomear: renomearEtapa,
});

/** A mesma regra que recusa o despacho informa o bloqueio antes de qualquer ação do plano. */
export const bloqueadaPorPoliticaAcl = (operacao) => PARAMETROS_LOCAIS[operacao] === politicaAclPendente;
