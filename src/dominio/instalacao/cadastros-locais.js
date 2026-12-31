import { entradaUsbMesaValida } from "../voz/entrada-usb-mesa.js";
import { validarRegra } from "../acesso/regras-acl.js";
import { criarPapel } from "../pessoas/papel.js";
import { criarPessoa } from "../pessoas/pessoa.js";
import { criarEquipe } from "../pessoas/equipe.js";
import { exigirNomeEventoUnico } from "../eventos/nome-evento.js";
import { criarParticipanteEvento } from "../eventos/participante-evento.js";
import { substituirUsosEquipamentoEvento } from "../eventos/uso-equipamento-evento.js";
import { configuracaoDeEtapaValida } from "../eventos/etapa.js";
import { ID_EVENTO_PADRAO, NOME_EVENTO_PADRAO, temConteudo } from "../eventos/evento-padrao.js";
import { dataHoraLocalValida } from "../eventos/ocorrencia.js";
import { entradasAdministrativasValidas, vinculosComputadorValidos } from "../voz/vinculo-entrada-computador.js";
import { consentimentoValido, escolhasValidas } from "../analise/escolhas-registro-voz.js";
import { servicoVozValido } from "../voz/configuracao-servico-voz.js";
import { palavraValida } from "../voz/palavra-de-aviso.js";
import { limiteValido } from "./limite-evento.js";
import { normalizarRotasPatch } from "../mesa/patch-mesa.js";
import { ehEquipamentoMesa, validarParametrosConexaoMesa } from "./conexao-mesa.js";

const FORMATO = "soundcraft.cadastros_locais.v1";
const natural = (numero) => Number.isSafeInteger(numero) && numero >= 0;
const positivo = (numero) => natural(numero) && numero > 0;
const texto = (valor) => typeof valor === "string" && valor.trim() !== "";

export function criarCadastrosLocais() {
  return {
    formato: FORMATO, pessoas: [], papeis: [], equipes: [], eventos: [],
    pessoasInativas: [], equipamentosInativos: [], ultimoEvento: null, ultimaEncarnacao: 0,
    acl: { revisao: 0, regras: [] }, conexoesMesa: [], patchesMesa: [],
  };
}

function ids(lista, chave = "id") {
  if (!Array.isArray(lista)) throw new TypeError("coleção inválida");
  const valores = lista.map((item) => item?.[chave]);
  const conjunto = new Set(valores);
  if (!valores.every(texto) || conjunto.size !== valores.length) throw new TypeError("identificador inválido");
  return conjunto;
}

function referencias(valores, indice) {
  if (!Array.isArray(valores) || !valores.every((id) => indice.has(id))) throw new ReferenceError("referência inválida");
}

/** Evento gravado antes do nome segue válido; nome presente precisa ser válido e único. */
function conferirNomes(eventos) {
  const definidos = eventos.filter(({ id }) => id !== ID_EVENTO_PADRAO);
  definidos.forEach((evento, indice) => {
    if (evento.nome !== undefined) exigirNomeEventoUnico(evento.nome, definidos.slice(0, indice));
  });
}

/** Cada item é de um papel ou de uma pessoa, um por alvo, e o perfil difere do papel que troca. */
function perfisValidos(perfis = [], papeis, pessoas) {
  const alvos = new Set();
  for (const { papel, pessoa, perfil } of perfis) {
    if ((papel === undefined) === (pessoa === undefined) || papel === perfil) return false;
    referencias(papel === undefined ? [perfil] : [papel, perfil], papeis);
    if (pessoa !== undefined) referencias([pessoa], pessoas);
    alvos.add(JSON.stringify([papel ?? null, pessoa ?? null]));
  }
  return alvos.size === perfis.length;
}

function configuracoesValidas(configuracoes = [], equipamentos) {
  referencias([...new Set(configuracoes.map(({ mesa }) => mesa))], equipamentos);
  return configuracoes.every(configuracaoDeEtapaValida)
    && new Set(configuracoes.map(({ posicao }) => posicao)).size === configuracoes.length;
}

