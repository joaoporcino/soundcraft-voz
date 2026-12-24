/** API pública do módulo eventos. Quem está fora do módulo importa daqui; cada caso entra ao ser criado ou migrado. */
export { consultarEventoAtual, eventoEmUso, idEventoAtual } from "./consultar-evento-atual.js";
export { registrarTrocasEvento } from "./registrar-trocas-evento.js";
export { simularTrocaEtapa } from "./simular-troca-etapa.js";
export { vincularEventosAPessoa, vincularPessoasAoEvento } from './vincular-participantes.js';
export { definirPapeisNoEvento } from './definir-papeis.js';
export { trocarEtapaComConfiguracoes } from "./trocar-etapa-com-configuracoes.js";
