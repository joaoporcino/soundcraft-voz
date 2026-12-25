import { createServer } from "node:net";
import { once } from "node:events";

// O sistema libera o nome quando o processo termina, inclusive após uma queda.
const nome = process.platform === "win32" ? "\\\\.\\pipe\\soundcraft-voz" : "\0soundcraft-voz";

export async function reservarEscuta() {
  const servidor = createServer((cliente) => cliente.destroy());
  try {
    servidor.listen(nome);
    await once(servidor, "listening");
  } catch (erro) {
    if (erro.code === "EADDRINUSE") return null;
    throw erro;
  }
  return () => new Promise((resolver) => servidor.close(resolver));
}
