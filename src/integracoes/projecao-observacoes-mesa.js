import { criarRegistroGeracoes } from "./registro-geracoes.js";

const CAMPOS = new Set(["mute", "fader"]);

function textoNaoVazio(valor) {
  return typeof valor === "string" && valor.trim() !== "";
}

function campoProprio(objeto, nome) {
  const descriptor = Object.getOwnPropertyDescriptor(objeto, nome);
  return descriptor && Object.hasOwn(descriptor, 'value') ? descriptor.value : undefined;
}

function copiarAlvo(alvo) {
  if (alvo === null || typeof alvo !== 'object' || Array.isArray(alvo)
      || Reflect.ownKeys(alvo).length !== 2) return null;
  const mesa = campoProprio(alvo, 'mesa');
  const canal = campoProprio(alvo, 'canal');
  return textoNaoVazio(mesa) && textoNaoVazio(canal) ? { mesa, canal } : null;
}

function recebidoEmValido(recebidoEm) {
  return Number.isFinite(recebidoEm) && recebidoEm >= 0;
}

function chave(alvo, campo) {
  return JSON.stringify([alvo.mesa, alvo.canal, campo]);
}

function copiar(registro) {
  return {
    alvo: { ...registro.alvo },
    campo: registro.campo,
    situacao: registro.situacao,
    ...(Object.hasOwn(registro, "valor") ? { valor: registro.valor } : {}),
    ...(Object.hasOwn(registro, "unidade") ? { unidade: registro.unidade } : {}),
    ...(Object.hasOwn(registro, "geracao") ? { geracao: registro.geracao } : {}),
    ...(Object.hasOwn(registro, "recebidoEm") ? { recebidoEm: registro.recebidoEm } : {}),
  };
}

/** Projeta somente eventos de observação já tipados pelo chamador confiável. */
export function criarProjecaoObservacoesMesa(prefixoGeracoes) {
  let geracaoAtiva = null;
  const registrarGeracao = criarRegistroGeracoes(prefixoGeracoes);
  const observacoes = new Map();

  function invalidarGeracao(geracao) {
    for (const [id, registro] of observacoes) {
      if (registro.geracao === geracao && registro.situacao === "observado") {
        observacoes.set(id, { ...registro, situacao: "desatualizado" });
      }
    }
  }

  function registrar(campo, entrada) {
    try {
    if (entrada === null || typeof entrada !== "object" || Array.isArray(entrada)) return false;
    const geracao = campoProprio(entrada, 'geracao');
    const alvo = copiarAlvo(campoProprio(entrada, 'alvo'));
    const valor = campoProprio(entrada, 'valor');
    const recebidoEm = campoProprio(entrada, 'recebidoEm');
    const unidade = campoProprio(entrada, 'unidade');
    if (geracaoAtiva === null || geracao !== geracaoAtiva || !alvo || !recebidoEmValido(recebidoEm)) return false;
    if (campo === "mute" && typeof valor !== "boolean") return false;
    if (campo === "fader" && (!Number.isFinite(valor) || !textoNaoVazio(unidade))) return false;

    const registro = {
      alvo: { mesa: alvo.mesa, canal: alvo.canal },
      campo,
      situacao: "observado",
      valor,
      geracao,
      recebidoEm,
      ...(campo === "fader" ? { unidade } : {}),
    };
    observacoes.set(chave(alvo, campo), registro);
    return true;
    } catch { return false; }
  }

  return Object.freeze({
    abrirGeracao(geracao) {
      if (!textoNaoVazio(geracao)) throw new TypeError("geracao_invalida");
      if (!registrarGeracao(geracao)) throw new Error("geracao_reutilizada");
      if (geracaoAtiva !== null) invalidarGeracao(geracaoAtiva);
      geracaoAtiva = geracao;
      return geracao;
    },

    receberMute(entrada) {
      return registrar("mute", entrada);
    },

    receberFader(entrada) {
      return registrar("fader", entrada);
    },

    desconectar(geracao) {
      if (geracaoAtiva === null || geracao !== geracaoAtiva) return false;
      invalidarGeracao(geracao);
      geracaoAtiva = null;
      return true;
    },

    consultar(alvo, campo) {
      const destino = copiarAlvo(alvo);
      if (!destino || !CAMPOS.has(campo)) {
        throw new TypeError("consulta_invalida");
      }
      const registro = observacoes.get(chave(destino, campo));
      if (registro) return copiar(registro);
      return { alvo: destino, campo, situacao: "desconhecido" };
    },
  });
}
