/** API pública do módulo voz. Quem está fora do módulo importa daqui; cada caso entra ao ser criado ou migrado. */
export { selecionarCandidatosCadastro } from "./selecionar-candidatos-cadastro.js";
export { executarAcaoCadastro } from "./executar-acao-cadastro.js";
export { FILTROS_CANDIDATO, listarCandidatosCadastro } from "./listar-candidatos-cadastro.js";
export { motivoDaDuvidaNoCadastro, temNegacao } from "./apoio/guarda-cadastro.js";
export { executarCadastroVoz, prepararDivulgacaoConsulta } from "./executar-cadastro-voz.js";
export { consultarMesaPorVoz } from "./consultar-mesa-por-voz.js";
export {
  candidatosDoCadastro, candidatosDoPiloto, executarPlanoDoLaco, interpretarPedidoNoLaco, interpretarPedidoPiloto,
} from "./executar-pedido-pelo-laco.js";
export { consultarEntradaUsbMesa, lerOrigens } from "./consultar-entrada-usb-mesa.js";
export { consultarEntradasComputador } from "./consultar-entradas-computador.js";
export { listarEntradasComputador } from "./listar-entradas-computador.js";
export { resolverEntradaDaPessoa } from "./resolver-entrada-da-pessoa.js";
export { escutarPalavraDeAviso } from "./escutar-palavra-de-aviso.js";
export { criarGravadorDaEscuta } from "./gravar-escuta.js";
export { limparRegistrosVoz, TIPOS_LIMPEZA } from "./limpar-registros-voz.js";
export { avaliarGravacoes } from "./avaliar-gravacoes.js";
export { conferirPlanoGuardado } from "./apoio/conferencia-do-plano.js";
export { rotearPedidoPorTipo } from "./rotear-pedido-por-tipo.js";
export { escolherComandoPessoa } from "./escolher-comando-pessoa.js";
export { comPrazoDoRegistro } from "./apoio/prazo-do-registro.js";
export { iniciarCiclosDoPedido, registrarDesfechoPiloto } from "./registrar-desfecho-piloto.js";
export { registrarPedidoSimulado } from "./registrar-pedido-simulado.js";
export { transcreverArquivoLocal } from "./transcrever-arquivo-local.js";
export { executarTesteVozPiloto } from "./testar-voz-piloto.js";
export { criarRoteiroRetornoSimulado } from "./piloto-retorno-simulado.js";
export { criarSessaoPilotoVoz } from "./sessao-piloto-voz.js";
export { CONSULTAS_RELACAO, podeConsultarRelacao, projetarConsultaRelacao } from "./apoio/consultas-relacao.js";
