/**
 * Acompanha o que vai ao intérprete e o que volta, sem mudar nenhum dos dois. As contagens e as respostas saem
 * sem rótulo nem frase; `estado` é o conteúdo enviado, que só a gravação consentida pode guardar.
 * Contrato: docs/especificacoes/aplicacao/avaliacao-comandos-voz.md#contexto-respostas-e-conferência.
 */
import { createHash } from "node:crypto";

const INDEFINIDO = "indefinido";
/** Perguntas de lista fechada: a escolha não pode trazer nome dito nem ID de cadastro. */
const FECHADAS = new Set(["operacao", "direcao", "quantidade", "estado"]);
const ALVOS = new Set(["canal", "destino", "saida", "efeito", "fonte", "grupo"]);

/** Muda quando muda o texto fixo das perguntas, e não com o pedido. */
const versaoDasInstrucoes = (questions) => createHash("sha256")
  .update(JSON.stringify(Object.entries(questions).map(([id, { instructions }]) => [id, instructions])))
  .digest("hex").slice(0, 12);

/** O nome da pergunta vem do contrato da operação; só a forma é ajustada ao registro. */
const nomeDaPergunta = (id) => id.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^[^a-z]+/, "").slice(0, 64) || "outra";

function resumirResposta([pergunta, { choice, confidence, noul }], som) {
  const confianca = confidence ?? noul;
  const escolha = pergunta === "operacao" || (som && FECHADAS.has(pergunta)) ? choice
    : som && ALVOS.has(pergunta) ? (choice === INDEFINIDO ? INDEFINIDO : "oferecido") : undefined;
  return { pergunta: nomeDaPergunta(pergunta), ...(escolha !== undefined && { escolha: String(escolha) }),
    ...(confianca !== undefined && { confianca }) };
}

/** O mesmo provedor, avisando `enviado` e `respondido` de `medicao`; falha na observação não chega ao pedido. */
export function observarInterprete(provedor, medicao) {
  if (!medicao) return provedor;
  const avisar = (nome, dados) => { try { medicao[nome](dados()); } catch { /* só observação */ } };
  return Object.freeze({
    ...provedor,
    consultar(envio, opcoes) {
      avisar("enviado", () => {
        const { state, questions } = envio;
        const { destinos, canais, operacao } = state;
        return {
          ...(operacao !== undefined && { operacao }), instrucao: versaoDasInstrucoes(questions),
          bytes_enviados: Buffer.byteLength(JSON.stringify(envio), "utf8"),
          oferta: { ...(canais && { canais: canais.length }), ...(destinos && { destinos: destinos.length }),
            // As duas opções a mais são encerrar o plano e a dúvida.
            ...(questions.operacao && { operacoes: Object.keys(questions.operacao.criteria).length - 2 }) },
          estado: state,
        };
      });
      return provedor.consultar(envio, opcoes);
    },
    /** Só a resposta já validada chega aqui. */
    traduzir(rodada, resposta) {
      const som = Array.isArray(rodada.projecao.destinos);
      avisar("respondido", () => Object.entries(resposta.answers).map((item) => resumirResposta(item, som)));
      return provedor.traduzir(rodada, resposta);
    },
  });
}
