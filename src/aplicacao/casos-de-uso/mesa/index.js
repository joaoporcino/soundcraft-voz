/** API pública do módulo mesa. Os demais casos entram aqui quando quem os importa for migrado. */
export { ajustarProcessamento } from './ajustar-processamento.js';
export { consultarProcessamentos } from './consultar-processamentos.js';
export { ajustarControle } from './ajustar-controle.js';
export { consultarControles } from './consultar-controles.js';
export { comissionarEnvio, NIVEL_COMISSIONAMENTO } from './comissionar-envio.js';
export { consultarMesaLimitada, prazoValido } from './consulta-limitada-mesa.js';
export { ajustarRetornoSimulado, alvoEnvio, envioInicial, GERACAO } from './ajustar-retorno-simulado.js';
export { criarSessaoRetorno, nivelPilotoValido } from './sessao-retorno.js';
export { aplicarMuteContribuicao, normalizarMuteContribuicao, prepararMuteContribuicao } from './definir-mute-contribuicao.js';
export { executarFaderEnvioSimulado } from './fader-envio-simulado.js';
export { definirMuteContribuicoes } from './definir-mute-contribuicao.js';
export { criarConferenciaPatchSalvo } from './conferir-patch-salvo.js';
export { criarSessaoEstadoMesa } from './sessao-estado-mesa.js';
export { executarAjusteSupervisionado } from './executar-ajustes-supervisionados.js';
export { executarAjustesSupervisionados } from './executar-ajustes-supervisionados.js';
export { criarSessaoControleRetorno } from './sessao-controle-retorno.js';
export { criarConferenciaNivelSimulado } from './conferir-capacidade-envio.js';
export { criarSessaoSobreMesaSimulada } from './sessao-retorno-simulado.js';