function eventoValido(evento, banco, pessoas, papeis, equipamentos) {
  const { id, revisao, participantes, etapas, usosEquipamento } = evento;
  if (!positivo(revisao?.encarnacao) || revisao.encarnacao > banco.ultimaEncarnacao || !natural(revisao.contador)) return false;
  if (id === ID_EVENTO_PADRAO && (evento.nome !== NOME_EVENTO_PADRAO || !temConteudo(evento))) return false;
  const idsParticipantes = ids(participantes);
  for (const dados of participantes) {
    const participante = criarParticipanteEvento(dados);
    referencias([participante.pessoa], pessoas);
    referencias(participante.papeis, papeis);
    if (participante.evento !== id || (dados.retornoDigital !== undefined && !positivo(dados.retornoDigital))) return false;
  }
  ids(etapas);
  if (!etapas.every((etapa) => etapa.evento === id && texto(etapa.nome)
    && perfisValidos(etapa.perfis, papeis, pessoas) && configuracoesValidas(etapa.configuracoes, equipamentos))) return false;
  for (const uso of substituirUsosEquipamentoEvento(id, usosEquipamento)) {
    referencias([uso.equipamento], equipamentos);
    if (uso.participante !== undefined) referencias([uso.participante], idsParticipantes);
  }
  return usosEquipamento.every(({ canal }) => canal === undefined || positivo(canal));
}

const instante = (valor) => texto(valor) && valor.endsWith("Z") && Number.isFinite(Date.parse(valor));

const estadoObservado = ({ origem, evento } = {}) => ["padrao", "ocorrencia", "manual"].includes(origem)
  && (origem === "padrao" ? evento === undefined : texto(evento));

/** Trocas pendentes podem citar evento já excluído: não há referência a conferir. */
function trocasValidas(trocas) {
  if (trocas === undefined) return true;
  const { observado, pendentes } = trocas;
  return estadoObservado(observado) && instante(observado.em) && ids(pendentes).size === pendentes.length
    && pendentes.every(({ anterior, novo, causa, efetivo_em, percebido_em }) => estadoObservado(anterior)
      && estadoObservado(novo) && texto(causa) && instante(efetivo_em) && instante(percebido_em));
}

/** Campos do calendário são opcionais: documento anterior segue válido. */
function calendarioValido(banco, eventos) {
  const { ocorrencias = [], selecaoEvento, sessaoServico, etapaAtual, limiteInatividadeEventoSemData: limite } = banco;
  ids(ocorrencias);
  const ocorrenciaValida = ({ evento, inicio, fim, vigenteDesde, encerradaEm, revisao }) => eventos.has(evento)
    && dataHoraLocalValida(inicio) && dataHoraLocalValida(fim) && inicio < fim && instante(vigenteDesde)
    && (encerradaEm === undefined || instante(encerradaEm)) && positivo(revisao);
  return ocorrencias.every(ocorrenciaValida)
    && (!selecaoEvento || (eventos.has(selecaoEvento.evento) && instante(selecaoEvento.selecionadoEm)
      && instante(selecaoEvento.ultimoPedidoEm)
      && (selecaoEvento.ocorrencia === undefined || texto(selecaoEvento.ocorrencia))))
    && (!sessaoServico || instante(sessaoServico.iniciadaEm))
    && (!etapaAtual || (texto(etapaAtual.etapa) && instante(etapaAtual.desde)
      && (eventos.has(etapaAtual.evento) || (etapaAtual.evento === ID_EVENTO_PADRAO
        && banco.eventos.some(({ id, etapas }) => id === ID_EVENTO_PADRAO && etapas.some(({ id }) => id === etapaAtual.etapa))))))
    && trocasValidas(banco.trocasEvento)
    && (limite === undefined || (limiteValido(limite?.horas) && positivo(limite.revisao)));
}

/** Campos opcionais: documento anterior segue válido. */
function entradasComputadorValidas({ vinculosEntradaComputador = [], revisaoEntradasComputador = 0, entradaUsbMesa }, pessoas, equipamentos) {
  if (entradaUsbMesa !== undefined && (!entradaUsbMesaValida(entradaUsbMesa)
    || !ehEquipamentoMesa(equipamentos.get(entradaUsbMesa.mesa)))) return false;
  return natural(revisaoEntradasComputador) && vinculosComputadorValidos(vinculosEntradaComputador)
    && vinculosEntradaComputador.every(({ pessoa }) => pessoas.has(pessoa));
}

