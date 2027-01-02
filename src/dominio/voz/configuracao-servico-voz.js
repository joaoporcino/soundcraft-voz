import { CAMPOS_LIMITES } from "./limites-do-pedido.js";

export const PERFIS_AUDIO_PARAKEET = Object.freeze(["original", "ganho", "ganho-compressao", "adaptativo"]);

const caminho = (valor) => typeof valor === "string" && valor.trim() !== "" && valor.length <= 4096
  && !/[\p{Cc}\u2028\u2029]/u.test(valor);
const fracao = (valor) => Number.isFinite(valor) && valor >= 0 && valor <= 1;
const positivo = (valor) => Number.isSafeInteger(valor) && valor > 0;

const transcricao = { python: caminho, modelo: caminho };
const interpretacao = {
  // maximoAcoes permanece no documento para leitura e edição pela CLI legada.
  confiancaMinima: fracao, maximoAcoes: positivo, limiarSim: fracao, limiarNao: fracao,
  passo: (valor) => positivo(valor) && valor <= 100,
};

/** `limites` só aparece no registro quando algum deles foi definido. */
const PARTES = { transcricao, interpretacao, limites: CAMPOS_LIMITES };
const CAMPOS_EFETIVOS = { ...transcricao, ...interpretacao };
const CAMPOS = { ...CAMPOS_EFETIVOS, ...CAMPOS_LIMITES };
const parteDe = (nome) => Object.keys(PARTES).find((parte) => Object.hasOwn(PARTES[parte], nome));

export const servicoVozVazio = () => ({
  revisao: 0, transcricao: { adapter: "parakeet-local" }, interpretacao: { adapter: "jev" },
});

const camposValidos = (parte, campos) => Object.entries(parte).every(([nome, valor]) =>
  Object.hasOwn(campos, nome) && campos[nome](valor));

function parteValida(parte, adapter, campos) {
  return parte?.adapter === adapter && camposValidos(parte, { ...campos, adapter: (valor) => valor === adapter });
}

export function camposInvalidosVoz(valores) {
  const invalidos = Object.keys(CAMPOS_EFETIVOS)
    .filter((nome) => valores[nome] !== undefined && !CAMPOS_EFETIVOS[nome](valores[nome]));
  const { limiarSim, limiarNao } = valores;
  if (fracao(limiarSim) && fracao(limiarNao) && limiarSim <= limiarNao) invalidos.push("limiarSim", "limiarNao");
  return invalidos;
}

export function motivoDosLimitesDeVoz({ limiaresNoul, confiancaMinima } = {}, cadastro = true) {
  const valores = { confiancaMinima };
  if (cadastro) Object.assign(valores, { limiarSim: limiaresNoul?.sim, limiarNao: limiaresNoul?.nao });
  if (Object.values(valores).includes(undefined)) return "limites_de_voz_ausentes";
  return camposInvalidosVoz(valores).length ? "limites_de_voz_invalidos" : null;
}

function partesValidas(servico) {
  const vazio = servicoVozVazio();
  if (!Object.keys(servico).every((nome) => nome === "limites" || Object.hasOwn(vazio, nome))
    || (servico.limites !== undefined && !(servico.limites !== null && typeof servico.limites === "object"
      && !Array.isArray(servico.limites) && camposValidos(servico.limites, CAMPOS_LIMITES)))
    || !parteValida(servico.transcricao, vazio.transcricao.adapter, transcricao)
    || !parteValida(servico.interpretacao, vazio.interpretacao.adapter, interpretacao)) return false;
  return !camposInvalidosVoz(servico.interpretacao).length;
}

export function servicoVozValido(servico) {
  return positivo(servico?.revisao) && partesValidas(servico);
}

export function alterarServicoVoz(atual, { revisao, limpar = [], ...valores }) {
  if (revisao !== atual.revisao) throw new RangeError("conflito_revisao");
  const proximo = servicoVozVazio();
  proximo.revisao = revisao;
  let mudou = false;
  if (!Array.isArray(limpar) || limpar.some((nome) => !Object.hasOwn(CAMPOS, nome) || Object.hasOwn(valores, nome))
    || Object.keys(valores).some((nome) => !Object.hasOwn(CAMPOS, nome))) throw new RangeError("configuracao_voz_invalida");
  for (const nome of Object.keys(CAMPOS)) {
    const parte = parteDe(nome);
    const anterior = atual[parte]?.[nome];
    const novo = limpar.includes(nome) ? undefined : Object.hasOwn(valores, nome) ? valores[nome] : anterior;
    if (novo !== undefined || (Object.hasOwn(valores, nome) && !limpar.includes(nome))) (proximo[parte] ??= {})[nome] = novo;
    mudou ||= anterior !== novo;
  }
  if (!partesValidas(proximo)) throw new RangeError("configuracao_voz_invalida");
  return mudou ? proximo : atual;
}

export function descreverServicoVoz(servico, credencialJev, efetiva = servico) {
  const valores = { ...efetiva.transcricao, ...efetiva.interpretacao };
  const invalidos = camposInvalidosVoz(valores);
  const comuns = ["python", "modelo", "confiancaMinima"].filter((nome) => valores[nome] === undefined);
  if (credencialJev !== "presente") comuns.push("credencialJev");
  const faltam = (campos) => [...comuns, ...campos.filter((nome) => valores[nome] === undefined)];
  return { ...servico, credencialJev, invalidos, faltam: { escutar: faltam(["passo"]), cadastrar: faltam(["limiarSim", "limiarNao"]) } };
}
