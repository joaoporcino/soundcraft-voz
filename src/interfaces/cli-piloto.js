import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
import { once } from "node:events";
import { obterCredencialJev } from "../composicao/segredos.js";
import { criarAcessoRestauracaoPiloto } from "../composicao/acesso-restauracao-piloto.js";
import { registrarDesfechoPiloto } from "../aplicacao/casos-de-uso/voz/index.js";
import { ajustarRetornoSimulado, criarSessaoRetornoSimulado } from "../composicao/retorno-simulado.js";
import { criarInterpretadorRetornoTexto } from "../composicao/retorno-texto.js";
import { criarLeitorConfiguracaoPiloto } from "../composicao/configuracao-piloto.js";

const configuracao = criarLeitorConfiguracaoPiloto();

export async function executarCliValidacao({ config: caminho }, { publicar }) {
  const { config, ...falha } = await configuracao.ler(caminho);
  if (!config) {
    publicar(falha);
    return 1;
  }
  if (!configuracao.bibliotecaCompativel(config)) {
    publicar({ estado: "biblioteca_incompativel", campo: "mesa.biblioteca" });
    return 1;
  }
  const { teto, passo_maximo, comandos_por_minuto } = config.travas;
  publicar({
    estado: "configuracao_valida",
    pessoas: configuracao.paresConfigurados(config),
    travas: { teto, passo_maximo, comandos_por_minuto },
  });
  return 0;
}

function parametrosVoz({
  config: arquivo, pessoa, dispositivo, api, taxa, "duracao-ms": duracao,
  "nivel-simulado": nivelSimulado, "prazo-ms": prazoMs,
  "autorizar-local": autorizarLocal, "autorizar-jev": autorizarJev,
}, ambiente, sinal) {
  return {
    arquivo, pessoa, dispositivo, api, taxa, duracao, nivelSimulado, prazoMs, autorizarLocal, autorizarJev,
    python: ambiente.SOUNDCRAFT_PYTHON, modelo: ambiente.SOUNDCRAFT_PARAKEET_MODELO,
    pythonCaptura: ambiente.SOUNDCRAFT_PYTHON_CAPTURA, sinal,
  };
}

function dependenciasVoz({ vozPiloto, fetchJev, ambiente, segredos, stderr }) {
  return {
    ...vozPiloto, fetchImpl: fetchJev, obterCredencial: () => obterCredencialJev({ ambiente, segredos }),
    avisarInicio: () => stderr.write("Captura aberta. Fale durante a janela configurada.\n"),
  };
}

/** Laço do cadastro por voz, com os limites explícitos do ambiente; recusa antes de abrir a captura. */
async function lacoDeCadastro({ publicar, ambiente, registro, cadastros }) {
  const { montarLacoCadastroVoz } = await import("../composicao/voz-cadastro.js");
  const montado = montarLacoCadastroVoz({ banco: cadastros, ambiente, registro });
  if (montado.falha) {
    publicar(montado.falha);
    return null;
  }
  return montado;
}

/** Laço do pedido de som sobre a mesa simulada; recusa antes de abrir a captura. */
async function lacoDeMesa({ config: arquivo }, { publicar, ambiente, cadastros }) {
  const { criarLacoVozMesa } = await import("../composicao/voz-mesa.js");
  const montado = await criarLacoVozMesa({ arquivo, banco: cadastros, ambiente,
    // Mesa sempre simulada: limite gravado vale, limite ausente não restringe.
    limitesNivel: { limites: cadastros?.servicoVoz?.consultar().limites ?? {}, exigido: false } });
  if (montado.falha) {
    publicar(montado.falha);
    return null;
  }
  return montado;
}

export async function executarCliTesteVoz(args, contexto) {
  if (args.laco !== true) return testarVozPelaCli(args, contexto);
  if (args.cadastro === true) {
    contexto.publicar({ estado: "recusado", motivo: "escolha_laco_ou_cadastro" });
    return 1;
  }
  const montado = await lacoDeMesa(args, contexto);
  if (!montado) return 1;
  try { return await testarVozPelaCli(args, contexto, montado.laco); }
  finally { await montado.encerrar(); }
}

async function testarVozPelaCli(args, contexto, lacoDaMesa) {
  const cadastro = args.cadastro === true ? await lacoDeCadastro(contexto) : undefined;
  if (cadastro === null) return 1;
  try { return await testarComLaco(args, contexto, cadastro?.laco, lacoDaMesa); }
  finally { await cadastro?.encerrar(); }
}

