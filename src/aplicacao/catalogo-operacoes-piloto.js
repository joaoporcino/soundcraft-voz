export const OBSERVAR_MESA_PILOTO = "observar_mesa_piloto";

const CONTEXTO_PILOTO = "execucao_local_piloto";
export const contextoOperadorPiloto = Object.freeze({ modo: CONTEXTO_PILOTO });
const SAIDA_LEGADA = {
  formatoPadrao: "json",
  erroUsoLegado: { codigo: 2, resultado: { estado: "argumentos_invalidos" } },
};

function parametro(nome, tipo, descricao, restricoes = {}) {
  return { nome, tipo, descricao, obrigatorio: true, ...restricoes };
}

function operacaoPiloto(id, caminho, descricao, parametros, executar, exposicaoCli = {}) {
  if (typeof executar !== "function") throw new TypeError("Operação do piloto sem executor");
  return {
    id,
    descricao,
    parametros,
    exposicao: { cli: { caminho: [caminho], ...exposicaoCli } },
    autorizar: ({ ator }) => ator.modo === CONTEXTO_PILOTO,
    executar,
  };
}

export function criarCatalogoOperacoesPiloto({
  observar, validarConfig, simularAjuste, simularSessao, controlarRetorno, erroUsoObservacao,
}) {
  const inteiroCanonico = /^(?:0|[1-9]\d*)(?![\s\S])/.source;
  const nivel = { minimo: 0, maximo: 100, formato: inteiroCanonico };
  const prazo = { minimo: 250, maximo: 60_000 };
  const config = parametro("config", "texto", "Caminho do arquivo local do piloto.");
  const nivelSimulado = parametro("nivel-simulado", "inteiro", "Nível inicial da simulação.", nivel);
  return [
    operacaoPiloto(OBSERVAR_MESA_PILOTO, "observar", "Consulta mute e nível de um canal e do seu envio AUX.", [
      parametro("endereco", "texto", "Endereço da mesa.", { formato: /^[^\s/@\\?#]{1,253}(?![\s\S])/.source }),
      parametro("canal", "inteiro", "Número do canal.", { minimo: 1, maximo: 24, formato: inteiroCanonico }),
      parametro("aux", "inteiro", "Número do AUX.", { minimo: 1, maximo: 10, formato: inteiroCanonico }),
      parametro("prazo-ms", "inteiro", "Janela de observação em milissegundos.", prazo),
    ], observar, { ...SAIDA_LEGADA, erroUsoLegado: erroUsoObservacao }),
    operacaoPiloto("validar_config_retorno_piloto", "validar-config",
      "Confere o arquivo local para a sessão de controle, sem rede.", [config], validarConfig),
    operacaoPiloto("simular_ajuste_retorno_piloto", "simular-ajuste", "Simula um ajuste de nível do retorno.", [
      config,
      parametro("pessoa", "texto", "Identificador da pessoa na configuração."),
      parametro("fonte", "inteiro", "Canal de uma fonte configurada.", {
        minimo: 1, maximo: 24, formato: inteiroCanonico,
      }),
      parametro("nivel", "inteiro", "Nível solicitado.", nivel),
      nivelSimulado,
    ], simularAjuste, SAIDA_LEGADA),
    operacaoPiloto("simular_sessao_retorno_piloto", "simular-sessao", "Simula uma sessão de retorno com comandos JSONL.", [
      config,
      nivelSimulado,
    ], simularSessao, SAIDA_LEGADA),
    operacaoPiloto("controlar_retorno_piloto", "controlar-retorno", "Abre a sessão de controle supervisionado do retorno.", [
      config,
      parametro("prazo-ms", "inteiro", "Prazo para observar o resultado de cada tentativa.", {
        ...prazo, formato: inteiroCanonico,
      }),
    ], controlarRetorno, SAIDA_LEGADA),
  ];
}
