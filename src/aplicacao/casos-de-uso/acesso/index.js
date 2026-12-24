/** API pública do módulo acesso. Quem está fora do módulo importa daqui; cada caso entra ao ser criado ou migrado. */
export {
  CONTEXTO_EVENTO_PADRAO, contextoPermiteSeguir, criarAcessoPeloEventoAtual, revisoesDoContexto,
} from "./avaliar-acesso-pelo-evento-atual.js";
export {
  darPerfilAdministrador, exigirTerminalParaPerfil, prepararPerfilAdministrador, retirarPerfilAdministrador,
} from "./atribuir-perfil-administrador.js";
export { acessoDoTerminal, criarIdentidadeTerminal, ehTerminalLocal } from "./identificar-terminal-local.js";
export { permitirRestauracaoLocal } from "./permitir-restauracao-local.js";
export { alvosDaPessoa } from "./alvos-da-pessoa.js";
