import { NIVEL_ENVIO } from "./acesso-retorno-texto.js";
import { executarNivelEnvio } from "./nivel-envio-retorno.js";
import { ehTerminalLocal } from "./casos-de-uso/acesso/index.js";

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

function operacaoPiloto(id, caminho, descricao, parametros, executar, exposicaoCli = {}, exposicaoHarness) {
  if (typeof executar !== "function") throw new TypeError("Operação do piloto sem executor");
  return {
    id,
    descricao,
    parametros,
    exposicao: {
      cli: { caminho: typeof caminho === "string" ? [caminho] : caminho, ...exposicaoCli },
      ...(exposicaoHarness ? { harness: exposicaoHarness } : {}),
    },
    autorizar: ({ ator }) => ator.modo === CONTEXTO_PILOTO,
    executar,
  };
}

function operacaoEdicaoInstalacao(id, caminho, descricao, parametros, editar) {
  return {
    ...operacaoPiloto(id, caminho, descricao, parametros, async ({ repositorio, ...dados }, { instalacao, publicar }) => {
      const resultado = await editar(instalacao, repositorio, dados);
      publicar(resultado);
      return resultado.estado === "atualizado" ? 0 : 1;
    }),
    autorizar: ({ ator }, contexto) => ator.modo === CONTEXTO_PILOTO && ehTerminalLocal(contexto?.terminal),
  };
}

