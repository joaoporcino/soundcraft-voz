/**
 * Etapa do evento (etapa.md#etapa-inicial-e-acesso). Todo evento tem a passagem de som, sempre liberada, que
 * não é gravada enquanto não tiver nada próprio: evento anterior vale como em passagem de som sem ser
 * reescrito. A etapa não concede nada: diz qual perfil vale, e as concessões continuam só na ACL.
 */
import { ID_PAPEL_ADMINISTRADOR } from "../acesso/perfis.js";
import { trocasAutomaticas } from "./troca-evento.js";
import { ID_EVENTO_PADRAO } from "./evento-padrao.js";
import { resolverEventoAtual } from "./resolver-evento-atual.js";

export const ID_ETAPA_PASSAGEM = "passagem-de-som";
export const NOME_ETAPA_PASSAGEM = "Passagem de som";
export const ACESSOS_ETAPA = Object.freeze(["liberado", "restrito"]);
/** Preset fica fora: o fork não carrega um preset identificado (soundcraft-ui.md, UI-V049). */
export const TIPOS_CONFIGURACAO = Object.freeze(["cue", "snapshot"]);

const EFEITOS = Object.freeze({
  liberado: "Etapa liberada: cada pessoa comanda o que a concessão dela permite.",
  restrito: "Etapa restrita: pela voz, só o operador de mesa envia comandos. O terminal não é limitado pela etapa.",
});

/** Etapa gravada sem acesso vale como restrita: não há padrão presumido para liberar. */
export function etapaComAcesso(evento, { id, nome, acesso, perfis, configuracoes }) {
  const liberada = id === ID_ETAPA_PASSAGEM || acesso === "liberado";
  return {
    id, evento, nome, acesso: liberada ? "liberado" : "restrito",
    ...(perfis?.length ? { perfis: perfis.map((item) => ({ papel: item.papel, perfil: item.perfil })) } : {}),
    ...(configuracoes?.length ? { configuracoes: configuracoesOrdenadas(configuracoes) } : {}),
  };
}

/** Configurações da mesa da etapa, na ordem das posições (PU-08). */
export function configuracoesOrdenadas(configuracoes) {
  return configuracoes.map(({ posicao, mesa, tipo, show, nome }) => ({ posicao, mesa, tipo, show, nome }))
    .sort((a, b) => a.posicao - b.posicao);
}

export function configuracaoDeEtapaValida({ posicao, mesa, tipo, show, nome } = {}) {
  return Number.isSafeInteger(posicao) && posicao > 0 && TIPOS_CONFIGURACAO.includes(tipo)
    && [mesa, show, nome].every(textoExato);
}

/** Motivo para a etapa não poder dizer que `papel` vale como `perfil`, ou `undefined`. */
export function recusaDoPerfil({ papel, perfil }) {
  if (papel === ID_PAPEL_ADMINISTRADOR || perfil === ID_PAPEL_ADMINISTRADOR) return "privilegio_protegido";
  return papel === perfil ? "perfil_igual_ao_papel" : undefined;
}

/** Perfis da etapa depois de acrescentar ou retirar o de um papel, em ordem de papel. */
function perfisOrdenados(perfis) {
  return [...perfis].sort((a, b) => (a.papel < b.papel ? -1 : Number(a.papel > b.papel)));
}

/** Perfis novos da etapa em `valor`, ou o motivo da recusa. */
function perfisAlterados(acao, atuais, { papel, perfil }, papeisExistem) {
  const existente = atuais.find((item) => item.papel === papel);
  if (acao === "remover_perfil") {
    return existente ? { valor: atuais.filter((item) => item !== existente) } : { motivo: "perfil_nao_encontrado" };
  }
  const motivo = recusaDoPerfil({ papel, perfil });
  if (motivo) return { motivo };
  if (!papeisExistem) return { motivo: "papel_nao_encontrado" };
  if (existente?.perfil === perfil) return { valor: atuais };
  if (existente) return { valor: atuais.map((item) => item === existente ? { papel, perfil } : item) };
  return { valor: perfisOrdenados([...atuais, { papel, perfil }]) };
}

