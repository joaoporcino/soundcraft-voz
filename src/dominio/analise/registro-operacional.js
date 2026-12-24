const VERSAO = "soundcraft.registro_operacional.v1";
const VERSAO_TIPADA = "soundcraft.registro_operacional.v2";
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

export const DESFECHOS_CADASTRO = Object.freeze(["concluido", "recusado", "duvida", "falha"]);
export const CAUSAS_TROCA = Object.freeze([
  "selecao", "encerramento", "inicio_ocorrencia", "fim_ocorrencia", "inatividade", "encerramento_servico",
]);
const ORIGENS_EVENTO = new Set(["padrao", "ocorrencia", "manual"]);
// Só referências e posições: nome, apelido, descrição e texto ditado não têm chave aqui.
const REFERENCIAS_ID = ["id", "evento", "pessoa", "equipamento", "participante", "papel", "equipe", "uso", "ocorrencia", "mesa", "dono"];
const REFERENCIAS_NUMERO = ["canal", "entrada"];

/** Reduz parâmetros ou resultado de uma operação ao que o histórico pode guardar. */
export function referenciasDoCadastro(valores = {}) {
  const referencias = {};
  for (const campo of REFERENCIAS_ID) if (texto(valores[campo])) referencias[campo] = valores[campo];
  for (const campo of REFERENCIAS_NUMERO) if (inteiroPositivo(valores[campo])) referencias[campo] = valores[campo];
  return referencias;
}

function lerCiclos(ciclos) {
  return ciclos.map((ciclo, indice) => {
    exigir(ciclo && ETAPAS.has(ciclo.etapa) && Number.isFinite(instanteUtc(ciclo.instante)) && codigo(ciclo.resultado));
    return {
      ordem: indice + 1, etapa: ciclo.etapa, instante: ciclo.instante, resultado: ciclo.resultado,
      ...projetar(ciclo, {
        motivo: codigo, duracao_ms: (v) => Number.isFinite(v) && v >= 0, posicao: contagem,
        provedor: texto, modelo: texto, tokens_entrada: contagem, tokens_saida: contagem,
      }),
    };
  });
}

function listaDePapeis(papeis) {
  if (papeis === undefined) return {};
  exigir(Array.isArray(papeis) && papeis.every(texto));
  return { papeis: [...new Set(papeis)] };
}

function cadastroVoz(dados) {
  const { resultado, acoes = [], ciclos = [] } = dados;
  exigir(DESFECHOS_CADASTRO.includes(resultado) && Array.isArray(acoes) && Array.isArray(ciclos)
    && (resultado !== "recusado" || codigo(dados.motivo)));
  return {
    resultado, ...projetar(dados, {
      evento_id: texto, pessoa_id: texto, motivo: codigo, canal_origem: inteiroPositivo,
    }),
    ...listaDePapeis(dados.papeis),
    acoes: acoes.map((acao) => {
      exigir(acao && inteiroPositivo(acao.posicao) && codigo(acao.operacao) && DESFECHOS_CADASTRO.includes(acao.resultado));
      return {
        posicao: acao.posicao, operacao: acao.operacao, resultado: acao.resultado,
        ...projetar(acao, { motivo: codigo }), referencias: referenciasDoCadastro(acao.referencias),
      };
    }),
    ciclos: lerCiclos(ciclos),
  };
}

function trocaEvento(dados) {
  const { resultado, origem_anterior, origem_nova, causa, efetivo_em, percebido_em } = dados;
  exigir(resultado === "evento_trocado" && CAUSAS_TROCA.includes(causa)
    && ORIGENS_EVENTO.has(origem_anterior) && ORIGENS_EVENTO.has(origem_nova)
    && instanteUtc(efetivo_em) <= instanteUtc(percebido_em) && dados.iniciado_em === percebido_em
    && (origem_anterior === "padrao" ? dados.evento_anterior === undefined : texto(dados.evento_anterior))
    && (origem_nova === "padrao" ? dados.evento_novo === undefined : texto(dados.evento_novo))
    && !(origem_anterior === "padrao" && origem_nova === "padrao"));
  return {
    resultado, causa, origem_anterior, origem_nova, efetivo_em, percebido_em,
    ...projetar(dados, { evento_anterior: texto, evento_novo: texto }),
  };
}

const TIPOS = Object.freeze({ cadastro_voz: cadastroVoz, troca_evento: trocaEvento });

/** A troca do ou para o evento padrão aparece na consulta do evento que ela cita, e não na do padrão. */
export function registroDoEvento(registro, evento) {
  return registro.tipo === "troca_evento"
    ? registro.evento_anterior === evento || registro.evento_novo === evento
    : registro.evento_id === evento;
}

function criarRegistroTipado(dados) {
  exigir(Object.hasOwn(TIPOS, dados.tipo) && texto(dados.pedido_id) && Number.isFinite(instanteUtc(dados.iniciado_em)));
  const { tipo, pedido_id, iniciado_em } = dados;
  return { versao: VERSAO_TIPADA, tipo, pedido_id, iniciado_em, ...TIPOS[tipo](dados) };
}

export function criarRegistroOperacional(dados) {
  if (dados?.tipo !== undefined) return criarRegistroTipado(dados);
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
  registro.ciclos = lerCiclos(dados.ciclos);
  return registro;
}

export function lerRegistroOperacional(dados) {
  exigir(dados?.versao === (dados?.tipo === undefined ? VERSAO : VERSAO_TIPADA));
  const ciclos = dados.tipo === "troca_evento" ? [] : dados.ciclos;
  exigir(Array.isArray(ciclos) && ciclos.every((ciclo, indice) => ciclo?.ordem === indice + 1));
  return criarRegistroOperacional(dados);
}
