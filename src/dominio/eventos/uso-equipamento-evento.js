import { validarId, validarObjeto } from './validacao.js';
import { criarParticipanteEvento } from './participante-evento.js';

function validarUso(uso, eventoId) {
  const valor = validarObjeto(uso, 'uso de equipamento');
  const id = validarId(valor.id, 'id do uso');
  const evento = validarId(valor.evento, 'id do evento');
  const equipamento = validarId(valor.equipamento, 'id do equipamento');
  if (evento !== eventoId) throw new RangeError('uso pertence a outro evento');

  if (Object.hasOwn(valor, 'participante')) {
    const participante = validarId(valor.participante, 'id do participante');
    return { id, evento, equipamento, participante };
  }
  return { id, evento, equipamento };
}

export function criarUsoIndividualEquipamentoEvento(dados) {
  const valor = validarObjeto(dados, 'dados do uso individual');
  const evento = validarId(valor.evento, 'id do evento');
  const equipamento = validarId(valor.equipamento, 'id do equipamento');
  const participante = criarParticipanteEvento(valor.participante);
  if (participante.evento !== evento) {
    throw new RangeError('participante pertence a outro evento');
  }
  return {
    id: validarId(valor.id, 'id do uso'),
    evento,
    equipamento,
    participante: participante.id,
  };
}

export function criarUsoColetivoEquipamentoEvento(dados) {
  const valor = validarObjeto(dados, 'dados do uso coletivo');
  if (Object.hasOwn(valor, 'participante')) {
    throw new TypeError('uso coletivo não recebe participante');
  }
  return {
    id: validarId(valor.id, 'id do uso'),
    evento: validarId(valor.evento, 'id do evento'),
    equipamento: validarId(valor.equipamento, 'id do equipamento'),
  };
}

export function substituirUsosEquipamentoEvento(eventoId, usos) {
  const evento = validarId(eventoId, 'id do evento');
  if (!Array.isArray(usos)) throw new TypeError('usos deve ser lista');
  const ids = new Set();
  return usos.map((uso) => {
    const validado = validarUso(uso, evento);
    if (ids.has(validado.id)) throw new RangeError('id de uso repetido no evento');
    ids.add(validado.id);
    return validado;
  });
}

export function usosDoParticipante(eventoId, usos, participanteId) {
  const evento = validarId(eventoId, 'id do evento');
  const participante = validarId(participanteId, 'id do participante');
  return substituirUsosEquipamentoEvento(evento, usos)
    .filter((uso) => uso.participante === participante);
}
