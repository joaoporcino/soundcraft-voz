export const TODOS_OS_EVENTOS = 'todos-os-eventos';
export const ALCANCES = Object.freeze(['proprio_retorno', 'proprio_canal', 'qualquer']);

export function alcancesDoAlvo(campos) {
  const alcances = ['qualquer', 'fixo'];
  if (campos.includes('canal')) alcances.push('proprio_canal');
  if (campos.includes('saida') || campos.includes('destino')) alcances.push('proprio_retorno');
  return alcances;
}

export function permissaoCobre(concedida, pedida) {
  return concedida === pedida || (concedida === 'todas' && pedida !== 'atribuir_perfil_administrador');
}
