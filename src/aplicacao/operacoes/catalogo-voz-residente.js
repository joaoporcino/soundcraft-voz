/**
 * Comandos do residente de voz, somente na CLI. A execução é injetada pela interface, que monta
 * as portas. Contrato: docs/especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md.
 */
import { ehTerminalLocal } from "../casos-de-uso/acesso/index.js";
import { MINUTOS_SESSAO, MODOS_AUDIO } from "../../dominio/analise/escolhas-registro-voz.js";
import { PERFIS_AUDIO_PARAKEET } from "../../dominio/voz/configuracao-servico-voz.js";
import { FILTROS_DETECTOR_FALA } from "../../dominio/voz/detector-de-fala.js";

const parametro = (nome, tipo, descricao, extras = {}) => ({ nome, tipo, descricao, obrigatorio: true, ...extras });

export function criarCatalogoVozResidente({ simular, escutar, testar }) {
  const encerramento = parametro("encerramento", "enum", "Automático por pausa ou explícito pela expressão de fim.",
    { obrigatorio: false, valores: ["automatico", "explicito"] });
  const mesa = parametro("mesa", "texto", "ID da mesa cadastrada em loopback, para escolher entre várias.", { obrigatorio: false });
  const cadastro = parametro("cadastro", "booleano",
    "true para o pedido também poder ser um cadastro, gravado de verdade no banco local; só a mesa é simulada.",
    { obrigatorio: false });
  const autorizar = (_solicitacao, contexto) => ehTerminalLocal(contexto?.terminal);
  const audio = [
    parametro("limiar-dbfs", "numero", "Limiar do detector em dBFS para esta sessão.", { obrigatorio: false, minimo: -90, maximo: 0 }),
    parametro("limiar-automatico", "booleano", "true faz o limiar acompanhar o ruído de cada via nesta sessão; não combina com limiar-dbfs.", { obrigatorio: false }),
    parametro("perfil-audio", "enum", "Condicionamento do áudio para transcrição nesta sessão.", { obrigatorio: false, valores: PERFIS_AUDIO_PARAKEET }),
    parametro("filtro-detector", "enum", "Filtro opcional para detecção de fala nesta sessão.", { obrigatorio: false, valores: FILTROS_DETECTOR_FALA }),
  ];
  const gravacao = [
    parametro("gravar", "enum", "Grava o áudio de quem concordou: só os pedidos ou a sessão inteira por tempo limitado.",
      { obrigatorio: false, valores: [...MODOS_AUDIO] }),
    parametro("gravar-minutos", "inteiro", "Duração da gravação em sessao.",
      { obrigatorio: false, minimo: MINUTOS_SESSAO.minimo, maximo: MINUTOS_SESSAO.maximo }),
  ];
  return [{
    id: "voz_escutar",
    descricao: "Autoriza a escuta e o envio do pedido ao intérprete. A mesa cadastrada é somente leitura; ajustes físicos exigem capacidade verificada.",
    parametros: [parametro("mesa", "texto", "ID da mesa cadastrada para escolher entre várias.", { obrigatorio: false }),
      parametro("cadastro", "booleano", "true permite pedidos de cadastro conforme a ACL.", { obrigatorio: false }), 
      parametro("ensaio", "booleano", "true aplica os pedidos na mesa simulada deste computador, já ligada; não aceita cadastro.", { obrigatorio: false }),
      encerramento, ...audio, ...gravacao],
    exposicao: { cli: { caminho: ["voz", "escutar"] }, tui: { validarParametros: true } },
    autorizar,
    executar: escutar,
  }, {
    id: "voz_testar",
    descricao: "Testa os microfones e mostra o que foi entendido, sem enviar nada; só grava com --gravar. Ctrl+C encerra.",
    parametros: [encerramento, ...audio, ...gravacao],
    exposicao: { cli: { caminho: ["voz", "testar"], somenteTexto: true } },
    semEscritaLocal: true,
    autorizar,
    executar: testar,
  }, {
    id: "voz_residente_simular",
    descricao: "Simula a escuta com palavra de aviso sobre arquivos WAV e a mesa simulada; não abre dispositivo.",
    parametros: [
      parametro("config", "texto", "Arquivo do piloto. Sem ele, usa os cadastros.", { obrigatorio: false }),
      mesa,
      parametro("audios", "lista", "Áudio de cada pessoa: pessoa=arquivo.wav, separados por vírgula (16 kHz mono)."),
      parametro("prazo-ms", "inteiro", "Prazo de cada chamada ao intérprete.", { minimo: 1 }),
      parametro("passo", "inteiro", "Pontos de um ajuste sem quantidade; sem ele, o pedido vira dúvida.",
        { obrigatorio: false, minimo: 1, maximo: 100 }),
      parametro("maximo-na-fila", "inteiro", "Trechos que podem esperar a transcrição.",
        { obrigatorio: false, minimo: 1, valorPadrao: 8 }),
      parametro("espera-maxima-ms", "inteiro", "Espera além da qual um trecho é descartado.",
        { obrigatorio: false, minimo: 1 }),
      encerramento,
      cadastro,
      parametro("autorizar-local", "booleano", "Autoriza tratar o áudio neste computador."),
      parametro("autorizar-jev", "booleano", "Autoriza enviar o pedido ao intérprete."),
    ],
    exposicao: { cli: { caminho: ["voz", "residente", "simular"] } },
    autorizar,
    executar: simular,
  }];
}
