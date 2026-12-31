/**
 * O que a voz guarda e de quem: escolhas da instalação e consentimento por pessoa.
 * Contrato: docs/especificacoes/aplicacao/avaliacao-comandos-voz.md#o-que-é-guardado-e-quem-escolhe.
 */
import { instanteUtc, inteiroPositivo, texto } from "./campos-registro.js";

export const CAMPOS_ESCOLHAS = Object.freeze(["resultado", "frase", "contexto", "acompanhar"]);
export const MODOS_CONSENTIMENTO = Object.freeze(["texto", "pedidos", "sessao"]);
export const MODOS_AUDIO = Object.freeze(["pedidos", "sessao"]);
export const MINUTOS_SESSAO = Object.freeze({ minimo: 1, maximo: 60 });

const booleano = (valor) => typeof valor === "boolean";
const chavesDe = (valor, permitidas) => valor !== null && typeof valor === "object" && !Array.isArray(valor)
  && Object.keys(valor).every((nome) => permitidas.includes(nome));

export const escolhasPadrao = () => ({ resultado: true, frase: false, contexto: false, acompanhar: true, revisao: 0 });

/** Documento salvo: só existe depois da primeira mudança, por isso com revisão positiva. */
export const escolhasValidas = (escolhas) => chavesDe(escolhas, [...CAMPOS_ESCOLHAS, "revisao"])
  && inteiroPositivo(escolhas.revisao) && CAMPOS_ESCOLHAS.every((nome) => booleano(escolhas[nome]));

/** Devolve as escolhas novas, ainda na revisão atual, ou o mesmo objeto quando nada muda. */
export function alterarEscolhas(atual, { revisao, ...valores }) {
  if (!Object.keys(valores).length || !chavesDe(valores, CAMPOS_ESCOLHAS) || !Object.values(valores).every(booleano)) {
    throw new RangeError("escolhas_invalidas");
  }
  if (revisao !== atual.revisao) throw new RangeError("conflito_revisao");
  return Object.entries(valores).some(([nome, valor]) => atual[nome] !== valor) ? { ...atual, ...valores } : atual;
}

const modosValidos = (modos) => Array.isArray(modos) && new Set(modos).size === modos.length
  && modos.every((modo) => MODOS_CONSENTIMENTO.includes(modo));
const instante = (valor) => Number.isFinite(instanteUtc(valor));

export function consentimentoValido(consentimento) {
  return chavesDe(consentimento, ["pessoa", "modos", "registradoEm", "registradoPor", "revogadoEm"])
    && texto(consentimento.pessoa) && modosValidos(consentimento.modos) && instante(consentimento.registradoEm)
    && texto(consentimento.registradoPor)
    && (consentimento.revogadoEm === undefined ? consentimento.modos.length > 0
      : instante(consentimento.revogadoEm) && consentimento.modos.length === 0);
}

/** Só adultos: quem registra declara a maioridade, que não é inferida do cadastro (PU-69). */
export function criarConsentimento({ pessoa, modos, maiorDeIdade, registradoPor, em }) {
  if (maiorDeIdade !== true) throw new RangeError("menor_nao_gravavel");
  if (!modosValidos(modos) || !modos.length) throw new RangeError("modos_invalidos");
  return { pessoa, modos: MODOS_CONSENTIMENTO.filter((modo) => modos.includes(modo)), registradoEm: em, registradoPor };
}

export const revogarConsentimento = (consentimento, em) => ({ ...consentimento, modos: [], revogadoEm: em });

/** O áudio inclui o texto dos pedidos; o de `pedidos` não vale para a sessão inteira. */
export function permiteModo(consentimento, modo) {
  if (!consentimento || consentimento.revogadoEm !== undefined) return false;
  return modo === "texto" ? consentimento.modos.length > 0 : consentimento.modos.includes(modo);
}

/** `undefined` quando a opção de áudio pode seguir; senão, o motivo da recusa. */
export function motivoDoAudio({ modo, minutos }) {
  if (modo === undefined) return minutos === undefined ? undefined : "gravacao_invalida";
  if (!MODOS_AUDIO.includes(modo)) return "gravacao_invalida";
  if (modo === "pedidos") return minutos === undefined ? undefined : "gravacao_invalida";
  return Number.isInteger(minutos) && minutos >= MINUTOS_SESSAO.minimo && minutos <= MINUTOS_SESSAO.maximo
    ? undefined : "gravacao_invalida";
}
