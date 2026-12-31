/** Liga as perguntas sobre a mesa, reconhecidas localmente, às portas de leitura e à ACL de quem falou. */
import { candidatosDoCadastro, candidatosDoPiloto, consultarMesaPorVoz } from "../aplicacao/casos-de-uso/voz/index.js";
import { executarOperacaoMesa } from "../aplicacao/operacoes/executor-operacoes-mesa.js";
import { CONSULTAR_NIVEL, concessaoDaConsultaNivel } from "../dominio/mesa/consulta-nivel.js";
import { analisarPerguntaMesa } from "../harness/perguntas-mesa.js";
import { comporAcessoPessoa } from "./acesso-pessoa.js";

/** Só os métodos que leem: a consulta não recebe como escrever. */
function portasDeLeitura({ mesaOperacoes, processamentos }) {
  return {
    mesa: Object.freeze({ observar: (alvo) => mesaOperacoes.observar(alvo) }),
    processamentos: processamentos && Object.freeze({
      observar: (alvo) => processamentos.observar(alvo),
      observarControles: (pedido) => processamentos.observarControles(pedido),
    }),
  };
}

function concessaoDe({ operacao, canal, destino }, mesa) {
  if (operacao === CONSULTAR_NIVEL) return concessaoDaConsultaNivel({ mesa, canal, destino });
  return { operacao, alvo: canal ? { mesa, canal } : { mesa } };
}

/** `habilitada` é falso fora da simulação: a pergunta é reconhecida e recusada sem ler a mesa. */
export function criarLeituraMesaVoz({ banco, portas, mesa, habilitada }) {
  const leitura = portasDeLeitura(portas);

  return Object.freeze({
    /** Sem retrato do cadastro valem só os números; a permissão é conferida na execução. */
    reconhecer({ config, pessoa, vinculo: entrada, texto, conferirOrigem, conferirEntrada }) {
      if (typeof texto !== "string") return { tipo: "nenhuma" };
      const operador = entrada?.ator?.tipo === "entrada" ? entrada.ator : pessoa;
      let acesso;
      let candidatos = {};
      let revisoes;
      try {
        acesso = comporAcessoPessoa({ banco, operador, mesa: leitura.mesa, historico: new Map(), conferirOrigem, conferirEntrada });
        const vinculo = config?.pessoas.find(({ id }) => id === pessoa);
        const retrato = acesso.operacoesMesa.fabricaAcesso.retratar(operador, (evento, proprios) => (
          vinculo ? candidatosDoPiloto(config, vinculo, mesa) : candidatosDoCadastro(banco, mesa, evento, proprios)));
        candidatos = retrato.alvos;
        revisoes = retrato.revisoes;
      } catch { /* sem revisões a execução nega */ }
      const proprio = candidatos.proprio && Number(candidatos.proprio.slice(4));
      const pergunta = analisarPerguntaMesa(texto, { canais: candidatos.canais, proprio });
      return pergunta.tipo === "consulta" ? { ...pergunta, comando: { pergunta, acesso, operador, revisoes } } : pergunta;
    },

    async executar({ pergunta: { tipo: _tipo, ...pergunta }, acesso, operador, revisoes }, sinal) {
      const fabricaAcesso = acesso?.operacoesMesa.fabricaAcesso;
      const permitido = () => revisoes !== undefined
        && fabricaAcesso(revisoes).permite({ ator: operador, ...concessaoDe(pergunta, mesa) }) === true;
      const { operacao, canal, destino } = pergunta;
      return consultarMesaPorVoz({ pergunta, sinal }, {
        permitido,
        vigente: () => permitido() && acesso.acl.revalidar(revisoes),
        motivoDaRecusa: () => fabricaAcesso?.motivoDaRecusa(),
        consultar: () => (habilitada ? executarOperacaoMesa({
          operacao, ator: operador, sinal, acesso: fabricaAcesso(revisoes), ...leitura,
          parametros: { mesa, ...(canal && { canal }), ...(destino && { destino }) },
        }) : { estado: "indisponivel", motivo: "mesa_fora_da_simulacao" }),
      });
    },
  });
}
