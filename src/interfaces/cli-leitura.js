import { fork } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  executarCliComissionamento, executarCliComissionamentoVoz, executarCliControle, executarCliRetornoTexto,
  executarCliSessao, executarCliSimulacao, executarCliTesteVoz, executarCliValidacao,
} from "./cli-piloto.js";
import { criarCliCatalogo } from "./cli-catalogo.js";
import { executarCliObservacaoContinua } from "./cli-observacao-continua.js";
import { executarCliSimulacaoEtapa } from "./cli-simulacao-etapa.js";
import {
  executarCliConsultaInstalacao, executarCliConsultarEscolha, executarCliEscolherRetorno,
  executarCliOpcoesRetorno, executarCliRegistrarMusico, executarCliRegistroInstalacao,
} from "./cli-instalacao.js";
import { criarFachadaOperacoes } from "./dispatch-operacoes.js";
import { consultarServicoEfetivo } from "../composicao/configuracao-servico-voz.js";
import { executarCliResidenteVoz, executarCliEscuta, executarCliTesteEscuta } from "./cli-voz-residente.js";
import { criarCatalogoVozResidente } from "../aplicacao/operacoes/catalogo-voz-residente.js";
import { comporCredencialJev, segredosDoExecutavel } from "../composicao/segredos.js";
import { criarComposicaoPortasMesa } from "../composicao/portas-mesa.js";
import { criarComposicaoInstalacao } from "../composicao/instalacao.js";
import { transcreverAudioLocal } from "../composicao/transcricao-local.js";
import { criarExecutorNivelEnvio } from "../composicao/retorno-texto.js";
import {
  contextoOperadorPiloto, criarCatalogoOperacoesPiloto, OBSERVAR_MESA_PILOTO,
} from "../aplicacao/operacoes/catalogo-operacoes-piloto.js";
import {
  criarComposicaoTerminal, criarOperacoesComuns, criarPortasRegistroVoz, criarRegistroDoAmbiente,
} from "../composicao/terminal.js";
import { ehTerminalLocal } from "../aplicacao/casos-de-uso/acesso/index.js";

const WORKER_PATH = fileURLToPath(new URL("./cli-leitura-worker.js", import.meta.url));
const PRAZO_DESCONEXAO_MS = 500;
const GRACE_TERMINO_MS = 500;
const PRAZO_INICIALIZACAO_MS = 6000;
const PRAZO_SAIDA_MS = 1000;
const TAMANHO_MAXIMO_RESPOSTA = 65_536;

const catalogoPiloto = criarCatalogoOperacoesPiloto({
  observar: observarMesa, acompanharMesa: executarCliObservacaoContinua, validarConfig: executarCliValidacao, simularAjuste: executarCliSimulacao,
  simularSessao: executarCliSessao, controlarRetorno: executarCliControle, comissionarEnvio: executarCliComissionamento,
  testarVoz: executarCliTesteVoz, comissionarVoz: executarCliComissionamentoVoz,
  interpretarRetorno: executarCliRetornoTexto, executarNivelEnvio: criarExecutorNivelEnvio(),
  registrarInstalacao: executarCliRegistroInstalacao, lerInstalacao: executarCliConsultaInstalacao,
  opcoesRetorno: executarCliOpcoesRetorno, simularTrocaEtapa: executarCliSimulacaoEtapa,
  registrarMusico: executarCliRegistrarMusico, escolherRetorno: executarCliEscolherRetorno,
  consultarEscolha: executarCliConsultarEscolha,
  transcreverAudio: executarCliTranscricao,
  erroUsoObservacao: { codigo: 1, resultado: envelopeFalha("argumentos_invalidos") },
});
export function criarFachadaPiloto(registrosAdicionais = []) {
  return criarFachadaOperacoes([
    ...catalogoPiloto, ...criarCatalogoVozResidente({
      simular: executarCliResidenteVoz, escutar: executarCliEscuta, testar: executarCliTesteEscuta,
    }),
    ...criarOperacoesComuns(), ...registrosAdicionais,
  ]);
}

export const fachadaPiloto = criarFachadaPiloto();
const cli = criarCliCatalogo(fachadaPiloto.listar("cli"), { programa: "node src/interfaces/cli-leitura.js" });
const cliSoundcraft = criarCliCatalogo(fachadaPiloto.listar("cli"), {
  programa: "soundcraft", rodape: "Terminal administrativo interativo: soundcraft tui",
});

async function executarCliTranscricao({
  arquivo, modelo, "autorizar-local": consentimento, "prazo-ms": prazoMs,
}, { publicar, sinalAbortar, whisper }) {
  const resultado = await transcreverAudioLocal({
    arquivo, modelo, consentimento, prazoMs, signal: sinalAbortar,
  }, whisper);
  publicar(resultado);
  return ["transcrito", "sem_fala"].includes(resultado.estado) ? 0 : 1;
}

