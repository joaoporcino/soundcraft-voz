import {
  efeitoDaEtapa, etapaPublica, etapasDoEvento, etapasSemPessoa, ID_ETAPA_PASSAGEM,
  mesmasConfiguracoes, pedidoDeEtapaValido, recusaDaExclusao, recusaNaPassagem, transicaoDosProprios,
} from "../dominio/eventos/etapa.js";
import { exigirPermissaoDoPerfil, ID_PAPEL_ADMINISTRADOR } from "../dominio/acesso/perfis.js";
import { exigirNomeEventoUnico } from "../dominio/eventos/nome-evento.js";
import { adicionarPapelParticipante, criarParticipanteEvento } from "../dominio/eventos/participante-evento.js";
import { exigirEventoEditavel, ID_EVENTO_PADRAO } from "../dominio/eventos/evento-padrao.js";
import { resolverEventoAtual } from "../dominio/eventos/resolver-evento-atual.js";
import { substituirUsosEquipamentoEvento } from "../dominio/eventos/uso-equipamento-evento.js";
import { validarId } from "../dominio/eventos/validacao.js";
import { gravarAcl, mesaAtiva, regrasVigentes } from "./acesso-mesa-json.js";
import { acrescentar, buscar, catalogoEquipamentos, exigir, exigirAtivo, incrementar } from "./cadastros-json.js";

const definidos = (banco) => banco.eventos.filter(({ id }) => id !== ID_EVENTO_PADRAO);
const recusar = (motivo) => ({ estado: "recusado", motivo });

function publico({ id, nome, participantes, usosEquipamento }) {
  return { id, ...(nome === undefined ? {} : { nome }), participantes, usosEquipamento };
}

function participanteNovo(banco, evento, { id, pessoa, papeis = [], retornoDigital }) {
  const participante = criarParticipanteEvento({ id, evento, pessoa, papeis });
  exigirAtivo(banco.pessoas, banco.pessoasInativas, pessoa, "pessoa");
  for (const papel of participante.papeis) exigir(banco.papeis, papel, "papel");
  if (retornoDigital !== undefined) {
    if (!Number.isSafeInteger(retornoDigital) || retornoDigital < 1) throw new RangeError("retorno_digital_invalido");
    participante.retornoDigital = retornoDigital;
  }
  return participante;
}

function usoNovo(banco, documento, evento, dados) {
  const { id, equipamento, participante, canal } = dados;
  const uso = substituirUsosEquipamentoEvento(evento.id, [{ id, evento: evento.id, equipamento,
    ...(participante === undefined ? {} : { participante }) }])[0];
  exigirAtivo(catalogoEquipamentos(documento), banco.equipamentosInativos, equipamento, "equipamento");
  if (participante !== undefined) exigir(evento.participantes, participante, "participante");
  if (canal !== undefined) {
    if (!Number.isSafeInteger(canal) || canal < 1) throw new RangeError("canal_invalido");
    uso.canal = canal;
  }
  return uso;
}

function comPapelAtivo(banco, evento, papel) {
  return evento.participantes.filter((item) => item.papeis.includes(papel) && !banco.pessoasInativas.includes(item.pessoa));
}

function ultimoAdministrador(banco, evento, alvo) {
  return evento.id !== ID_EVENTO_PADRAO && alvo.papeis.includes(ID_PAPEL_ADMINISTRADOR)
    && !comPapelAtivo(banco, evento, ID_PAPEL_ADMINISTRADOR).some((item) => item.pessoa !== alvo.pessoa);
}

/** O que a indicação de um perfil próprio precisa saber da pessoa neste evento. */
function pessoaNaEtapa(banco, evento, pessoa) {
  const cadastrada = pessoa === undefined ? undefined : buscar(banco.pessoas, pessoa);
  if (!cadastrada) return { pessoaExiste: false };
  const participacoes = evento.participantes.filter((item) => item.pessoa === pessoa);
  // No evento padrão basta estar cadastrada e ativa, e os papéis habituais também valem.
  const padrao = evento.id === ID_EVENTO_PADRAO;
  const papeis = [...participacoes.flatMap((item) => item.papeis), ...(padrao ? cadastrada.papeis : [])];
  return {
    pessoaExiste: true,
    naEscala: padrao ? !banco.pessoasInativas.includes(pessoa) : participacoes.length > 0,
    pessoaAdministradora: papeis.includes(ID_PAPEL_ADMINISTRADOR),
  };
}

