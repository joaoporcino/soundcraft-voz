/**
 * O terminal local dá ou retira o perfil Administrador de uma pessoa. Contrato:
 * docs/especificacoes/aplicacao/casos/acesso/atribuir-perfil-administrador.md.
 */
import { ID_EVENTO_PADRAO } from "../../../dominio/eventos/evento-padrao.js";
import { ID_PAPEL_ADMINISTRADOR, PAPEL_ADMINISTRADOR } from "../../../dominio/acesso/perfis.js";
import { ehTerminalLocal } from "./identificar-terminal-local.js";

/** Recusa quem tenta atribuir ou retirar o papel reservado sem ser o terminal local. */
export function exigirTerminalParaPerfil(papel, terminal) {
  if (papel === ID_PAPEL_ADMINISTRADOR && !ehTerminalLocal(terminal)) throw new RangeError("privilegio_protegido");
}

/**
 * Cadastra o papel reservado se faltar e exige a pessoa ativa. Com `evento`, exige antes de qualquer escrita
 * a porta `semearPerfil(evento)`, que grava as concessões do papel nele.
 */
export function prepararPerfilAdministrador({ terminal, pessoa, evento }, { pessoas, semearPerfil }) {
  exigirTerminalParaPerfil(ID_PAPEL_ADMINISTRADOR, terminal);
  if (evento !== undefined && evento !== ID_EVENTO_PADRAO && typeof semearPerfil !== "function") throw new RangeError("perfil_indisponivel");
  if (pessoa !== undefined && !pessoas.listarPessoas().some(({ id }) => id === pessoa)) {
    throw new RangeError("pessoa_ausente_ou_inativa");
  }
  if (!pessoas.consultarPapel(ID_PAPEL_ADMINISTRADOR)) pessoas.cadastrarPapel({ ...PAPEL_ADMINISTRADOR });
}

function participacao(eventos, evento, pessoa) {
  const lido = eventos.consultarEvento(evento);
  if (!lido) throw new RangeError("evento_nao_encontrado");
  const encontradas = lido.participantes.filter((item) => item.pessoa === pessoa);
  if (!encontradas.length) throw new RangeError("pessoa_fora_do_evento");
  if (encontradas.length > 1) throw new RangeError("participacao_ambigua");
  return encontradas[0];
}

/** Sem `evento`, só o registro habitual, que não concede acesso. */
export function darPerfilAdministrador({ terminal, pessoa, evento }, portas) {
  prepararPerfilAdministrador({ terminal, pessoa, evento }, portas);
  const { pessoas, eventos, semearPerfil } = portas;
  if (evento === undefined) return { pessoa: pessoas.associarOpcaoPapel(pessoa, ID_PAPEL_ADMINISTRADOR) };
  const { id, papeis } = participacao(eventos, evento, pessoa);
  if (papeis.includes(ID_PAPEL_ADMINISTRADOR)) throw new RangeError("perfil_ja_atribuido");
  const alterado = eventos.adicionarPapelParticipante(evento, id, ID_PAPEL_ADMINISTRADOR);
  if (evento !== ID_EVENTO_PADRAO) semearPerfil(evento);
  return { evento: alterado };
}

/** Retirar não exige pessoa ativa, porque só reduz acesso; o último administrador ativo do evento fica. */
export function retirarPerfilAdministrador({ terminal, pessoa, evento }, { pessoas, eventos }) {
  exigirTerminalParaPerfil(ID_PAPEL_ADMINISTRADOR, terminal);
  if (!pessoas.consultarPessoa(pessoa)) throw new RangeError("pessoa_ausente_ou_inativa");
  if (evento === undefined) return { pessoa: pessoas.removerOpcaoPapel(pessoa, ID_PAPEL_ADMINISTRADOR) };
  const { id, papeis } = participacao(eventos, evento, pessoa);
  if (!papeis.includes(ID_PAPEL_ADMINISTRADOR)) throw new RangeError("perfil_nao_atribuido");
  return { evento: eventos.removerPapelParticipante(evento, id, ID_PAPEL_ADMINISTRADOR, { proteger: true }) };
}
