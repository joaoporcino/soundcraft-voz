import { idsOpcionais, validarId, validarIds, validarObjeto } from './validacao.js';

function validarParticipante(participante) {
  const valor = validarObjeto(participante, 'participante');
  return {
    id: validarId(valor.id, 'id do participante'),
    evento: validarId(valor.evento, 'id do evento'),
    pessoa: validarId(valor.pessoa, 'id da pessoa'),
    papeis: validarIds(valor.papeis, 'papeis'),
  };
}

export function criarParticipanteEvento(dados) {
  const valor = validarObjeto(dados, 'dados do participante');
  return validarParticipante({
    id: valor.id,
    evento: valor.evento,
    pessoa: valor.pessoa,
    papeis: idsOpcionais(valor, 'papeis'),
  });
}

export function temPapelNoEvento(participante, papelId) {
  const valor = validarParticipante(participante);
  const papel = validarId(papelId, 'id do papel');
  return valor.papeis.includes(papel);
}

export function adicionarPapelParticipante(participante, papelId) {
  const valor = validarParticipante(participante);
  const papel = validarId(papelId, 'id do papel');
  if (valor.papeis.includes(papel)) throw new RangeError('papel já atribuído no evento');
  return { ...valor, papeis: [...valor.papeis, papel] };
}

export function substituirPapeisParticipante(participante, papeis) {
  const valor = validarParticipante(participante);
  return { ...valor, papeis: validarIds(papeis, 'papeis') };
}