function parametrosLeitura({ endereco, canal, aux, "prazo-ms": prazoObservacaoMs, mesa = "cli-piloto" }) {
  return {
    endereco,
    indiceCanal: canal - 1,
    indiceAux: aux - 1,
    prazoObservacaoMs,
    prazoDesconexaoMs: PRAZO_DESCONEXAO_MS,
    mesa,
  };
}

export function analisarArgumentos(argv) {
  const analise = cli.analisar(argv);
  if (analise.tipo !== "executar" || analise.pedido.operacao !== OBSERVAR_MESA_PILOTO) {
    throw new TypeError("argumentos_invalidos");
  }
  if (!analise.pedido.parametros.endereco || analise.pedido.parametros.mesa !== undefined) {
    throw new TypeError("argumentos_invalidos");
  }
  return parametrosLeitura(analise.pedido.parametros);
}

function ambienteFilho(ambiente) {
  const permitido = new Set(["PATH", "SYSTEMROOT", "WINDIR", "TEMP", "TMP"]);
  return Object.fromEntries(Object.entries(ambiente).filter(([chave]) => permitido.has(chave.toUpperCase())));
}

function esperarFechamento(child, ms) {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) return resolve(true);
    const timer = setTimeout(() => finalizar(false), ms);
    const aoFechar = () => finalizar(true);
    function finalizar(fechou) {
      clearTimeout(timer);
      child.off("close", aoFechar);
      resolve(fechou);
    }
    child.once("close", aoFechar);
  });
}

function envelopeFalha(motivo, encerramento = "incerto") {
  return { observacoes: null, status: null, encerramento, motivo };
}

function respostaValida(resposta) {
  if (!resposta || typeof resposta !== "object" || Array.isArray(resposta)
    || Object.keys(resposta).some((chave) => !["observacoes", "status", "encerramento", "motivo"].includes(chave))
    || !["confirmado", "incerto"].includes(resposta.encerramento)
    || !(resposta.status === null || (typeof resposta.status === "string" && resposta.status.length <= 32))
    || !(resposta.observacoes === null || (resposta.observacoes && typeof resposta.observacoes === "object"
      && !Array.isArray(resposta.observacoes)))) return null;
  const chavesObservacao = ["mute", "fader", "muteEnvio", "nivelEnvio"];
  if (resposta.encerramento === "confirmado" && (resposta.status !== "OPEN" || !resposta.observacoes
    || !chavesObservacao.every((chave) => Object.hasOwn(resposta.observacoes, chave)))) return null;
  if (resposta.observacoes && Object.keys(resposta.observacoes).some((chave) => !chavesObservacao.includes(chave))) return null;
  if (resposta.observacoes) {
    for (const observacao of Object.values(resposta.observacoes)) {
      if (!observacao || typeof observacao !== "object" || Array.isArray(observacao)
        || !["observado", "desconhecido", "desatualizado"].includes(observacao.situacao)
        || typeof observacao.campo !== "string" || observacao.campo.length > 32
        || !observacao.alvo || typeof observacao.alvo !== "object" || Array.isArray(observacao.alvo)
        || Object.keys(observacao.alvo).some((chave) => !["mesa", "canal", "saida"].includes(chave))
        || Object.values(observacao.alvo).some((valor) => typeof valor !== "string" || valor.length > 64)
        || Object.keys(observacao).some((chave) => !["alvo", "campo", "situacao", "valor", "unidade", "geracao", "recebidoEm"].includes(chave))) return null;
      if (observacao.situacao === "observado") {
        if (!(typeof observacao.valor === "boolean" || (typeof observacao.valor === "number" && Number.isFinite(observacao.valor)))
          || (observacao.unidade !== undefined && (typeof observacao.unidade !== "string" || observacao.unidade.length > 32))
          || (observacao.geracao !== undefined && (typeof observacao.geracao !== "string" || observacao.geracao.length > 128))
          || (observacao.recebidoEm !== undefined && !Number.isFinite(observacao.recebidoEm))) return null;
      }
    }
  }
  if (resposta.motivo !== undefined && (typeof resposta.motivo !== "string" || resposta.motivo.length > 64)) return null;
  const observacoes = resposta.observacoes && structuredClone(resposta.observacoes);
  if (observacoes) for (const observacao of Object.values(observacoes)) {
    if (observacao.situacao !== "observado") delete observacao.valor;
  }
  return {
    observacoes,
    status: resposta.status,
    encerramento: resposta.encerramento,
    ...(resposta.motivo ? { motivo: resposta.motivo } : {}),
  };
}

