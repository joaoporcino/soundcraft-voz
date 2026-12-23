import { setTimeout as esperar } from 'node:timers/promises';
import { enviarNivelAbsolutoCanalSoundcraft } from '../../src/integracoes/adapters/soundcraft-ui-fader-canal.js';
import { enviarNivelAbsolutoEnvioSoundcraft } from '../../src/integracoes/adapters/soundcraft-ui-fader-envio.js';
import { enviarMuteCanalSoundcraft } from '../../src/integracoes/adapters/soundcraft-ui-mute.js';

const numeroDe = (id) => Number(id.split('-')[1]);
const prefixo = ({ canal, saida }) => (saida === 'principal'
  ? `i.${numeroDe(canal) - 1}` : `i.${numeroDe(canal) - 1}.aux.${numeroDe(saida) - 1}`);
const chaveNivel = (alvo) => `${prefixo(alvo)}.${alvo.saida === 'principal' ? 'mix' : 'value'}`;
const chaveMute = (alvo) => `${prefixo(alvo)}.mute`;

/**
 * Porta de mesa só para teste, em pontos, sobre a mesa Ui simulada. Usa os adapters de nível e de mute da
 * principal; o mute de AUX não tem adapter e usa a fachada da biblioteca.
 */
export function criarPortaMesaPontos({ simulador, ui, chamadas }) {
  const conexaoPronta = () => ui.conn.status === 'OPEN';
  const revisao = (alvo) => `${simulador.ler(chaveNivel(alvo))}|${simulador.ler(chaveMute(alvo))}`;
  async function aguardarValor(chave, valor) {
    const limite = Date.now() + 2000;
    while (simulador.ler(chave) !== valor && Date.now() < limite) await esperar(5);
    return simulador.ler(chave) === valor ? 'aplicado_simulado' : 'resultado_desconhecido';
  }
  return {
    async observar(alvo) {
      chamadas.push(['observar', alvo]);
      return {
        suportado: true, revisao: revisao(alvo), unidade: 'pontos', minimo: 0, maximo: 100,
        nivel: Number((simulador.ler(chaveNivel(alvo)) * 100).toPrecision(15)),
        mute: simulador.ler(chaveMute(alvo)) === 1,
        topologia: { estado: 'resolvida', vinculo_estereo: false, modo_matriz: false },
      };
    },
    async aplicarNivel({ alvo, nivel, revisao: esperada }) {
      chamadas.push(['aplicarNivel', alvo, nivel]);
      if (esperada !== revisao(alvo)) return 'conflito';
      const valor = Number((nivel.valor / 100).toPrecision(15));
      const solicitacao = { solicitacaoId: 's', tentativaId: 't', valor };
      if (alvo.saida === 'principal') {
        enviarNivelAbsolutoCanalSoundcraft(
          { ...solicitacao, alvo: { tipo: 'modelo.canal', mesa: alvo.mesa, canal: alvo.canal } },
          { mixer: ui, conexaoPronta, resolverCanal: () => numeroDe(alvo.canal), nivelCanalSuportado: () => true },
        );
      } else {
        enviarNivelAbsolutoEnvioSoundcraft({ ...solicitacao, alvo: { tipo: 'modelo.envio', ...alvo } }, {
          mixer: ui, conexaoPronta, resolverCanal: () => numeroDe(alvo.canal), resolverAux: () => numeroDe(alvo.saida),
          nivelEnvioSuportado: () => true, escopoCompleto: () => true,
        });
      }
      return aguardarValor(chaveNivel(alvo), valor);
    },
    async aplicarMute({ alvo, mute, revisao: esperada }) {
      chamadas.push(['aplicarMute', alvo, mute]);
      if (esperada !== revisao(alvo)) return 'conflito';
      if (alvo.saida === 'principal') {
        enviarMuteCanalSoundcraft(
          { solicitacaoId: 's', tentativaId: 't', alvo: { tipo: 'modelo.canal', id: alvo.canal, escopo: alvo.mesa }, mute },
          { mixer: ui, conexaoPronta, resolverCanal: ({ id }) => numeroDe(id) },
        );
      } else {
        ui.aux(numeroDe(alvo.saida)).input(numeroDe(alvo.canal)).setMute(mute);
      }
      return aguardarValor(chaveMute(alvo), Number(mute));
    },
  };
}
