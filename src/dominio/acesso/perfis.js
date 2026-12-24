export const ID_PAPEL_ADMINISTRADOR = 'administrador';

/** Definição do papel reservado, cadastrada por quem atribui o perfil. */
export const PAPEL_ADMINISTRADOR = Object.freeze({
  id: ID_PAPEL_ADMINISTRADOR, codigo: ID_PAPEL_ADMINISTRADOR, nome: 'Administrador',
});

export const ATRIBUIR_PERFIL_ADMINISTRADOR = 'atribuir_perfil_administrador';

export function exigirPermissaoDoPerfil(papel, podeAtribuirAdministrador) {
  if (papel === ID_PAPEL_ADMINISTRADOR && podeAtribuirAdministrador?.() !== true) {
    throw new RangeError('acesso_negado', { cause: ATRIBUIR_PERFIL_ADMINISTRADOR });
  }
}
