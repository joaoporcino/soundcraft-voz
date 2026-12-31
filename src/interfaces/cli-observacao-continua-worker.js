import { validarParametrosConexaoMesa } from "../dominio/instalacao/conexao-mesa.js";
import { criarObservacaoContinua } from "../composicao/observacao-continua.js";

const iniciarObservacao = criarObservacaoContinua({ publicar: enviar });
let parar;
let fechando = false;
function enviar(mensagem) {
  if (process.connected) process.send(mensagem, (erro) => { if (erro) process.exit(1); });
}

async function encerrar() {
  if (fechando) return;
  fechando = true;
  setTimeout(() => process.exit(1), 750).unref();
  try { await parar?.(); process.exit(0); }
  catch { process.exit(1); }
}

process.on("message", (mensagem) => {
  if (mensagem?.tipo === "parar") { void encerrar(); return; }
  if (fechando || parar || mensagem?.tipo !== "iniciar") { process.exit(1); return; }
  try {
    const { mesa, endereco } = validarParametrosConexaoMesa(mensagem.conexao);
    parar = iniciarObservacao({ mesa, endereco });
  } catch { process.exit(1); }
});
// Ctrl+C chega a todo o console: quem observa decide quando encerrar.
process.on("SIGINT", () => {});
process.on("disconnect", () => { void encerrar(); });
enviar({ tipo: "pronto" });
