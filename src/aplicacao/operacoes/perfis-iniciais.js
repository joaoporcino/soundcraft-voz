import { ID_PAPEL_ADMINISTRADOR, PAPEL_ADMINISTRADOR } from '../../dominio/acesso/perfis.js';

export { PAPEL_ADMINISTRADOR };
export const PAPEL_DIRIGENTE = Object.freeze({ id: 'dirigente', codigo: 'dirigente', nome: 'Dirigente' });

function texto(valor) {
  return typeof valor === 'string' && valor.trim() !== '';
}

/** Chamado apenas pela composição local do instalador após validar a identidade de recuperação. */
export function recuperarAdministradorDoEvento({ banco, evento, pessoa }) {
  if (!texto(evento) || !texto(pessoa)) throw new TypeError("evento e pessoa devem ser informados");
  if (!banco.pessoas.consultarPapel(ID_PAPEL_ADMINISTRADOR)) {
    banco.pessoas.cadastrarPapel({ ...PAPEL_ADMINISTRADOR });
  }
  return banco.eventos.restaurarPapelOperador(evento, pessoa, ID_PAPEL_ADMINISTRADOR);
}
