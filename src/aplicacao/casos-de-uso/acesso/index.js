/** API pública do módulo acesso. Quem está fora do módulo importa daqui; cada caso entra ao ser criado ou migrado. */
export {
  contextoPermiteSeguir, criarAcessoPeloEventoAtual, revisoesDoContexto,
} from "./avaliar-acesso-pelo-evento-atual.js";
