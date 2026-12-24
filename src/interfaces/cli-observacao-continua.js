import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { criarSessaoEstadoMesa } from "../aplicacao/casos-de-uso/mesa/index.js";
import { criarCadastroPatchObservado } from "../aplicacao/casos-de-uso/equipamentos/index.js";
import { ehTerminalLocal } from "../aplicacao/casos-de-uso/acesso/index.js";

const WORKER = fileURLToPath(new URL("./cli-observacao-continua-worker.js", import.meta.url));

async function aguardar(fim, prazo) {
  let timer;
  try { return await Promise.race([fim, new Promise((resolver) => { timer = setTimeout(resolver, prazo); })]); }
  finally { clearTimeout(timer); }
}

function comandoDaLinha(linha) {
  if (linha.length > 512) return undefined;
  try {
    const comando = JSON.parse(linha);
    if (!comando || typeof comando !== "object") return undefined;
    const campos = Object.keys(comando);
    if (comando.acao === "confirmar_patch") {
      return campos.length === 2 && typeof comando.proposta === "string" ? comando : undefined;
    }
    return campos.length === 1 && ["consultar_estado", "revisar_patch", "encerrar"].includes(comando.acao)
      ? comando : undefined;
  } catch { return undefined; }
}

export async function executarCliObservacaoContinua({ mesa }, contexto) {
  const { terminal, cadastros, stdin, publicar, sinalAbortar, forkProcess } = contexto;
  const recusar = (motivo) => { publicar({ estado: "recusado", motivo }); return 1; };
  if (!ehTerminalLocal(terminal)) return recusar("acesso_negado");
  if (!cadastros?.conexaoMesa || !cadastros?.patchMesa) return recusar("cadastros_indisponiveis");
  let conexao;
  try { conexao = cadastros.conexaoMesa.consultar(mesa); }
  catch { return recusar("falha_consulta"); }
  if (!conexao) return recusar("conexao_nao_encontrada");
  if (sinalAbortar?.aborted) return recusar("interrompido");

  const estado = criarSessaoEstadoMesa({ mesa, publicar });
  const cadastro = criarCadastroPatchObservado({
    conexao, repositorio: cadastros.patchMesa, consultarObservacoes: estado.consultarPatch, gerarId: randomUUID,
  });
  let processo;
  try { processo = forkProcess(WORKER, [], { execArgv: [], stdio: ["ignore", "ignore", "ignore", "ipc"] }); }
  catch { return recusar("worker_indisponivel"); }

  const fim = Promise.withResolvers();
  const linhas = createInterface({ input: stdin, crlfDelay: Infinity, terminal: false });
  const interromper = () => linhas.close();
  let pronto = false;
  let fechando = false;
  let falha = false;
  let encerrou = false;
  let forcado = false;
  function falhar() { falha = true; interromper(); }
  const prazo = setTimeout(falhar, 6000);
  processo.once("error", falhar);
  processo.once("close", (codigo) => {
    encerrou = true;
    if (!fechando || codigo !== 0) falhar();
    fim.resolve(codigo);
  });
  processo.on("message", (evento) => {
    if (fechando) return;
    if (evento?.tipo === "pronto" && !pronto) {
      pronto = true;
      clearTimeout(prazo);
      processo.send({ tipo: "iniciar", conexao }, (erro) => { if (erro) falhar(); });
    } else if (pronto) {
      estado.receber(evento);
    }
  });
  sinalAbortar?.addEventListener("abort", interromper, { once: true });
  try {
    for await (const linha of linhas) {
      if (falha || sinalAbortar?.aborted) break;
      const comando = comandoDaLinha(linha);
      if (comando?.acao === "encerrar") break;
      if (comando?.acao === "consultar_estado") publicar(estado.consultar());
      else if (comando?.acao === "confirmar_patch") publicar(cadastro.confirmar(comando.proposta));
      else if (comando?.acao === "revisar_patch") {
        try { publicar(cadastro.revisar()); }
        catch { publicar({ estado: "recusado", motivo: "falha_consulta" }); }
      } else publicar({ estado: "recusado", motivo: "comando_invalido" });
    }
  } catch { falha = true; }
  finally {
    fechando = true;
    clearTimeout(prazo);
    sinalAbortar?.removeEventListener("abort", interromper);
    linhas.close();
    if (processo.connected) processo.send({ tipo: "parar" }, () => {});
    await aguardar(fim.promise, 1200);
    if (!encerrou) {
      forcado = true;
      processo.kill();
      await aguardar(fim.promise, 1000);
    }
    estado.invalidar();
  }
  publicar({ estado: "encerrado", mesa, motivo: !encerrou ? "encerramento_incerto"
    : forcado ? "encerramento_forcado" : falha ? "falha_worker" : "sessao_finalizada" });
  return !encerrou || forcado || falha ? 1 : 0;
}
