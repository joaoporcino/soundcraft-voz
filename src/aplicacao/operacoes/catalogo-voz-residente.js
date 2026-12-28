/**
 * Comandos do residente de voz, somente na CLI. A execução é injetada pela interface, que monta
 * as portas. Contrato: docs/especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md.
 */
import { ehTerminalLocal } from "../casos-de-uso/acesso/index.js";

const parametro = (nome, tipo, descricao, extras = {}) => ({ nome, tipo, descricao, obrigatorio: true, ...extras });

export function criarCatalogoVozResidente({ simular, escutar, testar }) {
  const mesa = parametro("mesa", "texto", "ID da mesa cadastrada em loopback, para escolher entre várias.", { obrigatorio: false });
  const cadastro = parametro("cadastro", "booleano",
    "true para o pedido também poder ser um cadastro, gravado de verdade no banco local; só a mesa é simulada.",
    { obrigatorio: false });
  const autorizar = (_solicitacao, contexto) => ehTerminalLocal(contexto?.terminal);
  return [{
    id: "voz_escutar",
    descricao: "Autoriza a escuta dos microfones e o envio ao intérprete do texto após a palavra de aviso. "
      + "A mesa cadastrada está disponível para leitura. Ajustes físicos exigem capacidade verificada. Ctrl+C encerra.",
    parametros: [
      parametro("mesa", "texto", "ID da mesa cadastrada para escolher entre várias.", { obrigatorio: false }),
      parametro("cadastro", "booleano", "true permite pedidos de cadastro no banco local, conforme as permissões da pessoa.",
        { obrigatorio: false }),
    ],
    exposicao: { cli: { caminho: ["voz", "escutar"] } },
    autorizar,
    executar: escutar,
  }, {
    id: "voz_testar",
    descricao: "Testa os microfones e mostra o que foi entendido, sem gravar nem enviar. Ctrl+C encerra.",
    parametros: [],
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
        { obrigatorio: false, minimo: 1, valorPadrao: 10_000 }),
      cadastro,
      parametro("autorizar-local", "booleano", "Autoriza tratar o áudio neste computador."),
      parametro("autorizar-jev", "booleano", "Autoriza enviar o pedido ao intérprete."),
    ],
    exposicao: { cli: { caminho: ["voz", "residente", "simular"] } },
    autorizar,
    executar: simular,
  }];
}
