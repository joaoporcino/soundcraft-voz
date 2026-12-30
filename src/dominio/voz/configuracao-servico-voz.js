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

export const servicoVozVazio = () => ({
  revisao: 0, transcricao: { adapter: "parakeet-local" }, interpretacao: { adapter: "jev" },
});

function parteValida(parte, adapter, campos) {
  return parte?.adapter === adapter && Object.entries(parte).every(([nome, valor]) =>
    nome === "adapter" || (Object.hasOwn(campos, nome) && campos[nome](valor)));
}

export function camposInvalidosVoz(valores) {
  const campos = { ...transcricao, ...interpretacao };
  const invalidos = Object.keys(campos).filter((nome) => valores[nome] !== undefined && !campos[nome](valores[nome]));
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
  if (!Object.keys(servico).every((nome) => Object.hasOwn(vazio, nome))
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
  const campos = { ...transcricao, ...interpretacao };
  if (!Array.isArray(limpar) || limpar.some((nome) => !Object.hasOwn(campos, nome) || Object.hasOwn(valores, nome))
    || Object.keys(valores).some((nome) => !Object.hasOwn(campos, nome))) throw new RangeError("configuracao_voz_invalida");
  for (const nome of Object.keys(campos)) {
    const parte = Object.hasOwn(transcricao, nome) ? "transcricao" : "interpretacao";
    if (!limpar.includes(nome)) {
      if (Object.hasOwn(valores, nome)) proximo[parte][nome] = valores[nome];
      else if (Object.hasOwn(atual[parte], nome)) proximo[parte][nome] = atual[parte][nome];
    }
    mudou ||= atual[parte][nome] !== proximo[parte][nome];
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
