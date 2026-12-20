import { existsSync } from "node:fs";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import { criarMesaUiSimulada, ESTADO_BASE } from "../test/fixtures/mesa-ui-simulada.js";

const { values: o } = parseArgs({
  options: {
    porta: { type: "string", default: "8080" },
    host: { type: "string", default: "127.0.0.1" },
    estado: { type: "string" },
    traco: { type: "string" },
    persistir: { type: "string" },
    registro: { type: "string" },
    eco: { type: "boolean", default: false },
    "atraso-ms": { type: "string", default: "0" },
    "derrubar-apos": { type: "string" },
  },
});

const origem = o.estado ?? (o.persistir && existsSync(o.persistir) ? o.persistir : ESTADO_BASE);
const mesa = criarMesaUiSimulada({
  estado: origem,
  traco: o.traco ?? null,
  eco: o.eco,
  atrasoMs: Number(o["atraso-ms"]),
  derrubarAposComandos: o["derrubar-apos"] === undefined ? null : Number(o["derrubar-apos"]),
  registro: o.registro ?? null,
  persistirEm: o.persistir ?? null,
});
const porta = await mesa.listen({ porta: Number(o.porta), host: o.host });
console.log(`Mesa Ui simulada em ws://${o.host}:${porta} (${o.traco ? "traço: " + o.traco : "estado: " + origem})`);
console.log(o.traco ? "Comando: sair" : "Comandos: set <caminho> <valor> | get <caminho> | derrubar | salvar | sair");

const entrada = createInterface({ input: process.stdin });
async function encerrar() {
  mesa.salvar();
  await mesa.close();
  process.exit(0);
}
entrada.on("line", (texto) => {
  const [cmd, caminho, ...resto] = texto.trim().split(/\s+/);
  if (cmd === "sair") return encerrar();
  if (o.traco) return;
  if (cmd === "set" && caminho && resto.length) {
    const bruto = resto.join(" ");
    mesa.alterar(caminho, Number.isNaN(Number(bruto)) || bruto === "" ? bruto : Number(bruto));
  } else if (cmd === "get" && caminho) console.log(mesa.ler(caminho));
  else if (cmd === "derrubar") mesa.derrubarClientes();
  else if (cmd === "salvar") mesa.salvar(o.persistir ?? "mesa-ui-simulada.json");
});
process.on("SIGINT", encerrar);
