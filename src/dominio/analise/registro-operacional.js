const VERSAO = "soundcraft.registro_operacional.v1";
export const CONSULTAR_HISTORICO = "historico_consultar_piloto";
export const ALVO_HISTORICO = Object.freeze({ recurso: "historico" });

const texto = (valor) => typeof valor === "string" && valor.length <= 200 && valor.trim() !== "" && !/\p{Cc}/u.test(valor);
const codigo = (valor) => typeof valor === "string" && /^[a-z][a-z0-9_]{0,63}$/.test(valor);
const inteiroPositivo = (valor) => Number.isSafeInteger(valor) && valor > 0;
const contagem = (valor) => Number.isSafeInteger(valor) && valor >= 0;
const nivel = (valor) => Number.isFinite(valor) && valor >= 0 && valor <= 100;
const ETAPAS = new Set(["entrada", "transcricao", "interpretacao", "autorizacao", "execucao"]);

export function instanteUtc(valor) {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(valor)) return NaN;
  const instante = Date.parse(valor);
  return Number.isFinite(instante) && new Date(instante).toISOString() === (valor.length === 20 ? valor.slice(0, -1) + ".000Z" : valor)
    ? instante : NaN;
}

function exigir(condicao) {
  if (!condicao) throw new TypeError("registro_invalido");
}

function projetar(dados, validadores) {
  const campos = {};
  for (const [campo, validar] of Object.entries(validadores)) {
    if (dados[campo] === undefined) continue;
    exigir(validar(dados[campo]));
    campos[campo] = dados[campo];
  }
  return campos;
}

export function criarRegistroOperacional(dados) {
  exigir(dados && texto(dados.pedido_id) && Number.isFinite(instanteUtc(dados.iniciado_em))
    && ["cli", "simulacao"].includes(dados.origem) && codigo(dados.resultado) && Array.isArray(dados.ciclos));
  const { pedido_id, iniciado_em, origem, resultado } = dados;
  const registro = { versao: VERSAO, pedido_id, iniciado_em, origem, resultado, ...projetar(dados, {
    evento_id: texto, pessoa_id: texto, pedido_original_id: texto, intencao: codigo,
    motivo: codigo, anterior: nivel, posterior: nivel, unidade: (v) => v === "pontos",
  }) };
  if (dados.papeis !== undefined) {
    exigir(Array.isArray(dados.papeis) && dados.papeis.every(texto));
    registro.papeis = [...new Set(dados.papeis)];
  }
  if (dados.alvo !== undefined) {
    exigir(inteiroPositivo(dados.alvo?.canal) && dados.alvo.canal <= 24
      && inteiroPositivo(dados.alvo.aux) && dados.alvo.aux <= 10);
    registro.alvo = { canal: dados.alvo.canal, aux: dados.alvo.aux };
  }
  if (registro.anterior !== undefined || registro.posterior !== undefined) exigir(registro.unidade === "pontos");
  registro.ciclos = dados.ciclos.map((ciclo, indice) => {
    exigir(ciclo && ETAPAS.has(ciclo.etapa) && Number.isFinite(instanteUtc(ciclo.instante)) && codigo(ciclo.resultado));
    return {
      ordem: indice + 1, etapa: ciclo.etapa, instante: ciclo.instante, resultado: ciclo.resultado,
      ...projetar(ciclo, {
        motivo: codigo, duracao_ms: (v) => Number.isFinite(v) && v >= 0, posicao: contagem,
        provedor: texto, modelo: texto, tokens_entrada: contagem, tokens_saida: contagem,
      }),
    };
  });
  return registro;
}

export function lerRegistroOperacional(dados) {
  exigir(dados?.versao === VERSAO && Array.isArray(dados.ciclos) && dados.ciclos.every((ciclo, indice) => ciclo?.ordem === indice + 1));
  return criarRegistroOperacional(dados);
}
