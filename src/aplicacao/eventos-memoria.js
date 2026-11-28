import { criarParticipanteEvento } from '../dominio/eventos/participante-evento.js';
import {
  criarUsoColetivoEquipamentoEvento,
  criarUsoIndividualEquipamentoEvento,
  substituirUsosEquipamentoEvento,
} from '../dominio/eventos/uso-equipamento-evento.js';

function objeto(valor, nome) {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) {
    throw new TypeError(`${nome} deve ser objeto`);
  }
  return valor;
}

function texto(valor, nome) {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new TypeError(`${nome} deve ser texto não vazio`);
  }
  return valor;
}

function chaves(valor, permitidas, nome) {
  objeto(valor, nome);
  if (Object.keys(valor).some((chave) => !permitidas.includes(chave))) {
    throw new TypeError(`${nome} contém campo não permitido`);
  }
}

function ids(valores, nome) {
  if (!Array.isArray(valores)) throw new TypeError(`${nome} deve ser lista`);
  const conjunto = new Set();
  for (const valor of valores) {
    const id = texto(valor, nome);
    if (conjunto.has(id)) throw new RangeError(`${nome} contém ID duplicado`);
    conjunto.add(id);
  }
  return conjunto;
}

function copiar(valor) {
  return structuredClone(valor);
}

function validarReferencia(conjunto, id, tipo) {
  if (!conjunto.has(id)) throw new ReferenceError(`${tipo} não encontrada nas referências em memória: ${id}`);
}

export class RepositorioEventosMemoria {
  #eventos = new Map();

  #referencias;

  constructor(referencias = {}) {
    chaves(referencias, ['pessoas', 'equipes', 'papeis', 'equipamentos'], 'referências');
    this.#referencias = {
      pessoas: ids(referencias.pessoas ?? [], 'pessoas semeadas'),
      equipes: ids(referencias.equipes ?? [], 'equipes semeadas'),
      papeis: ids(referencias.papeis ?? [], 'papéis semeados'),
      equipamentos: ids(referencias.equipamentos ?? [], 'equipamentos semeados'),
    };
  }

  criarEvento(dados) {
    chaves(dados, ['id', 'codigo', 'nome', 'equipe', 'participantes', 'usosEquipamento'], 'dados do evento');
    const id = texto(dados.id, 'id do evento');
    const codigo = texto(dados.codigo, 'codigo do evento');
    const nome = texto(dados.nome, 'nome do evento');
    if (this.#eventos.has(id)) throw new RangeError('ID de evento já cadastrado');

    let equipe;
    if (Object.hasOwn(dados, 'equipe')) {
      equipe = texto(dados.equipe, 'id da equipe');
      validarReferencia(this.#referencias.equipes, equipe, 'equipe');
    }

    if (!Array.isArray(dados.participantes)) throw new TypeError('participantes deve ser lista');
    const participantes = dados.participantes.map((entrada) => {
      chaves(entrada, ['id', 'pessoa', 'papeis'], 'dados do participante');
      const participante = criarParticipanteEvento({
        id: entrada.id,
        evento: id,
        pessoa: entrada.pessoa,
        ...(Object.hasOwn(entrada, 'papeis') ? { papeis: entrada.papeis } : {}),
      });
      validarReferencia(this.#referencias.pessoas, participante.pessoa, 'pessoa');
      for (const papel of participante.papeis) validarReferencia(this.#referencias.papeis, papel, 'papel');
      return participante;
    });
    const idsParticipantes = new Set();
    for (const participante of participantes) {
      if (idsParticipantes.has(participante.id)) throw new RangeError('ID de participante repetido no evento');
      idsParticipantes.add(participante.id);
    }

    if (!Array.isArray(dados.usosEquipamento)) throw new TypeError('usosEquipamento deve ser lista');
    const usosEquipamento = dados.usosEquipamento.map((entrada) => {
      chaves(entrada, ['id', 'equipamento', 'participante'], 'dados do uso');
      const equipamento = texto(entrada.equipamento, 'id do equipamento');
      validarReferencia(this.#referencias.equipamentos, equipamento, 'equipamento');
      let uso;
      if (Object.hasOwn(entrada, 'participante')) {
        const participanteId = texto(entrada.participante, 'id do participante');
        if (!idsParticipantes.has(participanteId)) {
          throw new ReferenceError(`participante não incluído neste evento: ${participanteId}`);
        }
        const participante = participantes.find((item) => item.id === participanteId);
        uso = criarUsoIndividualEquipamentoEvento({
          id: entrada.id,
          evento: id,
          equipamento,
          participante,
        });
      } else {
        uso = criarUsoColetivoEquipamentoEvento({ id: entrada.id, evento: id, equipamento });
      }
      return uso;
    });
    const usosValidados = substituirUsosEquipamentoEvento(id, usosEquipamento);
    const evento = {
      id,
      codigo,
      nome,
      ...(equipe === undefined ? {} : { equipe }),
      participantes,
      usosEquipamento: usosValidados,
    };
    this.#eventos.set(id, evento);
    return copiar(evento);
  }

  consultarEvento(eventoId) {
    const id = texto(eventoId, 'id do evento');
    const evento = this.#eventos.get(id);
    return evento === undefined ? undefined : copiar(evento);
  }
}
