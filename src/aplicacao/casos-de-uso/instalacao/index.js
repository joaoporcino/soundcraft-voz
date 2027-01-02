/** API pública do módulo instalacao. Quem está fora do módulo importa daqui. */
export {
  atualizarCanaisFonteInstalacao, atualizarMapeamentoRetornoInstalacao, atualizarPortaInstalacao, consultarCadastroInstalacao, consultarOpcoesRetorno, consultarTopologiaInstalacao, criarCadastroInicial, explicarFalhaCadastro, registrarCadastroInstalacao,
} from './cadastro-instalacao.js';
export { consultarEscolhaRetornoLocal, escolherRetornoLocal, registrarMusicoLocal } from './escolha-retorno-local.js';
export { consultarVinculos } from './consultar-vinculos.js';
export { consultarCredencialJev, guardarCredencialJev } from './credencial-jev.js';
export { criarPassosInstalacao } from './passos-instalacao.js';
export { orientarFalha } from './apoio/falhas-instalacao.js';