/** Configurações novas da etapa em `valor`, ou o motivo. Vincular é cadastro: nada é carregado na mesa. */
function configuracoesAlteradas(acao, atuais, { posicao, mesa, tipo, show, nome }, mesaAtiva) {
  const existente = atuais.find((item) => item.posicao === posicao);
  if (acao === "desvincular_configuracao") {
    return existente ? { valor: atuais.filter((item) => item !== existente) } : { motivo: "configuracao_nao_encontrada" };
  }
  if (!mesaAtiva) return { motivo: "mesa_nao_encontrada_ou_inativa" };
  if (existente) {
    const igual = existente.mesa === mesa && existente.tipo === tipo && existente.show === show
      && existente.nome === nome;
    return igual ? { valor: atuais } : { motivo: "posicao_ocupada" };
  }
  return { valor: configuracoesOrdenadas([...atuais, { posicao, mesa, tipo, show, nome }]) };
}

/**
 * Transição dos perfis ou das configurações de uma etapa. `gravada` é o que o armazenamento tem, se tiver.
 * Devolve `motivo` na recusa ou `etapa` como fica; com `alterada`, `gravar` é o que passa a ser gravado, e a
 * passagem de som sem nada próprio deixa de ser.
 */
export function transicaoDosProprios(acao, gravada, pedido, { papeisExistem = false, mesaAtiva = false } = {}) {
  const { evento, id } = pedido;
  const passagem = id === ID_ETAPA_PASSAGEM;
  const etapa = gravada ?? (passagem ? { id, evento, nome: NOME_ETAPA_PASSAGEM } : undefined);
  if (!etapa) return { motivo: "etapa_nao_encontrada" };
  const campo = acao.endsWith("perfil") ? "perfis" : "configuracoes";
  const atuais = etapa[campo] ?? [];
  const { valor, motivo } = campo === "perfis"
    ? perfisAlterados(acao, atuais, pedido, papeisExistem) : configuracoesAlteradas(acao, atuais, pedido, mesaAtiva);
  if (motivo) return { motivo };
  if (valor === atuais) return { alterada: false, etapa };
  const nova = { ...etapa, [campo]: valor };
  if (!valor.length) delete nova[campo];
  const semNadaProprio = passagem && !nova.perfis && !nova.configuracoes;
  return { alterada: true, etapa: nova, gravar: semNadaProprio ? undefined : nova };
}

/** Recusa de excluir etapa que ainda tem perfis ou configurações (PU-24), ou `undefined`. */
export function recusaDaExclusao({ perfis = [], configuracoes = [] }) {
  if (!perfis.length && !configuracoes.length) return undefined;
  return { motivo: "etapa_com_vinculos", perfis: perfis.length, configuracoes: configuracoes.length };
}

/** A troca só vale sobre as configurações que foram carregadas, na mesma ordem (PU-08). */
export function mesmasConfiguracoes(atuais = [], carregadas = []) {
  const chave = (lista) => JSON.stringify(configuracoesOrdenadas(lista));
  return chave(atuais) === chave(carregadas);
}

/**
 * Papéis que valem na etapa, a partir dos da participação. Com perfil indicado, o papel vale como o perfil;
 * sem ele, o próprio papel em etapa liberada ou para o operador de mesa, e nada em etapa restrita.
 */
export function papeisEfetivos(papeis, etapa, operador = false) {
  const trocas = new Map((etapa.perfis ?? []).map(({ papel, perfil }) => [papel, perfil]));
  const mantem = operador || etapa.acesso === "liberado";
  return [...new Set(papeis.flatMap((papel) => {
    if (trocas.has(papel)) return [trocas.get(papel)];
    return mantem ? [papel] : [];
  }))].sort();
}

