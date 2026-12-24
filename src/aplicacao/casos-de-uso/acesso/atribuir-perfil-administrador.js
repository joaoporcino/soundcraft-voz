import { exigirPermissaoDoPerfil, ID_PAPEL_ADMINISTRADOR, PAPEL_ADMINISTRADOR } from "../../../dominio/acesso/perfis.js";

/** Cadastra o perfil se faltar e exige a pessoa ativa. */
export function prepararPerfilAdministrador({ pessoa }, { pessoas, podeAtribuirAdministrador }) {
  exigirPermissaoDoPerfil(ID_PAPEL_ADMINISTRADOR, podeAtribuirAdministrador);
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

/** Sem evento, altera o perfil habitual, válido no evento padrão. */
export function darPerfilAdministrador({ pessoa, evento }, portas) {
  prepararPerfilAdministrador({ pessoa }, portas);
  const { pessoas, eventos } = portas;
  if (evento === undefined) return { pessoa: pessoas.associarOpcaoPapel(pessoa, ID_PAPEL_ADMINISTRADOR) };
  const { id, papeis } = participacao(eventos, evento, pessoa);
  if (papeis.includes(ID_PAPEL_ADMINISTRADOR)) throw new RangeError("perfil_ja_atribuido");
  const alterado = eventos.adicionarPapelParticipante(evento, id, ID_PAPEL_ADMINISTRADOR);
  return { evento: alterado };
}

/** Retirar não exige pessoa ativa, porque só reduz acesso; o último administrador ativo do evento fica. */
export function retirarPerfilAdministrador({ pessoa, evento }, { pessoas, eventos, podeAtribuirAdministrador }) {
  exigirPermissaoDoPerfil(ID_PAPEL_ADMINISTRADOR, podeAtribuirAdministrador);
  if (!pessoas.consultarPessoa(pessoa)) throw new RangeError("pessoa_ausente_ou_inativa");
  if (evento === undefined) return { pessoa: pessoas.removerOpcaoPapel(pessoa, ID_PAPEL_ADMINISTRADOR) };
  const { id, papeis } = participacao(eventos, evento, pessoa);
  if (!papeis.includes(ID_PAPEL_ADMINISTRADOR)) throw new RangeError("perfil_nao_atribuido");
  return { evento: eventos.removerPapelParticipante(evento, id, ID_PAPEL_ADMINISTRADOR) };
}