/** Supervisão exposta para testes; produção fixa fork e worker no entrypoint. */
export async function supervisionarLeitura(params, {
  forkProcess = fork,
  workerPath = WORKER_PATH,
  ambiente = process.env,
  prazoMs = params.prazoObservacaoMs + 3000,
  prazoInicializacaoMs = PRAZO_INICIALIZACAO_MS,
  prazoSaidaMs = PRAZO_SAIDA_MS,
  sinalAbortar,
} = {}) {
  let child;
  try {
    child = forkProcess(workerPath, [], {
      cwd: process.cwd(),
      env: ambienteFilho(ambiente),
      shell: false,
      stdio: ["ignore", "ignore", "ignore", "ipc"],
      serialization: "json",
    });
  } catch {
    return { resultado: envelopeFalha("falha_ao_iniciar_processo"), codigo: 1 };
  }

  return new Promise((resolve) => {
    let resposta;
    let pronto = false;
    let erroProcesso = false;
    let duplicada = false;
    let resolvido = false;
    let terminando = false;
    let temporizador;
    let abortListener;
    const limpar = () => {
      clearTimeout(temporizador);
      if (sinalAbortar && abortListener) sinalAbortar.removeEventListener("abort", abortListener);
    };
    const concluir = (resultado, codigo) => {
      if (resolvido) return;
      resolvido = true;
      limpar();
      resolve({ resultado, codigo });
    };
    const terminarAposPrazo = async (motivo) => {
      if (resolvido || terminando) return;
      terminando = true;
      try { child.kill("SIGTERM"); } catch { /* encerramento pode já estar em curso */ }
      const fechouGracioso = await esperarFechamento(child, GRACE_TERMINO_MS);
      if (!fechouGracioso) {
        try { child.kill("SIGKILL"); } catch { /* estado final continua incerto */ }
        await esperarFechamento(child, GRACE_TERMINO_MS);
      }
      concluir(envelopeFalha(motivo), 1);
    };
    const iniciarPrazo = (motivo) => { void terminarAposPrazo(motivo); };
    const armarPrazo = (ms, motivo) => {
      clearTimeout(temporizador);
      temporizador = setTimeout(() => iniciarPrazo(motivo), ms);
    };

    child.on("message", (mensagem, handle) => {
      if (resolvido || terminando) return;
      if (handle !== undefined || resposta !== undefined) { duplicada = true; return; }
      if (!pronto) {
        if (mensagem?.tipo !== "pronto" || Object.keys(mensagem).length !== 1) {
          iniciarPrazo("resposta_ipc_invalida");
          return;
        }
        pronto = true;
        armarPrazo(prazoMs, "prazo_supervisao");
        try { child.send(params, (erro) => { if (erro) iniciarPrazo("falha_ipc"); }); }
        catch { iniciarPrazo("falha_ipc"); }
        return;
      }
      let serializado;
      try { serializado = JSON.stringify(mensagem); } catch { duplicada = true; return; }
      if (Buffer.byteLength(serializado ?? "") > TAMANHO_MAXIMO_RESPOSTA) duplicada = true;
      else {
        resposta = mensagem;
        armarPrazo(prazoSaidaMs, "prazo_encerramento");
      }
    });
    child.once("error", () => { erroProcesso = true; });
    child.once("close", (codigoSaida) => {
      if (resolvido || terminando) return;
      if (erroProcesso) return concluir(envelopeFalha("erro_no_processo"), 1);
      if (duplicada) return concluir(envelopeFalha("resposta_ipc_invalida"), 1);
      if (resposta === undefined) return concluir(envelopeFalha("processo_sem_resposta"), 1);
      if (codigoSaida !== 0) return concluir(envelopeFalha("processo_falhou"), 1);
      const respostaSegura = respostaValida(resposta);
      if (!respostaSegura || !Object.hasOwn(resposta, "observacoes") || !Object.hasOwn(resposta, "status")) {
        return concluir(envelopeFalha("resposta_ipc_invalida"), 1);
      }
      if (respostaSegura.encerramento !== "confirmado") return concluir(respostaSegura, 1);
      concluir(respostaSegura, 0);
    });
    armarPrazo(prazoInicializacaoMs, "prazo_inicializacao");
    if (sinalAbortar) {
      abortListener = () => iniciarPrazo("interrompido");
      if (sinalAbortar.aborted) abortListener();
      else sinalAbortar.addEventListener("abort", abortListener, { once: true });
    }
  });
}

