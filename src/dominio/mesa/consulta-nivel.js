// Consulta de nível e mute de um canal num destino. Contrato: docs/especificacoes/aplicacao/leitura-mesa-voz.md
// A permissão segue o destino, e a de ajustar não concede a de consultar.

export const CONSULTAR_NIVEL = 'consultar_nivel';
const PRINCIPAL = 'principal';

export const PERMISSOES_CONSULTA_NIVEL = Object.freeze([
  Object.freeze({ permissao: 'consultar_nivel_canal_mesa', alvo: 'canal',
    descricao: 'Consulta o nível e o mute de um canal na principal.' }),
  Object.freeze({ permissao: 'consultar_nivel_envio_mesa', alvo: 'envio',
    descricao: 'Consulta o nível e o mute do envio de um canal para um AUX.' }),
]);

/** Permissão e alvo exatos da consulta, no formato da ACL. */
export function concessaoDaConsultaNivel({ mesa, canal, destino }) {
  return destino === PRINCIPAL
    ? { operacao: 'consultar_nivel_canal_mesa', alvo: { mesa, canal } }
    : { operacao: 'consultar_nivel_envio_mesa', alvo: { mesa, canal, saida: destino } };
}