export function criarEventosJson(ler, alterar, calendario) {
  function editar(id, editarEvento) {
    return alterar((banco, documento) => {
      const evento = exigir(banco.eventos, id, "evento");
      editarEvento(evento, banco, documento);
      evento.revisao.contador = incrementar(evento.revisao.contador);
      return publico(evento);
    });
  }

  const eventos = {
    criarEvento: ({ id, nome, participantes = [], usosEquipamento = [] }) => alterar((banco, documento) => {
      validarId(id, "id do evento");
      if (id === ID_EVENTO_PADRAO) throw new RangeError("id_reservado");
      const encarnacao = incrementar(banco.ultimaEncarnacao);
      const evento = { id, nome: exigirNomeEventoUnico(nome, definidos(banco).filter((item) => item.id !== id)),
        participantes: [], usosEquipamento: [], etapas: [], revisao: { encarnacao, contador: 0 } };
      for (const dados of participantes) acrescentar(evento.participantes, participanteNovo(banco, id, dados));
      for (const dados of usosEquipamento) acrescentar(evento.usosEquipamento, usoNovo(banco, documento, evento, dados));
      acrescentar(banco.eventos, evento);
      banco.ultimaEncarnacao = encarnacao;
      return publico(evento);
    }),
    consultarEvento: (id) => ler((banco) => {
      const evento = buscar(banco.eventos, id);
      return evento && publico(evento);
    }),
    consultarEventoComRevisao: (id) => ler((banco) => {
      const evento = buscar(banco.eventos, id);
      return evento && { evento: publico(evento), revisao: evento.revisao };
    }),
    listarEventos: () => ler((banco) => definidos(banco).sort((a, b) => a.id < b.id ? -1 : Number(a.id > b.id))
      .map(({ id, nome }) => ({ id, ...(nome === undefined ? {} : { nome }) }))),
    atualizarEvento: (id, { nome }) => editar(id, (evento, banco) => {
      exigirEventoEditavel(id);
      evento.nome = exigirNomeEventoUnico(nome, definidos(banco).filter((item) => item.id !== id));
    }),
    adicionarParticipante: (id, dados) => editar(id, (evento, banco) => {
      acrescentar(evento.participantes, participanteNovo(banco, id, dados));
    }),
    removerParticipante: (id, participante, { podeAtribuirAdministrador } = {}) => editar(id, (evento, banco) => {
      const alvo = exigir(evento.participantes, participante, "participante");
      for (const papel of alvo.papeis) exigirPermissaoDoPerfil(papel, podeAtribuirAdministrador);
      if (ultimoAdministrador(banco, evento, alvo)) throw new RangeError("ultimo_administrador");
      evento.participantes = evento.participantes.filter((item) => item.id !== participante);
      for (const uso of evento.usosEquipamento) {
        if (uso.participante === participante) delete uso.participante;
      }
      // Fora da escala, a pessoa perde os perfis próprios das etapas na mesma escrita.
      if (!evento.participantes.some((item) => item.pessoa === alvo.pessoa)) {
        evento.etapas = etapasSemPessoa(evento.etapas, alvo.pessoa);
      }
    }),
    adicionarPapelParticipante: (id, participante, papel) => editar(id, (evento, banco) => {
      const alvo = exigir(evento.participantes, participante, "participante");
      exigir(banco.papeis, papel, "papel");
      alvo.papeis = adicionarPapelParticipante({ ...alvo, evento: id }, papel).papeis;
    }),
    removerPapelParticipante: (id, participante, papel) => editar(id, (evento, banco) => {
      const alvo = exigir(evento.participantes, participante, "participante");
      if (!alvo.papeis.includes(papel)) throw new RangeError("papel não atribuído no evento");
      if (papel === ID_PAPEL_ADMINISTRADOR && ultimoAdministrador(banco, evento, alvo)) {
        throw new RangeError("ultimo_administrador");
      }
      alvo.papeis = alvo.papeis.filter((item) => item !== papel);
    }),
    adicionarUsoEquipamento: (id, dados) => editar(id, (evento, banco, documento) => {
      acrescentar(evento.usosEquipamento, usoNovo(banco, documento, evento, dados));
    }),
    removerUsoEquipamento: (id, uso) => editar(id, (evento) => {
      exigir(evento.usosEquipamento, uso, "uso de equipamento");
      evento.usosEquipamento = evento.usosEquipamento.filter((item) => item.id !== uso);
    }),
    registrarUltimoEvento: (id) => calendario.selecionar(id).id,
    /** Só a seleção manual vigente; o evento atual, com ocorrências, sai da resolução única. */
    consultarUltimoEvento: () => {
      const { agora, fuso, ...dados } = calendario.ler();
      const atual = resolverEventoAtual(dados, agora, fuso);
      return atual.origem === "manual" ? atual.evento : undefined;
    },
    excluirEvento: (id) => alterar((banco) => {
      exigirEventoEditavel(id);
      const evento = buscar(banco.eventos, id);
      if (!evento) return false;
      // A passagem de som só é gravada quando tem algo próprio, e sai junto com o evento.
      if (evento.etapas.some((etapa) => etapa.id !== ID_ETAPA_PASSAGEM)) throw new RangeError("evento tem etapas cadastradas");
      calendario.anotandoTroca(banco, () => {
        banco.eventos = banco.eventos.filter((item) => item.id !== id);
        if (banco.ultimoEvento === id) banco.ultimoEvento = null;
        if (banco.ocorrencias) banco.ocorrencias = banco.ocorrencias.filter((item) => item.evento !== id);
        if (banco.selecaoEvento?.evento === id) banco.selecaoEvento = null;
      });
      if (banco.acl.regras.some((regra) => regra.contexto === id)) {
        gravarAcl(banco.acl, regrasVigentes(banco.acl).filter((regra) => regra.contexto !== id));
      }
      return true;
    }),
    usaEquipamento: (id, equipamento) => ler((banco) =>
      buscar(banco.eventos, id)?.usosEquipamento.some((uso) => uso.equipamento === equipamento) ?? false),
    papeisDaPessoaNoEvento: (id, pessoa) => ler((banco) => {
      const participantes = buscar(banco.eventos, id)?.participantes ?? [];
      return [...new Set(participantes.filter((item) => item.pessoa === pessoa).flatMap((item) => item.papeis))].sort();
    }),
    pessoaEhUltimaComPapel: (pessoa, papel) => ler((banco) => definidos(banco).some((evento) =>
      evento.participantes.some((item) => item.pessoa === pessoa && item.papeis.includes(papel)
        && ultimoAdministrador(banco, evento, item)))),
    restaurarPapelOperador: (id, pessoa, papel) => alterar((banco) => {
      const evento = exigir(banco.eventos, id, "evento");
      exigirAtivo(banco.pessoas, banco.pessoasInativas, pessoa, "pessoa");
      exigir(banco.papeis, papel, "papel");
      if (comPapelAtivo(banco, evento, papel).length) return false;
      const candidatos = evento.participantes.filter((item) => item.pessoa === pessoa);
      if (candidatos.length > 1) throw new RangeError("participação ambígua");
      if (candidatos.length) candidatos[0].papeis.push(papel);
      else acrescentar(evento.participantes, participanteNovo(banco, id, { id: `${id}-${pessoa}`, pessoa, papeis: [papel] }));
      evento.revisao.contador = incrementar(evento.revisao.contador);
      return true;
    }),
  };

  /** Etapa atual do evento atual; sem troca vigente, a passagem de som. */
  const idDaAtual = (banco) => calendario.etapaVigente(banco)?.etapa ?? ID_ETAPA_PASSAGEM;
  const comEfeito = (etapa) => ({ etapa, efeito: efeitoDaEtapa(etapa) });

  function consultarEtapas(banco, acao, pedido) {
    const atualDoCalendario = calendario.eventoAtual(banco);
    const evento = pedido.evento ?? atualDoCalendario;
    const alvo = buscar(banco.eventos, evento);
    if (!alvo) return recusar("evento_nao_encontrado");
    const { revisao } = alvo;
    const todas = etapasDoEvento(evento, alvo.etapas);
    const etapaAtual = evento === atualDoCalendario ? idDaAtual(banco) : undefined;
    if (acao === "listar") {
      return { estado: "lido", revisao, etapas: todas, ...(etapaAtual === undefined ? {} : { etapaAtual }) };
    }
    if (acao === "atual" && etapaAtual === undefined) return recusar("evento_nao_e_o_atual");
    const etapa = buscar(todas, acao === "atual" ? etapaAtual : pedido.id);
    if (!etapa) return recusar("etapa_nao_encontrada");
    return { estado: "lido", ...comEfeito(etapa), evento, revisao, atual: etapa.id === etapaAtual };
  }

  function trocarEtapa(banco, { evento: informado, id, configuracoesCarregadas }) {
    const atual = calendario.eventoAtual(banco);
    if (informado !== undefined && informado !== atual) return recusar("evento_nao_e_o_atual");
    const alvo = buscar(banco.eventos, atual);
    const etapa = alvo && buscar(etapasDoEvento(atual, alvo.etapas), id);
    if (!etapa) return recusar(alvo ? "etapa_nao_encontrada" : "evento_nao_encontrado");
    if (idDaAtual(banco) === id) return { estado: "inalterada", ...comEfeito(etapa) };
    if (!mesmasConfiguracoes(etapa.configuracoes, configuracoesCarregadas)) return recusar("conflito_revisao");
    calendario.registrarEtapa(banco, id === ID_ETAPA_PASSAGEM ? undefined : { evento: atual, etapa: id });
    return { estado: "etapa_trocada", ...comEfeito(etapa) };
  }

  function alterarProprios(banco, documento, alvo, acao, pedido, permissoes) {
    const { evento, id, papel, pessoa, perfil, mesa } = pedido;
    const { revisao } = alvo;
    const transicao = transicaoDosProprios(acao, buscar(alvo.etapas, id), pedido, {
      papeisExistem: acao === "definir_perfil" && Boolean(buscar(banco.papeis, perfil))
        && (papel === undefined || Boolean(buscar(banco.papeis, papel))),
      ...pessoaNaEtapa(banco, alvo, pessoa), ...permissoes,
      mesaAtiva: acao === "vincular_configuracao" && mesaAtiva(banco, documento, mesa),
    });
    if (transicao.motivo) return { estado: "recusado", ...transicao };
    const { alterada, etapa, gravar } = transicao;
    if (!alterada) return { estado: "inalterada", etapa: etapaPublica(evento, etapa), revisao };
    alvo.etapas = [...alvo.etapas.filter((item) => item.id !== id), ...(gravar ? [gravar] : [])];
    revisao.contador = incrementar(revisao.contador);
    return { estado: "alterada", etapa: etapaPublica(evento, etapa), revisao };
  }

  function alterarEtapa(banco, documento, acao, pedido, permissoes) {
    const { evento, id, nome, encarnacao, revisao: contador } = pedido;
    const alvo = buscar(banco.eventos, evento);
    if (!alvo) return recusar("evento_nao_encontrado");
    const { revisao } = alvo;
    if (encarnacao !== revisao.encarnacao || contador !== revisao.contador) return recusar("conflito_revisao");
    const fixa = recusaNaPassagem(acao, { id });
    if (fixa) return recusar(fixa);
    if (/_(perfil|configuracao)$/.test(acao)) {
      return alterarProprios(banco, documento, alvo, acao, pedido, permissoes);
    }
    const etapa = buscar(alvo.etapas, id);
    const publica = (item) => etapaPublica(evento, item);
    if (acao === "criar" && etapa) return recusar("etapa_ja_existe");
    if (acao !== "criar" && !etapa) return recusar("etapa_nao_encontrada");
    if (acao === "renomear" && etapa.nome === nome) {
      return { estado: "inalterada", etapa: publica(etapa), revisao };
    }
    let alterada = etapa;
    if (acao === "criar") alterada = acrescentar(alvo.etapas, { id, evento, nome });
    else if (acao === "renomear") {
      etapa.nome = nome;
      delete etapa.acesso;
    } else if (acao === "excluir") {
      if (calendario.eventoAtual(banco) === evento && idDaAtual(banco) === id) return recusar("etapa_atual_em_uso");
      const recusa = recusaDaExclusao(etapa);
      if (recusa) return { estado: "recusado", ...recusa };
      alvo.etapas = alvo.etapas.filter((item) => item.id !== id);
    } else throw new TypeError("operação de etapa inválida");
    revisao.contador = incrementar(revisao.contador);
    return { estado: "alterada", etapa: publica(alterada), revisao };
  }

  const etapas = {
    listar: (evento) => ler((banco) => etapasDoEvento(evento, exigir(banco.eventos, evento, "evento").etapas)),
    /** Lida pela ACL a cada efeito: lança quando não dá para afirmar qual é, e o pedido é recusado. */
    atual: (evento) => ler((banco) => {
      const resposta = consultarEtapas(banco, "atual", { evento });
      if (resposta.estado !== "lido") throw new Error(resposta.motivo);
      return resposta.etapa;
    }),
    /** `permissoes.podeAtribuirAdministrador()` diz se quem pede pode mexer no perfil de administrador. */
    executar(acao, pedido, autorizar, permissoes = {}) {
      if (!pedidoDeEtapaValido(acao, pedido)) return recusar("dados_invalidos");
      const leitura = ["listar", "consultar", "atual"].includes(acao);
      return (leitura ? ler : alterar)((banco, documento) => {
        if (!autorizar()) return recusar("acesso_negado");
        if (leitura) return consultarEtapas(banco, acao, pedido);
        return acao === "trocar" ? trocarEtapa(banco, pedido)
          : alterarEtapa(banco, documento, acao, pedido, permissoes);
      });
    },
  };

  return { eventos, etapas };
}
