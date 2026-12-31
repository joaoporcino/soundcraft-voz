import { diagnosticarCenario } from "./diagnostico-cenario.js";

// Processo de um único cenário. Importe só o diagnóstico: o custo se repete a cada referência da aderência.
const [modo, arquivo, nome] = process.argv.slice(2);
try {
  if (modo !== "--executar-cenario" || !arquivo || !nome) throw new Error("uso interno da verificação de aderência");
  process.stdout.write(JSON.stringify(await diagnosticarCenario(arquivo, nome)));
} catch (erro) {
  console.error(`Erro no executor de cenário: ${erro.message}`);
  process.exitCode = 2;
}