/** Campo opcional: documento anterior segue válido, com os padrões. */
function registroVozValido({ registroVoz }, pessoas) {
  if (registroVoz === undefined) return true;
  const { escolhas, consentimentos = [] } = registroVoz;
  return (escolhas === undefined || escolhasValidas(escolhas)) && consentimentos.every(consentimentoValido)
    && new Set(consentimentos.map(({ pessoa }) => pessoa)).size === consentimentos.length
    && consentimentos.every(({ pessoa }) => pessoas.has(pessoa));
}

const palavraDeAvisoValida = ({ palavraDeAviso: aviso }) => aviso === undefined
  || (palavraValida(aviso?.texto) && positivo(aviso.revisao) && (aviso.fim === undefined || palavraValida(aviso.fim)));

export function cadastrosLocaisInvalidos(banco, equipamentos) {
  if (banco === undefined) return false;
  try {
    if (banco?.formato !== FORMATO || !natural(banco.ultimaEncarnacao) || !natural(banco.acl?.revisao)) return true;
    if (banco.revisaoOrigemEvento !== undefined && !natural(banco.revisaoOrigemEvento)) return true;
    const pessoas = ids(banco.pessoas);
    const papeis = ids(banco.papeis);
    const eventos = ids(banco.eventos);
    const revisao = banco.revisaoEventoPadrao;
    if (revisao !== undefined && (eventos.has(ID_EVENTO_PADRAO) || !positivo(revisao?.encarnacao)
      || revisao.encarnacao > banco.ultimaEncarnacao || !positivo(revisao.contador)
      || banco.eventos.some((evento) => evento.revisao.encarnacao === revisao.encarnacao))) return true;
    eventos.delete(ID_EVENTO_PADRAO);
    conferirNomes(banco.eventos);
    if (banco.ultimoEvento !== null && !eventos.has(banco.ultimoEvento)) return true;
    if (!calendarioValido(banco, eventos) || !entradasComputadorValidas(banco, pessoas, equipamentos)) return true;
    if (!palavraDeAvisoValida(banco)) return true;
    if (!registroVozValido(banco, pessoas)) return true;
    if (banco.servicoVoz !== undefined && !servicoVozValido(banco.servicoVoz)) return true;
    referencias(banco.pessoasInativas, pessoas);
    referencias(banco.equipamentosInativos, equipamentos);
    banco.papeis.forEach(criarPapel);
    for (const dados of banco.pessoas) {
      const pessoa = criarPessoa(dados);
      referencias(pessoa.papeis, papeis);
      referencias(pessoa.equipamentos, equipamentos);
    }
    ids(banco.equipes);
    for (const dados of banco.equipes) {
      for (const integrante of criarEquipe(dados).integrantes) {
        referencias([integrante.pessoa], pessoas);
        referencias(integrante.papeis, papeis);
      }
    }
    if (!banco.eventos.every((evento) => eventoValido(evento, banco, pessoas, papeis, equipamentos))
      || new Set(banco.eventos.map(({ revisao }) => revisao.encarnacao)).size !== banco.eventos.length) return true;

    if (banco.acl.inicializada !== undefined && banco.acl.inicializada !== true) return true;
    if (Object.hasOwn(banco.acl, "politicaEntradaPadrao") && banco.acl.politicaEntradaPadrao !== null
      && (!texto(banco.acl.politicaEntradaPadrao) || banco.acl.politicaEntradaPadrao.trim() !== banco.acl.politicaEntradaPadrao)) return true;
    if (banco.acl.entradasAdministrativas !== undefined && !entradasAdministrativasValidas(banco.acl.entradasAdministrativas)) return true;
    const regras = banco.acl.regras.map((regra) => JSON.stringify(validarRegra(regra)));
    if (new Set(regras).size !== regras.length) return true;
    referencias([...ids(banco.conexoesMesa, "mesa"), ...ids(banco.patchesMesa, "mesa")], equipamentos);
    if (banco.conexoesMesa.some((conexao) => validarParametrosConexaoMesa(conexao).revisao === 0)) return true;
    for (const patch of banco.patchesMesa) {
      if (!positivo(patch.revisao)) return true;
      normalizarRotasPatch(patch.rotas);
    }
    return false;
  } catch {
    return true;
  }
}
