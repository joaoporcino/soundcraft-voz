// Vocabulário dos processamentos ajustáveis de um canal de entrada e as regras de um pedido.
// Contrato: docs/especificacoes/aplicacao/executor-operacoes.md#processamentos-de-canal
// Faixa, passo e unidade de cada campo vêm do adapter, junto com o retrato observado.

export const CONSULTAR_PROCESSAMENTOS = 'processamentos_canal_mesa';

const campo = (tipo, descricao) => Object.freeze({ tipo, descricao });
const numero = (descricao) => campo('numero', descricao);
const booleano = (descricao) => campo('booleano', descricao);
const processamento = (operacao, comando, descricao, campos) =>
  Object.freeze({ operacao, comando, descricao, campos: Object.freeze(campos) });

const BANDAS = Object.fromEntries([1, 2, 3, 4].flatMap((banda) => [
  [`banda${banda}-frequencia-hz`, numero(`Frequência da banda ${banda}, em Hz.`)],
  [`banda${banda}-q`, numero(`Fator Q da banda ${banda}.`)],
  [`banda${banda}-ganho-db`, numero(`Ganho da banda ${banda}, em dB.`)],
]));

/** A chave de cada processamento é o nome usado no retrato; `operacao` é também a permissão da ACL. */
export const PROCESSAMENTOS_CANAL = Object.freeze({
  gate: processamento('gate_canal_mesa', 'gate', 'Ajusta o gate de um canal de entrada.', {
    bypass: booleano('true desliga o gate, false o liga.'),
    'limiar-db': numero('Limiar, em dB.'),
    'ataque-ms': numero('Tempo de ataque, em ms.'),
    'retencao-ms': numero('Tempo de retenção, em ms.'),
    'liberacao-ms': numero('Tempo de liberação, em ms.'),
    'atenuacao-db': numero('Atenuação com o gate fechado, em dB.'),
  }),
  compressor: processamento('compressor_canal_mesa', 'compressor', 'Ajusta o compressor de um canal de entrada.', {
    bypass: booleano('true desliga o compressor, false o liga.'),
    'joelho-suave': booleano('true para joelho suave, false para joelho duro.'),
    'limiar-db': numero('Limiar, em dB.'),
    razao: numero('Razão n:1; informe n.'),
    'ataque-ms': numero('Tempo de ataque, em ms.'),
    'liberacao-ms': numero('Tempo de liberação, em ms.'),
    'ganho-db': numero('Ganho de compensação, em dB.'),
  }),
  deesser: processamento('deesser_canal_mesa', 'de-esser', 'Ajusta o de-esser de um canal de entrada.', {
    ativo: booleano('true liga o de-esser, false o desliga.'),
    'frequencia-hz': numero('Frequência, em Hz.'),
    'limiar-db': numero('Limiar, em dB.'),
    razao: numero('Razão n:1; informe n.'),
  }),
  eq: processamento('eq_canal_mesa', 'eq', 'Ajusta o equalizador, o corte de graves e o corte de agudos de um canal de entrada.', {
    bypass: booleano('true desliga o equalizador, false o liga.'),
    'hpf-frequencia-hz': numero('Frequência do passa-altas (corte de graves), em Hz; 20 o desliga.'),
    'hpf-inclinacao-db': numero('Inclinação do passa-altas, em dB por oitava.'),
    'lpf-frequencia-hz': numero('Frequência do passa-baixas (corte de agudos), em Hz; 22050 o desliga.'),
    'lpf-inclinacao-db': numero('Inclinação do passa-baixas, em dB por oitava.'),
    ...BANDAS,
  }),
});

/** Operações que escrevem na mesa, sem a consulta. */
export const AJUSTES_PROCESSAMENTO = Object.freeze(Object.values(PROCESSAMENTOS_CANAL).map(({ operacao }) => operacao));

export const PERMISSOES_PROCESSAMENTO = Object.freeze([
  CONSULTAR_PROCESSAMENTOS, ...Object.values(PROCESSAMENTOS_CANAL).map(({ operacao }) => operacao),
]);

/** Confere processamento, nomes e tipos, antes de qualquer leitura da mesa. Devolve o motivo ou `null`. */
export function motivoPedidoInvalido(nome, valores) {
  if (!Object.hasOwn(PROCESSAMENTOS_CANAL, nome)) return 'processamento_desconhecido';
  if (valores === null || typeof valores !== 'object' || Array.isArray(valores)) return 'sem_campos';
  const { campos } = PROCESSAMENTOS_CANAL[nome];
  const pedidos = Object.entries(valores);
  if (!pedidos.length) return 'sem_campos';
  for (const [chave, valor] of pedidos) {
    if (!Object.hasOwn(campos, chave)) return 'campo_sem_mapeamento';
    const valido = campos[chave].tipo === 'booleano' ? typeof valor === 'boolean' : Number.isFinite(valor);
    if (!valido) return 'valor_invalido';
  }
  return null;
}

/** Confere o valor contra o limite do adapter, sem ajustar ao extremo nem arredondar o pedido. */
export function motivoForaDoLimite(valor, limite) {
  if (limite.tipo === 'booleano') return typeof valor === 'boolean' ? null : 'valor_invalido';
  if (!Number.isFinite(valor)) return 'valor_invalido';
  if (limite.valores) return limite.valores.includes(valor) ? null : 'fora_da_faixa';
  if (valor < limite.minimo || valor > limite.maximo) return 'fora_da_faixa';
  const passos = valor / limite.passo;
  return Math.abs(passos - Math.round(passos)) < 1e-6 ? null : 'fora_do_passo';
}

/** Valor anterior que pode ser pedido de volta; `undefined` quando a leitura não se expressa num pedido. */
export function valorRestauravel(lido, limite) {
  const valor = lido === '-infinito' ? limite.minimo : lido;
  return motivoForaDoLimite(valor, limite) === null ? valor : undefined;
}
