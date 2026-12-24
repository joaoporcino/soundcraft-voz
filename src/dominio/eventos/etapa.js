/**
 * Etapa do evento (etapa.md#etapa-inicial-e-acesso). Todo evento tem a passagem de som, que não é gravada
 * enquanto não tiver nada próprio: evento anterior vale como em passagem de som sem ser reescrito. A etapa não
 * concede nem restringe: diz qual perfil vale, e o que cada perfil pode fica só na ACL.
 */
import { copiaDoPerfil, perfisAlterados } from "./perfil-da-etapa.js";
import { trocasAutomaticas } from "./troca-evento.js";
import { ID_EVENTO_PADRAO } from "./evento-padrao.js";
import { resolverEventoAtual } from "./resolver-evento-atual.js";

export const ID_ETAPA_PASSAGEM = "passagem-de-som";
export const NOME_ETAPA_PASSAGEM = "Passagem de som";
/** Preset fica fora: o fork não carrega um preset identificado (soundcraft-ui.md, UI-V049). */
export const TIPOS_CONFIGURACAO = Object.freeze(["cue", "snapshot"]);

const EFEITOS = Object.freeze({
  participacao: "Nesta etapa valem os perfis da participação de cada pessoa no evento.",
  indicados: "Nesta etapa, quem tem perfil indicado vale pelo perfil; os demais, pelos da participação.",
});

/** Só os campos do contrato: o `acesso` de um cadastro anterior é ignorado. */
export function etapaPublica(evento, { id, nome, perfis, configuracoes }) {
  return {
    id, evento, nome,
    ...(perfis?.length ? { perfis: perfis.map(copiaDoPerfil) } : {}),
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

/** A etapa com a coleção nova, sem o `acesso` antigo; `gravar` é vazio na passagem de som sem nada próprio. */
function comColecao(etapa, campo, valor) {
  const nova = { ...etapa, [campo]: valor };
  delete nova.acesso;
  if (!valor.length) delete nova[campo];
  const semNadaProprio = nova.id === ID_ETAPA_PASSAGEM && !nova.perfis && !nova.configuracoes;
  return { alterada: true, etapa: nova, gravar: semNadaProprio ? undefined : nova };
}

/** As etapas gravadas sem os perfis próprios da pessoa, que saiu da escala do evento. */
export function etapasSemPessoa(etapas, pessoa) {
  return etapas.flatMap((etapa) => {
    if (!etapa.perfis?.some((item) => item.pessoa === pessoa)) return [etapa];
    const { gravar } = comColecao(etapa, "perfis", etapa.perfis.filter((item) => item.pessoa !== pessoa));
    return gravar ? [gravar] : [];
  });
}

/**
 * Transição dos perfis ou das configurações de uma etapa. `gravada` é o que o armazenamento tem, se tiver.
 * Devolve `motivo` na recusa ou `etapa` como fica; com `alterada`, `gravar` é o que passa a ser gravado, e a
 * passagem de som sem nada próprio deixa de ser.
 */
export function transicaoDosProprios(acao, gravada, pedido, contexto = {}) {
  const { evento, id } = pedido;
  const etapa = gravada ?? (id === ID_ETAPA_PASSAGEM ? { id, evento, nome: NOME_ETAPA_PASSAGEM } : undefined);
  if (!etapa) return { motivo: "etapa_nao_encontrada" };
  const campo = acao.endsWith("perfil") ? "perfis" : "configuracoes";
  const atuais = etapa[campo] ?? [];
  const { valor, motivo, permissao } = campo === "perfis"
    ? perfisAlterados(acao, atuais, pedido, contexto)
    : configuracoesAlteradas(acao, atuais, pedido, contexto.mesaAtiva === true);
  if (motivo) return { motivo, ...(permissao && { permissao }) };
  return valor === atuais ? { alterada: false, etapa } : comColecao(etapa, campo, valor);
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

/** Etapas gravadas mais a passagem de som, ordenadas por ID. */
export function etapasDoEvento(evento, gravadas) {
  const todas = gravadas.some(({ id }) => id === ID_ETAPA_PASSAGEM)
    ? gravadas : [...gravadas, { id: ID_ETAPA_PASSAGEM, nome: NOME_ETAPA_PASSAGEM }];
  return todas.map((etapa) => etapaPublica(evento, etapa)).sort((a, b) => (a.id < b.id ? -1 : Number(a.id > b.id)));
}

export const efeitoDaEtapa = ({ perfis }) => (perfis?.length ? EFEITOS.indicados : EFEITOS.participacao);

const textoExato = (valor) => typeof valor === "string" && valor.trim() !== "" && valor.trim() === valor;

/** Forma do pedido de cada ação de etapa, igual nos dois armazenamentos. */
export function pedidoDeEtapaValido(acao, pedido) {
  const { evento, id, nome, papel, pessoa, perfil, posicao } = pedido;
  const eventoOpcional = acao === "atual" || acao === "trocar";
  return (textoExato(evento) || (eventoOpcional && evento === undefined))
    && (acao === "listar" || acao === "atual" || textoExato(id))
    && (!["criar", "renomear"].includes(acao) || textoExato(nome))
    && (!["definir_perfil", "remover_perfil"].includes(acao)
      || ((papel === undefined) !== (pessoa === undefined) && textoExato(papel ?? pessoa)))
    && (acao !== "definir_perfil" || textoExato(perfil))
    && (acao !== "vincular_configuracao" || configuracaoDeEtapaValida(pedido))
    && (acao !== "desvincular_configuracao" || (Number.isSafeInteger(posicao) && posicao > 0));
}

/** Motivo para não criar, renomear ou excluir a passagem de som, ou `undefined`. */
export function recusaNaPassagem(acao, { id }) {
  if (id !== ID_ETAPA_PASSAGEM) return undefined;
  if (acao === "criar") return "etapa_ja_existe";
  return acao === "renomear" || acao === "excluir" ? "etapa_inicial_fixa" : undefined;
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