async function observarMesa(parametros, { publicar, forkProcess, workerPath, ambiente, sinalAbortar, cadastros, terminal }) {
  const { endereco, mesa } = parametros;
  const recusar = (motivo) => {
    publicar(envelopeFalha(motivo));
    return 1;
  };
  if ((endereco === undefined) === (mesa === undefined)) return recusar("argumentos_invalidos");
  let conexao;
  if (mesa !== undefined) {
    if (!ehTerminalLocal(terminal)) return recusar("acesso_negado");
    try { conexao = cadastros?.conexaoMesa?.consultar(mesa); }
    catch { return recusar("falha_consulta_conexao"); }
    if (!conexao) return recusar("conexao_mesa_indisponivel");
  }
  const params = parametrosLeitura({ ...parametros, endereco: conexao?.endereco ?? endereco });
  const { resultado, codigo } = await supervisionarLeitura(params, {
    forkProcess, workerPath, ambiente, sinalAbortar,
  });
  publicar({
    ...resultado,
    alvo: {
      mesa: params.mesa,
      endereco: params.endereco,
      canal: params.indiceCanal + 1,
      aux: params.indiceAux + 1,
    },
  });
  return codigo;
}

export async function executarCli(argv, {
  stdin = process.stdin,
  stdout = process.stdout,
  stderr = process.stderr,
  forkProcess = fork,
  workerPath = WORKER_PATH,
  ambiente = process.env,
  segredos,
  fetchJev = globalThis.fetch,
  instalacao = criarComposicaoInstalacao(),
  operacoesMesa,
  processamentos,
  cadastros,
  terminal,
  entradasComputador,
  whisper,
  vozPiloto,
  vozResidente,
  criarSessaoControle,
  registro = criarRegistroDoAmbiente({
    ambiente, banco: cadastros, terminal,
  }),
  portasRegistroVoz = criarPortasRegistroVoz({ ambiente, instalacao, banco: cadastros, terminal, registro }),
  fachada = fachadaPiloto,
  entrada = fachada === fachadaPiloto ? cli : criarCliCatalogo(fachada.listar("cli"), { programa: "soundcraft" }),
  sinalAbortar,
  solicitarSaidaAposPublicar,
} = {}) {
  return entrada.executar(argv, {
    stdout,
    stderr,
    despachar(pedido, publicar) {
      const contexto = {
        stdin, stderr, publicar, interativo: stdin?.isTTY === true && stdout?.isTTY === true && !argv.includes("--json"), forkProcess, workerPath, ambiente, fetchJev, instalacao, whisper, vozPiloto, vozResidente, criarSessaoControle, registro, ...portasRegistroVoz,
        segredos, descreverServicoVoz: (servico) => consultarServicoEfetivo({ servico, ambiente, segredos }).descricao,
        consultarCredencialJev: comporCredencialJev({ ambiente, segredos }).consultarCredencialJev,
        cadastros, terminal, entradasComputador, operador: operacoesMesa?.operador, mesaOperacoes: operacoesMesa?.mesa, fabricaAcesso: operacoesMesa?.fabricaAcesso,
        historicoAjustes: operacoesMesa?.historico, processamentos, sinalAbortar, solicitarSaidaAposPublicar, fachada, ator: contextoOperadorPiloto,
      };
      // A falha do arquivo de cadastro ganha texto legível no stderr; o resultado publicado não muda.
      contexto.publicar = (resultado, textoLegivel) => {
        publicar(resultado, textoLegivel);
        const texto = instalacao.explicarFalha?.(resultado, { caminho: pedido.parametros.repositorio });
        if (texto) stderr.write(texto + "\n");
      };
      return fachada.despachar("cli", { ...pedido, ator: contexto.ator }, contexto);
    },
  });
}

export async function iniciarCli(argv, { nomePublico = false, criarSessaoControle } = {}) {
  const abortar = new AbortController();
  const abortarPorSinal = () => abortar.abort();
  process.once("SIGINT", abortarPorSinal);
  process.once("SIGTERM", abortarPorSinal);
  let saidaAposPublicar = false;
  let portas;
  try {
    const { instalacao, cadastros, operacoesMesa, terminal, entradasComputador } = criarComposicaoTerminal({ ambiente: process.env });
    // As portas só conectam quando um comando as usa.
    const consultarConexao = (mesa) => cadastros.conexaoMesa.consultar(mesa);
    portas = criarComposicaoPortasMesa({ consultarConexao });
    const { processamentos, mesaOperacoes } = portas;
    const codigo = await executarCli(argv, {
      segredos: segredosDoExecutavel(),
      instalacao,
      cadastros,
      operacoesMesa: { ...operacoesMesa, mesa: mesaOperacoes },
      terminal,
      entradasComputador,
      processamentos,
      entrada: nomePublico ? cliSoundcraft : cli,
      criarSessaoControle,
      sinalAbortar: abortar.signal,
      solicitarSaidaAposPublicar: () => { saidaAposPublicar = true; },
    });
    process.exitCode = codigo;
    // Confirma a saída antes de eliminar temporizadores de reconexão do fork.
    if (saidaAposPublicar) process.stdout.write("", () => process.exit(codigo));
  } finally {
    await portas?.encerrar();
    process.removeListener("SIGINT", abortarPorSinal);
    process.removeListener("SIGTERM", abortarPorSinal);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  await iniciarCli(process.argv.slice(2));
}
