import { iniciarCli } from "../../src/interfaces/cli-leitura.js";
import { criarSessaoRetornoSoundcraftSimulada } from "../../src/aplicacao/composicao-controle-retorno.js";

await iniciarCli(process.argv.slice(2), {
  criarSessaoControle({ config, prazoMs }) {
    return criarSessaoRetornoSoundcraftSimulada({
      config, prazoMs,
      consultarCapacidades({ canal, aux, geracao }) {
        return [{
          mesa: { tipo: "modelo.equipamento_mesa", id: config.mesa.endereco, escopo: "simulacao" },
          recurso: `envio:${canal}:${aux}`,
          operacao: { id: "nivel_envio", direcao: "escrita" },
          contextoAvaliacao: { adapter: "soundcraft-ui-fork", geracao },
          suporteMesa: "suportado", suporteAdapter: "suportado",
          restricoes: { unidade: "linear", minimo: 0, maximo: 1 },
          evidencia: [{ origem: "fixture", metodo: "simulacao", afirmacao: "Suporte do simulador", escopo: {} }],
        }];
      },
      verificarEvidencias: (itens) => itens.every(({ origem }) => origem === "fixture"),
    });
  },
});