export function criarCatalogoOperacoesPiloto({
  observar, acompanharMesa, validarConfig, simularAjuste, simularSessao, controlarRetorno, testarJevRetorno, erroUsoObservacao,
  registrarInstalacao, lerInstalacao, opcoesRetorno, simularTrocaEtapa,
  registrarMusico, escolherRetorno, consultarEscolha,
  transcreverAudio, interpretarRetorno, consultarRegistro, testarVoz, comissionarEnvio, comissionarVoz,
}) {
  const inteiroCanonico = /^(?:0|[1-9]\d*)(?![\s\S])/.source;
  const nivel = { minimo: 0, maximo: 100, formato: inteiroCanonico };
  const prazo = { minimo: 250, maximo: 60_000 };
  const config = parametro("config", "texto", "Caminho do arquivo local do piloto.");
  const repositorio = parametro("repositorio", "texto", "Caminho alternativo ao repositório local da instalação.", {
    obrigatorio: false,
  });
  const equipamento = parametro("equipamento", "texto", "Identificador do equipamento cadastrado.");
  const opcional = { obrigatorio: false };
  const musico = parametro("musico", "texto", "Identificador do músico cadastrado.");
  const nivelSimulado = parametro("nivel-simulado", "inteiro", "Nível inicial da simulação.", nivel);
  const capturaVoz = [
    config,
    parametro("pessoa", "texto", "Pessoa vinculada ao microfone, à via USB e ao AUX do piloto."),
    parametro("dispositivo", "texto", "Nome ou índice do dispositivo de captura."),
    parametro("api", "texto", "API de captura do dispositivo, como ASIO."),
    parametro("taxa", "inteiro", "Taxa de amostragem em Hz (16000 ou 48000).", {
      obrigatorio: false, valorPadrao: 48000, formato: /^(16000|48000)$/.source,
    }),
    parametro("duracao-ms", "inteiro", "Duração da janela de fala em milissegundos.", {
      minimo: 250, maximo: 30_000, formato: inteiroCanonico,
    }),
  ];
  const doVinculo = " Informe --dispositivo e --api juntos, ou omita os dois para usar a entrada salva da pessoa.";
  const capturaVozDoVinculo = capturaVoz.map((item) => (["dispositivo", "api"].includes(item.nome)
    ? { ...item, obrigatorio: false, descricao: item.descricao + doVinculo } : item));
  const consentimentosVoz = [
    parametro("autorizar-local", "booleano", "Autoriza capturar a fala nesta invocação."),
    parametro("autorizar-jev", "booleano", "Autoriza enviar a transcrição desta invocação ao Jev."),
  ];
  const prazoVoz = parametro("prazo-ms", "inteiro", "Prazo da chamada Jev em milissegundos.", {
      ...prazo, obrigatorio: false, valorPadrao: 5000, formato: inteiroCanonico,
    });
  const alvoComissionamento = [
    parametro("mesa", "texto", "ID da Ui24R cadastrada."),
    parametro("revisao-conexao", "inteiro", "Revisão da conexão cadastrada conferida pelo operador.", {
      minimo: 1, formato: inteiroCanonico,
    }),
    parametro("canal", "inteiro", "Canal da fonte.", { minimo: 1, maximo: 24, formato: inteiroCanonico }),
    parametro("aux", "inteiro", "AUX do envio.", { minimo: 1, maximo: 10, formato: inteiroCanonico }),
    parametro("firmware", "texto", "Versão de firmware conferida na Ui24R."),
    parametro("autorizar-teste", "booleano", "Autoriza ajustar e restaurar o nível deste único envio."),
  ];
  const doTerminal = ({ ator }, contexto) => ator.modo === CONTEXTO_PILOTO && ehTerminalLocal(contexto?.terminal);
  return [
    operacaoPiloto(OBSERVAR_MESA_PILOTO, "observar", "Consulta mute e nível de um canal e do seu envio AUX.", [
      parametro("endereco", "texto", "Endereço da mesa para esta leitura.", { obrigatorio: false, formato: /^[^\s/@\\?#]{1,253}(?![\s\S])/.source }),
      parametro("mesa", "texto", "ID da mesa com conexão cadastrada.", { obrigatorio: false }),
      parametro("canal", "inteiro", "Número do canal.", { minimo: 1, maximo: 24, formato: inteiroCanonico }),
      parametro("aux", "inteiro", "Número do AUX.", { minimo: 1, maximo: 10, formato: inteiroCanonico }),
      parametro("prazo-ms", "inteiro", "Janela de observação em milissegundos.", prazo),
    ], observar, { ...SAIDA_LEGADA, erroUsoLegado: erroUsoObservacao }),
    operacaoPiloto("acompanhar_mesa", ["mesa", "acompanhar"],
      "Observa a mesa e recebe comandos JSONL de consulta e cadastro do patch.", [
        parametro("mesa", "texto", "ID da mesa com conexão cadastrada."),
      ], acompanharMesa, { formatoPadrao: "json" }),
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
    operacaoPiloto("testar_voz_retorno_piloto", ["retorno", "testar-voz"],
      "Captura uma frase da entrada de áudio e testa o ajuste em mesa simulada.", [
        ...capturaVozDoVinculo, nivelSimulado, prazoVoz, ...consentimentosVoz,
        parametro("cadastro", "booleano", "true para a frase pedir um cadastro em vez de um ajuste. O cadastro é gravado de verdade; só a mesa é simulada.", opcional),
      ], testarVoz),
    {
      ...operacaoPiloto("comissionar_envio_piloto", ["retorno", "comissionar-envio"],
        "Executa uma prova supervisionada de nível 0, 1 e restauração a 0.", [
          ...alvoComissionamento,
          parametro("prazo-ms", "inteiro", "Prazo de cada observação.", { ...prazo, obrigatorio: false, valorPadrao: 5000 }),
        ], comissionarEnvio),
      autorizar: doTerminal,
    },
    {
      ...operacaoPiloto("comissionar_voz_piloto", ["retorno", "comissionar-voz"],
        "Testa uma frase com o Jev, ajusta um envio de 0 para 1 e restaura a 0.", [
          ...capturaVoz, ...alvoComissionamento, prazoVoz, ...consentimentosVoz,
        ], comissionarVoz),
      autorizar: doTerminal,
    },
    operacaoPiloto("controlar_retorno_piloto", "controlar-retorno", "Abre a sessão de controle supervisionado do retorno.", [
      config,
      parametro("prazo-ms", "inteiro", "Prazo para observar o resultado de cada tentativa.", {
        ...prazo, formato: inteiroCanonico,
      }),
    ], controlarRetorno, SAIDA_LEGADA),
    operacaoPiloto("testar_jev_retorno", "testar-jev-retorno",
      "Ensaia um pedido fictício com Jev e mesa simulada em loopback.", [
        config,
        parametro("texto-pedido", "texto", "Frase fictícia em uma linha de até 200 caracteres.", {
          formato: /^[^\r\n\u2028\u2029]{1,200}(?![\s\S])/.source,
        }),
        parametro("prazo-ms", "inteiro", "Prazo para cada etapa em milissegundos.", prazo),
        parametro("autorizar-jev", "booleano", "Autoriza uma chamada Jev com a frase desta invocação."),
      ], testarJevRetorno),
    operacaoPiloto("simular_troca_etapa", ["evento", "etapa", "simular-troca"],
      "Exercita a troca de etapa com configurações fictícias.", [
        parametro("evento", "texto", "Identificador do evento das etapas."),
        parametro("id", "texto", "Identificador da etapa de destino."),
        parametro("anterior", "texto", "Última etapa confirmada, quando houver.", opcional),
        parametro("arquivo", "texto", "Cenário JSON da simulação."),
      ], simularTrocaEtapa),
    operacaoPiloto("registrar_instalacao", ["instalacao", "registrar"],
      "Registra o cadastro da instalação em um arquivo novo.", [
        parametro("arquivo", "texto", "Caminho do cadastro JSON de origem."),
        repositorio,
      ], registrarInstalacao),
    operacaoPiloto("ler_instalacao", ["instalacao", "ler"],
      "Consulta o cadastro da instalação no repositório local.", [repositorio], lerInstalacao),
    operacaoPiloto("opcoes_retorno_instalacao", ["instalacao", "opcoes-retorno"],
      "Lista equipamentos, fontes e retornos cadastrados.", [repositorio], opcoesRetorno),
    operacaoEdicaoInstalacao("atualizar_porta_instalacao", ["instalacao", "porta", "atualizar"],
      "Altera os dados descritivos de uma porta cadastrada.", [
        repositorio, equipamento, parametro("porta", "texto", "ID local da porta."),
        parametro("nome", "texto", "Novo nome da porta.", opcional),
        parametro("tipo", "texto", "Novo tipo descritivo da porta.", opcional),
      ], (instalacao, caminho, dados) => instalacao.atualizarPorta(caminho, dados)),
    operacaoEdicaoInstalacao("atualizar_canais_fonte_instalacao", ["instalacao", "fonte", "atualizar-canais"],
      "Substitui os canais informados de uma fonte existente.", [
        repositorio, equipamento, parametro("canais", "lista", "Canais positivos separados por vírgula."),
      ], (instalacao, caminho, dados) => instalacao.atualizarCanaisFonte(caminho, dados)),
    operacaoEdicaoInstalacao("atualizar_retorno_instalacao", ["instalacao", "retorno", "atualizar"],
      "Atualiza o mapeamento de um retorno cadastrado.", [
        repositorio, parametro("medusa", "texto", "Identificador da medusa."),
        parametro("via", "inteiro", "Número da via.", { minimo: 1 }),
        parametro("saida-logica", "texto", "Identificador da saída lógica da mesa.", opcional),
        parametro("porta-fisica", "texto", "Identificador da porta física da mesa.", opcional),
        parametro("limpar-saida-logica", "booleano", "Registra a saída lógica como desconhecida.", opcional),
        parametro("limpar-porta-fisica", "booleano", "Registra a porta física como desconhecida.", opcional),
      ], (instalacao, caminho, dados) => instalacao.atualizarMapeamentoRetorno(caminho, dados)),
    operacaoPiloto("registrar_musico_local", ["ensaio", "registrar-musico"],
      "Cadastra um músico na instalação local.", [
        parametro("id", "texto", "Identificador do músico."),
        parametro("nome", "texto", "Nome do músico."),
        repositorio,
      ], registrarMusico),
    operacaoPiloto("escolher_retorno_local", ["retorno", "escolher"],
      "Salva o equipamento e a via de retorno escolhidos para o músico.", [
        musico,
        parametro("equipamento", "texto", "ID do equipamento que consta como fonte no mixer."),
        parametro("medusa", "texto", "ID da medusa que contém a via de retorno."),
        parametro("via", "inteiro", "Número da via de retorno.", { minimo: 1 }),
        repositorio,
      ], escolherRetorno),
    operacaoPiloto("consultar_escolha_retorno_local", ["retorno", "consultar"],
      "Consulta a escolha do músico e a situação do retorno.", [musico, repositorio], consultarEscolha),
    operacaoPiloto(NIVEL_ENVIO, ["retorno", "ajustar"],
      "Ajustar o nível absoluto de uma fonte no próprio retorno.", [
        parametro("fonte", "inteiro", "Canal da fonte na sessão supervisionada.", {
          minimo: 1, maximo: 24, formato: inteiroCanonico,
        }),
        parametro("nivel", "inteiro", "Nível absoluto desejado.", nivel),
      ], executarNivelEnvio, {
        apresentar(resultado, publicar) {
          publicar(resultado);
          return ["observado", "sem_alteracao"].includes(resultado.estado) && resultado.encerramento === "confirmado" ? 0 : 1;
        },
      }, {
        escopo: "proprio_retorno",
        referencias: { fonte: "modelo.canal" },
        efeito: "mesa", capacidade: NIVEL_ENVIO, confirmacao: "politica_local", revisao_exigida: true,
      }),
    operacaoPiloto("interpretar_retorno_texto_acl", ["retorno", "interpretar"],
      "Interpreta um pedido de nível no retorno da sessão local supervisionada. Use SOUNDCRAFT_JEV_PORTA_LOCAL para o ensaio de dois ajustes.", [
        parametro("texto-pedido", "texto", "Pedido fictício de ajuste no próprio retorno.", {
          formato: /^[^\r\n]{1,200}(?![\s\S])/.source,
        }),
        parametro("autorizar-jev", "booleano", "Autoriza o processamento deste pedido pelo Jev."),
        parametro("prazo-ms", "inteiro", "Prazo por etapa de interpretação ou leitura.", {
          ...prazo, obrigatorio: false, valorPadrao: 3000,
        }),
      ], interpretarRetorno),
    operacaoPiloto("historico_consultar_piloto", ["registro", "consultar"],
      "Consulta o histórico local autorizado do piloto.", [
        parametro("evento", "texto", "Evento a consultar. Padrão: último evento registrado.", { obrigatorio: false }),
        parametro("pedido", "texto", "Identificador do pedido.", { obrigatorio: false }),
        parametro("resultado", "texto", "Estado final do pedido.", { obrigatorio: false }),
        parametro("de", "texto", "Início inclusivo em ISO 8601 UTC.", { obrigatorio: false }),
        parametro("ate", "texto", "Fim inclusivo em ISO 8601 UTC.", { obrigatorio: false }),
      ], consultarRegistro),
    operacaoPiloto("transcrever_audio_local", ["audio", "transcrever"],
      "Transcreve um trecho WAV com Whisper local.", [
        parametro("arquivo", "texto", "Caminho do trecho WAV local."),
        parametro("autorizar-local", "booleano", "Autoriza a transcrição local do arquivo."),
        parametro("modelo", "texto", "Diretório do modelo local.", { obrigatorio: false }),
        parametro("prazo-ms", "inteiro", "Prazo para carregar o motor e transcrever.", {
          obrigatorio: false, valorPadrao: 60_000, minimo: 250, maximo: 120_000,
        }),
      ], transcreverAudio),
  ];
}