async function testarComLaco(args, contexto, cadastro, lacoDaMesa) {
  const { publicar, ambiente, sinalAbortar, registro } = contexto;
  // O cadastro por voz também é registrado sem evento atual, no contexto do evento padrão.
  const abertura = cadastro ? await abrirRegistroCadastro(registro, publicar) : await abrirRegistro(registro, publicar);
  if (!abertura) return 1;
  const laco = cadastro ?? lacoDaMesa;
  const { testarVozPiloto } = await import("../composicao/voz-piloto.js");
  const resultado = await testarVozPiloto(parametrosVoz(args, ambiente, sinalAbortar), {
    ...dependenciasVoz(contexto), gravarHistorico: abertura.gravar, ...(laco ? { laco } : {}),
    // Só é lido quando --dispositivo e --api são omitidos.
    entradaVinculada: { vinculos: contexto.cadastros?.entradasComputador, descoberta: contexto.entradasComputador },
  });
  const { prepararDivulgacaoConsulta } = await import("../aplicacao/casos-de-uso/voz/index.js");
  const publicavel = prepararDivulgacaoConsulta(resultado);
  publicar(publicavel);
  // Como nos comandos de mesa, pelo laço um valor que já estava na mesa também é sucesso.
  const sucesso = ["aplicado_simulado", "concluido", "sem_fala", "sem_comando", ...(lacoDaMesa ? ["sem_alteracao", "consultado"] : [])];
  return !publicavel.registro && sucesso.includes(publicavel.estado) ? 0 : 1;
}

export async function executarCliRetornoTexto({
  "texto-pedido": texto, "prazo-ms": prazoMs, "autorizar-jev": autorizarJev,
}, { publicar, ambiente, segredos, fetchJev, sinalAbortar, solicitarSaidaAposPublicar, fachada, ator }) {
  const interpretar = criarInterpretadorRetornoTexto({
    ambiente, fetchImpl: fetchJev, obterCredencial: () => obterCredencialJev({ ambiente, segredos }),
    aoPossuirTransporte: solicitarSaidaAposPublicar, fachada, ator,
  });
  const resultado = await interpretar({
    texto, prazoMs, autorizarJev, sinal: sinalAbortar,
    portaJevLocal: ambiente.SOUNDCRAFT_JEV_PORTA_LOCAL,
  });
  publicar(resultado);
  const sucesso = resultado.estado === "sem_comando"
    || (["observado", "sem_alteracao"].includes(resultado.estado) && resultado.encerramento === "confirmado");
  return sucesso ? 0 : 1;
}

export async function executarCliSimulacao({
  config: caminho, pessoa, fonte, nivel, "nivel-simulado": nivelSimulado,
}, { publicar, sinalAbortar }) {
  const config = await configuracao.carregar(caminho);
  let resultado;
  try {
    resultado = await ajustarRetornoSimulado({ config, pessoa, fonte, nivel, nivelSimulado, sinal: sinalAbortar });
  } catch {
    resultado = { estado: "falha_execucao" };
  }
  publicar(resultado);
  return resultado.estado === "aplicado_simulado" ? 0 : 1;
}

async function abrirRegistroCadastro(registro, publicar) {
  try { return { gravar: await registro?.iniciarGravacaoCadastro() }; }
  catch {
    publicar({ estado: "recusado", motivo: "registro_indisponivel" });
    return null;
  }
}

async function abrirRegistro(registro, publicar) {
  try { return { gravar: await registro?.iniciarGravacao() }; }
  catch (erro) {
    publicar({ estado: ["acesso_negado", "cadastros_indisponiveis"].includes(erro.message) ? erro.message : "falha_registro" });
    return null;
  }
}

function registrarLinha({ comando, resultado, data, origem, pedidoId }, gravar) {
  return registrarDesfechoPiloto({
    comando, resultado, data, origem, pedidoId, ciclos: [
      { etapa: "entrada", instante: data, resultado: "recebido" },
      { etapa: "execucao", instante: new Date().toISOString(), resultado: resultado.estado, motivo: resultado.motivo },
    ],
  }, gravar);
}

export async function executarCliSessao({
  config: caminho, "nivel-simulado": nivelSimulado,
}, { stdin, publicar, sinalAbortar, registro, cadastros, terminal }) {
  const config = await configuracao.carregar(caminho);
  const criarAcessoRestauracao = criarAcessoRestauracaoPiloto({ banco: cadastros, terminal });
  const sessao = criarSessaoRetornoSimulado({ config, nivelSimulado, criarAcessoRestauracao });
  if (!sessao) {
    publicar({ estado: "configuracao_invalida" });
    return 1;
  }
  if (sinalAbortar?.aborted) return 1;
  const abertura = await abrirRegistro(registro, publicar);
  if (!abertura || sinalAbortar?.aborted) return 1;

  const linhas = createInterface({ input: stdin, crlfDelay: Infinity, terminal: false });
  const interromper = () => linhas.close();
  sinalAbortar?.addEventListener("abort", interromper, { once: true });
  let codigo = 0;
  try {
    for await (const linha of linhas) {
      if (sinalAbortar?.aborted) break;
      let comando;
      try { comando = JSON.parse(linha); } catch { comando = null; }
      const data = new Date().toISOString();
      const pedidoId = randomUUID();
      const resultado = await sessao.executar(comando, sinalAbortar, pedidoId).catch(() => ({ estado: "falha_execucao" }));
      const resposta = await registrarLinha({ comando, resultado, data, pedidoId, origem: "simulacao" }, abertura.gravar);
      publicar(resposta);
      if (resposta.registro || !["aplicado_simulado", "observado"].includes(resultado.estado)) codigo = 1;
    }
  } catch {
    publicar({ estado: "falha_execucao" });
    codigo = 1;
  } finally {
    sinalAbortar?.removeEventListener("abort", interromper);
    linhas.close();
  }
  return sinalAbortar?.aborted ? 1 : codigo;
}

