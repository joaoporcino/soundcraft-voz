import { exigirPermissaoDoPerfil, ID_PAPEL_ADMINISTRADOR, PAPEL_ADMINISTRADOR } from "../../../dominio/acesso/perfis.js";

function exigirPessoaAtiva(pessoas, pessoa) {
  if (!pessoas.listarPessoas().some(({ id }) => id === pessoa)) throw new RangeError("pessoa_ausente_ou_inativa");
}

/** Cadastra o perfil se faltar e exige a pessoa ativa. */
export function prepararPerfilAdministrador({ pessoa }, { pessoas, podeAtribuirAdministrador }) {
  exigirPermissaoDoPerfil(ID_PAPEL_ADMINISTRADOR, podeAtribuirAdministrador);
  if (pessoa !== undefined) exigirPessoaAtiva(pessoas, pessoa);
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
export function darPerfil({ pessoa, papel, evento }, portas) {
  const { pessoas, eventos } = portas;
  if (papel === ID_PAPEL_ADMINISTRADOR) prepararPerfilAdministrador({ pessoa }, portas);
  if (evento === undefined) return { pessoa: pessoas.associarOpcaoPapel(pessoa, papel) };
  exigirPessoaAtiva(pessoas, pessoa);
  const { id, papeis } = participacao(eventos, evento, pessoa);
  if (papeis.includes(papel)) throw new RangeError("perfil_ja_atribuido");
  return { evento: eventos.adicionarPapelParticipante(evento, id, papel) };
}

/** Retirar não exige pessoa ativa, porque só reduz acesso; o último administrador ativo do evento fica. */
export function retirarPerfil({ pessoa, papel, evento }, { pessoas, eventos, podeAtribuirAdministrador }) {
  exigirPermissaoDoPerfil(papel, podeAtribuirAdministrador);
  if (!pessoas.consultarPessoa(pessoa)) throw new RangeError("pessoa_ausente_ou_inativa");
  if (evento === undefined) return { pessoa: pessoas.removerOpcaoPapel(pessoa, papel) };
  const { id, papeis } = participacao(eventos, evento, pessoa);
  if (!papeis.includes(papel)) throw new RangeError("perfil_nao_atribuido");
  return { evento: eventos.removerPapelParticipante(evento, id, papel) };
}
