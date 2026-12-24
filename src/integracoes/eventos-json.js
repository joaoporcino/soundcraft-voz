import {
  configuracoesOrdenadas, efeitoDaEtapa, etapaComAcesso, etapasDoEvento, ID_ETAPA_PASSAGEM, NOME_ETAPA_PASSAGEM, pedidoDeEtapaValido,
  perfisOrdenados, recusaDoPerfil, recusaNaPassagem,
} from "../dominio/eventos/etapa.js";
import { exigirNomeEventoUnico } from "../dominio/eventos/nome-evento.js";
import { adicionarPapelParticipante, criarParticipanteEvento } from "../dominio/eventos/participante-evento.js";
import { resolverEventoAtual } from "../dominio/eventos/resolver-evento-atual.js";
import { substituirUsosEquipamentoEvento } from "../dominio/eventos/uso-equipamento-evento.js";
import { validarId } from "../dominio/eventos/validacao.js";
import { mesaAtiva } from "./acesso-mesa-json.js";
import { acrescentar, buscar, catalogoEquipamentos, exigir, exigirAtivo, incrementar } from "./cadastros-json.js";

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
      const encarnacao = incrementar(banco.ultimaEncarnacao);
      const evento = { id, nome: exigirNomeEventoUnico(nome, banco.eventos.filter((item) => item.id !== id)),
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
    listarEventos: () => ler((banco) => [...banco.eventos].sort((a, b) => a.id < b.id ? -1 : Number(a.id > b.id))
      .map(({ id, nome }) => ({ id, ...(nome === undefined ? {} : { nome }) }))),
    atualizarEvento: (id, { nome }) => editar(id, (evento, banco) => {
      evento.nome = exigirNomeEventoUnico(nome, banco.eventos.filter((item) => item.id !== id));
    }),
    adicionarParticipante: (id, dados) => editar(id, (evento, banco) => {
      acrescentar(evento.participantes, participanteNovo(banco, id, dados));
    }),
    removerParticipante: (id, participante, { protegerPapel } = {}) => editar(id, (evento, banco) => {
      const alvo = exigir(evento.participantes, participante, "participante");
      if (protegerPapel && alvo.papeis.includes(protegerPapel)
        && !comPapelAtivo(banco, evento, protegerPapel).some((item) => item.id !== participante)) {
        throw new RangeError("ultimo_administrador");
      }
      evento.participantes = evento.participantes.filter((item) => item.id !== participante);
      for (const uso of evento.usosEquipamento) {
        if (uso.participante === participante) delete uso.participante;
      }
    }),
    adicionarPapelParticipante: (id, participante, papel) => editar(id, (evento, banco) => {
      const alvo = exigir(evento.participantes, participante, "participante");
      exigir(banco.papeis, papel, "papel");
      alvo.papeis = adicionarPapelParticipante({ ...alvo, evento: id }, papel).papeis;
    }),
    removerPapelParticipante: (id, participante, papel, { proteger } = {}) => editar(id, (evento, banco) => {
      const alvo = exigir(evento.participantes, participante, "participante");
      if (!alvo.papeis.includes(papel)) throw new RangeError("papel não atribuído no evento");
      if (proteger && !comPapelAtivo(banco, evento, papel).some((item) => item.id !== participante)) {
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
      const regras = banco.acl.regras.filter((regra) => regra.contexto !== id);
      if (regras.length !== banco.acl.regras.length) {
        banco.acl = { regras, revisao: incrementar(banco.acl.revisao) };
      }
      return true;
    }),
    usaEquipamento: (id, equipamento) => ler((banco) =>
      buscar(banco.eventos, id)?.usosEquipamento.some((uso) => uso.equipamento === equipamento) ?? false),
    papeisDaPessoaNoEvento: (id, pessoa) => ler((banco) => {
      const participantes = buscar(banco.eventos, id)?.participantes ?? [];
      return [...new Set(participantes.filter((item) => item.pessoa === pessoa).flatMap((item) => item.papeis))].sort();
    }),
    pessoaEhUltimaComPapel: (pessoa, papel) => ler((banco) => banco.eventos.some((evento) =>
      evento.participantes.some((item) => item.pessoa === pessoa && item.papeis.includes(papel))
      && !comPapelAtivo(banco, evento, papel).some((item) => item.pessoa !== pessoa))),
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
    if (evento === undefined) return recusar("sem_evento_atual");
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

  function trocarEtapa(banco, { evento: informado, id }) {
    const atual = calendario.eventoAtual(banco);
    if (atual === undefined) return recusar("sem_evento_atual");
    if (informado !== undefined && informado !== atual) return recusar("evento_nao_e_o_atual");
    const alvo = buscar(banco.eventos, atual);
    const etapa = alvo && buscar(etapasDoEvento(atual, alvo.etapas), id);
    if (!etapa) return recusar(alvo ? "etapa_nao_encontrada" : "evento_nao_encontrado");
    if (idDaAtual(banco) === id) return { estado: "inalterada", ...comEfeito(etapa) };
    calendario.registrarEtapa(banco, id === ID_ETAPA_PASSAGEM ? undefined : { evento: atual, etapa: id });
    return { estado: "etapa_trocada", ...comEfeito(etapa) };
  }

  /** Perfis novos da etapa em `valor`, ou a recusa. */
  function perfisAlterados(banco, acao, atuais, { papel, perfil }) {
    const existente = atuais.find((item) => item.papel === papel);
    if (acao === "remover_perfil") {
      return existente ? { valor: atuais.filter((item) => item !== existente) } : { motivo: "perfil_nao_encontrado" };
    }
    const motivo = recusaDoPerfil({ papel, perfil });
    if (motivo) return { motivo };
    if (!buscar(banco.papeis, papel) || !buscar(banco.papeis, perfil)) return { motivo: "papel_nao_encontrado" };
    if (existente?.perfil === perfil) return { valor: atuais };
    if (existente) return { valor: atuais.map((item) => item === existente ? { papel, perfil } : item) };
    return { valor: perfisOrdenados([...atuais, { papel, perfil }]) };
  }

  /** `configuracoes` novas da etapa, ou a recusa. Vincular é cadastro: nada é carregado nem conferido na mesa. */
  function configuracoesAlteradas(banco, documento, acao, atuais, { posicao, mesa, tipo, show, nome }) {
    const existente = atuais.find((item) => item.posicao === posicao);
    if (acao === "desvincular_configuracao") {
      return existente ? { valor: atuais.filter((item) => item !== existente) } : { motivo: "configuracao_nao_encontrada" };
    }
    if (!mesaAtiva(banco, documento, mesa)) return { motivo: "mesa_nao_encontrada_ou_inativa" };
    if (existente) {
      const igual = existente.mesa === mesa && existente.tipo === tipo && existente.show === show
        && existente.nome === nome;
      return igual ? { valor: atuais } : { motivo: "posicao_ocupada" };
    }
    return { valor: configuracoesOrdenadas([...atuais, { posicao, mesa, tipo, show, nome }]) };
  }

  /** Perfis e configurações da etapa; a passagem de som só fica gravada enquanto tiver algo próprio. */
  function alterarProprios(banco, documento, alvo, acao, pedido) {
    const { evento, id } = pedido;
    const { revisao } = alvo;
    const gravada = buscar(alvo.etapas, id);
    const etapa = gravada ?? (id === ID_ETAPA_PASSAGEM ? { id, evento, nome: NOME_ETAPA_PASSAGEM } : undefined);
    if (!etapa) return recusar("etapa_nao_encontrada");
    const campo = acao.endsWith("perfil") ? "perfis" : "configuracoes";
    const atuais = etapa[campo] ?? [];
    const { valor, motivo } = campo === "perfis"
      ? perfisAlterados(banco, acao, atuais, pedido) : configuracoesAlteradas(banco, documento, acao, atuais, pedido);
    if (motivo) return recusar(motivo);
    if (valor === atuais) return { estado: "inalterada", etapa: etapaComAcesso(evento, etapa), revisao };
    const nova = { ...etapa, [campo]: valor };
    if (!valor.length) delete nova[campo];
    const semNadaProprio = id === ID_ETAPA_PASSAGEM && !nova.perfis && !nova.configuracoes;
    alvo.etapas = [...alvo.etapas.filter((item) => item.id !== id), ...(semNadaProprio ? [] : [nova])];
    revisao.contador = incrementar(revisao.contador);
    return { estado: "alterada", etapa: etapaComAcesso(evento, nova), revisao };
  }

  function alterarEtapa(banco, documento, acao, pedido) {
    const { evento, id, nome, acesso, encarnacao, revisao: contador } = pedido;
    const alvo = buscar(banco.eventos, evento);
    if (!alvo) return recusar("evento_nao_encontrado");
    const { revisao } = alvo;
    if (encarnacao !== revisao.encarnacao || contador !== revisao.contador) return recusar("conflito_revisao");
    const fixa = recusaNaPassagem(acao, { id, acesso });
    if (fixa) return recusar(fixa);
    if (/_(perfil|configuracao)$/.test(acao)) return alterarProprios(banco, documento, alvo, acao, pedido);
    const etapa = buscar(alvo.etapas, id);
    const publica = (item) => etapaComAcesso(evento, item);
    if (acao === "definir_acesso" && id === ID_ETAPA_PASSAGEM) {
      return { estado: "inalterada", etapa: publica(etapa ?? buscar(etapasDoEvento(evento, []), id)), revisao };
    }
    if (acao === "criar" && etapa) return recusar("etapa_ja_existe");
    if (acao !== "criar" && !etapa) return recusar("etapa_nao_encontrada");
    if ((acao === "renomear" && etapa.nome === nome) || (acao === "definir_acesso" && etapa.acesso === acesso)) {
      return { estado: "inalterada", etapa: publica(etapa), revisao };
    }
    let alterada = etapa;
    if (acao === "criar") alterada = acrescentar(alvo.etapas, { id, evento, nome, acesso });
    else if (acao === "renomear") etapa.nome = nome;
    else if (acao === "definir_acesso") etapa.acesso = acesso;
    else if (acao === "excluir") {
      if (calendario.eventoAtual(banco) === evento && idDaAtual(banco) === id) return recusar("etapa_atual_em_uso");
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
    executar(acao, pedido, autorizar) {
      if (!pedidoDeEtapaValido(acao, pedido)) return recusar("dados_invalidos");
      const leitura = ["listar", "consultar", "atual"].includes(acao);
      return (leitura ? ler : alterar)((banco, documento) => {
        if (!autorizar()) return recusar("acesso_negado");
        if (leitura) return consultarEtapas(banco, acao, pedido);
        return acao === "trocar" ? trocarEtapa(banco, pedido) : alterarEtapa(banco, documento, acao, pedido);
      });
    },
  };

  return { eventos, etapas };
}
