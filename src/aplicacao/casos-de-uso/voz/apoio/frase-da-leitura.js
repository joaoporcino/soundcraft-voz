/** Resposta escrita de uma leitura da mesa: só o que foi perguntado, sem dizer se há som. */
const numero = (valor) => String(Number(valor.toFixed(1))).replace(".", ",").replace("-", "−");
const ligado = (valor) => (valor ? "ligado" : "desligado");
const maiuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

const SECOES = { gate: "Gate", compressor: "Compressor", deesser: "De-esser", eq: "Equalizador" };
const CONTROLES = {
  ganho_canal: "Ganho", pan_canal: "Pan", delay_canal: "Atraso", phantom_canal: "Phantom", solo_canal: "Solo",
  inversao_canal: "Polaridade",
};
const UNIDADES = { db: "dB", ms: "ms", hz: "Hz" };
const CAMPOS = {
  limiar: "limiar", ataque: "ataque", retencao: "retenção", liberacao: "liberação", atenuacao: "atenuação", razao: "razão",
  ganho: "ganho", frequencia: "frequência", q: "Q", "hpf-frequencia": "passa-altas", "hpf-inclinacao": "inclinação do passa-altas",
  "lpf-frequencia": "passa-baixas", "lpf-inclinacao": "inclinação do passa-baixas",
};

const doCanal = ({ canal, nome }) => {
  const rotulo = `canal ${canal.replace("canal-", "")}`;
  return nome ? `${rotulo} (${nome})` : rotulo;
};

function campoLido([campo, valor]) {
  if (campo === "joelho-suave") return `joelho ${valor ? "suave" : "duro"}`;
  const [, base, unidade] = /^(.*?)(?:-(db|ms|hz))?$/.exec(campo);
  const banda = /^banda(\d)-(.*)$/.exec(base);
  const rotulo = banda ? `banda ${banda[1]} ${CAMPOS[banda[2]] ?? banda[2]}` : CAMPOS[base] ?? base;
  return `${rotulo} ${Number.isFinite(valor) ? numero(valor) : valor}${unidade ? ` ${UNIDADES[unidade]}` : ""}`;
}

function processamento({ secao, ...alvo }, { processamentos }) {
  const { bypass, ativo, ...campos } = processamentos?.[secao] ?? {};
  if (typeof (bypass ?? ativo) !== "boolean") return undefined;
  return `${SECOES[secao]} do ${doCanal(alvo)}: ${[ligado(ativo ?? !bypass), ...Object.entries(campos).map(campoLido)].join(", ")}.`;
}

function posicao(valor) {
  if (Math.abs(valor) < 0.5) return "no centro";
  return `${numero(Math.abs(valor))} para a ${valor < 0 ? "esquerda" : "direita"}`;
}

function controle({ secao, ...alvo }, { controles }) {
  const [valor] = Object.values(controles?.[secao] ?? {});
  if (valor === undefined) return undefined;
  const lido = {
    ganho_canal: () => `${numero(valor)} dB`, delay_canal: () => `${numero(valor)} ms`, pan_canal: () => posicao(valor),
    inversao_canal: () => (valor ? "invertida" : "normal"),
  }[secao]?.() ?? ligado(valor);
  return `${CONTROLES[secao]} do ${doCanal(alvo)}: ${lido}.`;
}

function nivel({ campos, destino, proprio, ...alvo }, lido) {
  const lugar = destino === "principal" ? "na principal" : proprio ? "no seu retorno" : `no ${destino.replace("-", " ")}`;
  const partes = [
    ...(campos.includes("nivel") ? [`nível ${numero(lido.nivel)} ${lido.unidade}`] : []),
    ...(campos.includes("mute") ? [`mute ${ligado(lido.mute)}`] : []),
    ...(lido.vinculo_estereo ? ["par estéreo"] : []),
  ];
  return `${maiuscula(doCanal(alvo))}, ${lugar}: ${partes.join(", ")}.`;
}

/** Um grupo sem leitura não é dito desligado. */
function grupos(_pergunta, { controles = {}, indisponiveis = {} }) {
  const ligados = Object.entries(controles).filter(([, { mute }]) => mute === true).map(([grupo]) => grupo);
  const semLeitura = Object.keys(indisponiveis);
  if (!Object.keys(controles).length) return undefined;
  return (ligados.length ? `Grupos de mute ligados: ${ligados.join(", ")}.` : "Nenhum grupo de mute lido está ligado.")
    + (semLeitura.length ? ` Sem leitura: ${semLeitura.join(", ")}.` : "");
}

const FRASES = {
  consultar_nivel: nivel, processamentos_canal_mesa: processamento, controles_canal_mesa: controle,
  controles_grupo_mute_mesa: grupos,
};

/** A frase da leitura, ou `undefined` quando a mesa não informou o que foi perguntado. */
export const fraseDaLeitura = ({ operacao, ...pergunta }, lido) => FRASES[operacao](pergunta, lido);

export const fraseSemLeitura = ({ canal, nome }) => (
  `Não consegui ler ${canal ? `o ${doCanal({ canal, nome })}` : "os grupos de mute"} agora.`);