export async function executarCliComissionamentoVoz(args, contexto) {
  const { publicar, solicitarSaidaAposPublicar, sinalAbortar, cadastros, terminal, ambiente } = contexto;
  const { mesa, "revisao-conexao": revisao, canal, aux, firmware, "autorizar-teste": autorizarTeste, "prazo-ms": prazoMs } = args;
  const { comissionarVozPiloto } = await import("../composicao/voz-piloto.js");
  solicitarSaidaAposPublicar?.();
  const resultado = await comissionarVozPiloto({
    ...parametrosVoz(args, ambiente, sinalAbortar),
    alvo: { mesa, revisao, canal, aux, firmware, autorizarTeste, prazoMs },
  }, {
    ...dependenciasVoz(contexto), cadastros, terminal,
    // Só é lido quando --dispositivo e --api são omitidos.
    entradaVinculada: { vinculos: cadastros?.entradasComputador, descoberta: contexto.entradasComputador },
  });
  publicar(resultado);
  return resultado.estado === "comprovado" ? 0 : 1;
}

export async function executarCliComissionamento({
  mesa, "revisao-conexao": revisao, canal, aux, firmware, "autorizar-teste": autorizarTeste, "prazo-ms": prazoMs,
}, { publicar, solicitarSaidaAposPublicar, sinalAbortar, cadastros, terminal }) {
  const { executarComissionamentoEnvio } = await import("../composicao/comissionamento-envio.js");
  solicitarSaidaAposPublicar?.();
  const resultado = await executarComissionamentoEnvio({
    mesa, revisao, canal, aux, firmware, autorizarTeste, prazoMs, sinal: sinalAbortar,
  }, { cadastros, terminal });
  publicar(resultado);
  return resultado.estado === "comprovado" ? 0 : 1;
}

export async function executarCliControle({
  config: caminho, "prazo-ms": prazoMs,
}, { stdin, publicar, sinalAbortar, solicitarSaidaAposPublicar, criarSessaoControle, registro, cadastros, terminal }) {
  const config = await configuracao.carregar(caminho);
  if (sinalAbortar?.aborted) return 1;
  const { criarSessaoRetornoSupervisionada } = await import("../composicao/controle-retorno.js");
  const criarAcessoRestauracao = criarAcessoRestauracaoPiloto({ banco: cadastros, terminal });
  const sessao = (criarSessaoControle ?? criarSessaoRetornoSupervisionada)({ config, prazoMs, criarAcessoRestauracao });
  if (!sessao) {
    publicar({ estado: "configuracao_invalida" });
    return 1;
  }

  const abertura = await abrirRegistro(registro, publicar);
  if (!abertura) return 1;
  let codigo = 0;
  solicitarSaidaAposPublicar?.();
  try {
    if (sinalAbortar?.aborted || !sessao.iniciar()) return 1;
    publicar({ estado: "sessao_iniciada" });
    const linhas = createInterface({ input: stdin, crlfDelay: Infinity, terminal: false });
    const interromper = () => linhas.close();
    const fechado = once(linhas, "close");
    let saida = Promise.resolve();
    // Capture a geração ao receber cada linha, inclusive se outro pedido ainda aguarda eco.
    linhas.on("line", (linha) => {
      let comando;
      try { comando = JSON.parse(linha); } catch { comando = null; }
      const data = new Date().toISOString();
      const pedidoId = randomUUID();
      const trabalho = sessao.executar(comando, sinalAbortar, pedidoId).catch(() => ({ estado: "falha_execucao" }));
      saida = saida.then(async () => {
        const resultado = await trabalho;
        const resposta = await registrarLinha({ comando, resultado, data, pedidoId, origem: "cli" }, abertura.gravar);
        publicar(resposta);
        if (resposta.registro || !["observado", "sem_alteracao"].includes(resultado.estado)) codigo = 1;
      });
    });
    sinalAbortar?.addEventListener("abort", interromper, { once: true });
    try { await fechado; }
    finally {
      sinalAbortar?.removeEventListener("abort", interromper);
      linhas.close();
      await saida;
    }
  } catch {
    publicar({ estado: "falha_execucao" });
    codigo = 1;
  } finally {
    const encerramento = await sessao.encerrar();
    publicar({ estado: "sessao_encerrada", encerramento });
    if (encerramento !== "confirmado") codigo = 1;
  }
  return sinalAbortar?.aborted ? 1 : codigo;
}
