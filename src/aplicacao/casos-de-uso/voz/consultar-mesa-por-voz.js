/**
 * Pergunta sobre o estado da mesa feita por voz: uma leitura, resposta escrita e nenhuma escrita. A frase já chega
 * reconhecida. Contrato: docs/especificacoes/aplicacao/leitura-mesa-voz.md.
 */
import { fraseDaLeitura, fraseSemLeitura } from "./apoio/frase-da-leitura.js";

const numeroDe = (id) => Number(/-(\d+)$/.exec(id ?? "")?.[1]);

/** O histórico guarda o par só quando o destino é um AUX. */
const alvoDoHistorico = ({ canal, destino }) => (Number.isInteger(numeroDe(destino)) && numeroDe(canal) >= 1 && numeroDe(canal) <= 24
  && numeroDe(destino) >= 1 && numeroDe(destino) <= 10
  ? { destino: { canal: numeroDe(canal), aux: numeroDe(destino) } } : {});

/**
 * Portas: `permitido()` confere origem, evento e permissão do alvo agora; `vigente()` acrescenta que nada mudou
 * desde o reconhecimento; `consultar()` despacha a operação uma vez pelo executor.
 */
export async function consultarMesaPorVoz({ pergunta, sinal }, { permitido, vigente, consultar, motivoDaRecusa = () => undefined }) {
  const { operacao } = pergunta;
  const base = { intencao: "consultar", ...alvoDoHistorico(pergunta) };
  if (sinal?.aborted) return { estado: "cancelado" };
  if (!permitido()) return { estado: "negado", ...motivoDaRecusa(), ...base };
  const lido = await consultar();
  if (sinal?.aborted) return { estado: "cancelado" };
  if (lido.estado === "negado" || !vigente()) return { estado: "recusado", motivo: "consulta_nao_autorizada", ...base };

  const frase = lido.estado === "consultado" ? fraseDaLeitura(pergunta, lido) : undefined;
  const estado = lido.estado === "consultado" && !frase ? "indisponivel" : lido.estado;
  const motivo = lido.motivo ?? (estado === "indisponivel" ? "leitura_falhou" : undefined);
  return {
    estado, ...(motivo && { motivo }), ...base,
    acoes: [{ posicao: 1, operacao_id: operacao, estado, ...(motivo && { motivo }),
      consulta: { frase: frase ?? fraseSemLeitura(pergunta) } }],
    // Conferido de novo imediatamente antes de publicar.
    verificarConsulta: () => !sinal?.aborted && vigente(),
  };
}
