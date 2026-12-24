// Liga worker, adapter e domínio para o teste de ponta a ponta em pytest. Só usa módulos sem dependências npm.
import { criarAnalisadorEspectral } from "../../src/integracoes/adapters/analisador-espectral-local.js";
import { sugerirEqualizacao } from "../../src/dominio/analise/sugestao-equalizacao.js";
import { avisarMicrofonia } from "../../src/dominio/analise/aviso-microfonia.js";

const [python, modo, arquivo, duracaoS] = process.argv.slice(2);
const analisador = criarAnalisadorEspectral({ python, prazoMs: 60_000 });
const pedido = { arquivo, taxaHz: 48000, canal: 1, duracaoS: Number(duracaoS) };
const medido = await (modo === "espectro" ? analisador.medirEspectro(pedido) : analisador.medirQuadros(pedido));

let calculo = null;
if (medido.estado === "medido") {
  const plano = [40, 16000].map((frequenciaHz) => ({ frequenciaHz, nivelDb: 0 }));
  calculo = modo === "espectro" ? sugerirEqualizacao({ medicao: medido.medicao, alvo: plano }) : avisarMicrofonia(medido);
}
process.stdout.write(JSON.stringify({ estado: medido.estado, motivo: medido.motivo, calculo }));