/** Etapas gravadas mais a passagem de som, ordenadas por ID. */
export function etapasDoEvento(evento, gravadas) {
  const todas = gravadas.some(({ id }) => id === ID_ETAPA_PASSAGEM)
    ? gravadas : [...gravadas, { id: ID_ETAPA_PASSAGEM, nome: NOME_ETAPA_PASSAGEM }];
  return todas.map((etapa) => etapaComAcesso(evento, etapa)).sort((a, b) => (a.id < b.id ? -1 : Number(a.id > b.id)));
}

const EFEITO_DOS_PERFIS = " Nesta etapa, quem tem perfil indicado vale pelo perfil.";

const RESTRITA_COM_PERFIS = "Etapa restrita: pela voz, comandam o operador de mesa e quem tem perfil indicado, "
  + "que vale pelo perfil. O terminal não é limitado pela etapa.";

export function efeitoDaEtapa({ acesso, perfis }) {
  if (!perfis?.length) return EFEITOS[acesso];
  return acesso === "restrito" ? RESTRITA_COM_PERFIS : EFEITOS.liberado + EFEITO_DOS_PERFIS;
}

export const explicarRecusaDaEtapa = ({ nome, perfis }) => (perfis?.length
  ? `Na etapa atual (${nome}), o perfil que vale para você não permite isso. Nada foi alterado. `
    + `Peça ao operador ou aguarde a troca de etapa.`
  : `A etapa atual (${nome}) é restrita: agora só o operador de mesa envia comandos. `
    + `Nada foi alterado. Peça ao operador ou aguarde a troca para uma etapa liberada.`);

const textoExato = (valor) => typeof valor === "string" && valor.trim() !== "" && valor.trim() === valor;

/** Forma do pedido de cada ação de etapa, igual nos dois armazenamentos. */
export function pedidoDeEtapaValido(acao, pedido) {
  const { evento, id, nome, acesso, papel, perfil, posicao } = pedido;
  const eventoOpcional = acao === "atual" || acao === "trocar";
  return (textoExato(evento) || (eventoOpcional && evento === undefined))
    && (acao === "listar" || acao === "atual" || textoExato(id))
    && (!["criar", "renomear"].includes(acao) || textoExato(nome))
    && (!["criar", "definir_acesso"].includes(acao) || ACESSOS_ETAPA.includes(acesso))
    && (!["definir_perfil", "remover_perfil"].includes(acao) || textoExato(papel))
    && (acao !== "definir_perfil" || textoExato(perfil))
    && (acao !== "vincular_configuracao" || configuracaoDeEtapaValida(pedido))
    && (acao !== "desvincular_configuracao" || (Number.isSafeInteger(posicao) && posicao > 0));
}

/** Motivo para não criar, renomear, excluir ou restringir a passagem de som, ou `undefined`. */
export function recusaNaPassagem(acao, { id, acesso }) {
  if (id !== ID_ETAPA_PASSAGEM) return undefined;
  if (acao === "criar") return "etapa_ja_existe";
  if (acao === "renomear" || acao === "excluir") return "etapa_inicial_fixa";
  return acao === "definir_acesso" && acesso !== "liberado" ? "passagem_sempre_liberada" : undefined;
}

/**
 * A etapa trocada vale enquanto o evento dela segue atual desde a troca, sem intervalo em outro contexto.
 * `registro` é `{ evento, etapa, desde }` e `dados` são os do calendário.
 */
export function registroDaEtapaVigente(registro, dados, agora, fuso) {
  const atual = resolverEventoAtual(dados, agora, fuso);
  if (!registro || (atual.evento ?? ID_EVENTO_PADRAO) !== registro.evento) return undefined;
  const observado = registro.evento === ID_EVENTO_PADRAO
    ? { origem: "padrao", em: registro.desde } : { origem: "manual", evento: registro.evento, em: registro.desde };
  const interrompida = trocasAutomaticas(observado, dados, agora, fuso)
    .some(({ novo }) => (novo.evento ?? ID_EVENTO_PADRAO) !== registro.evento);
  return interrompida ? undefined : registro;
}
