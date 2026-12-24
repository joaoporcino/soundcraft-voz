/**
 * Composição do cadastro por voz. O ator é a pessoa da entrada de áudio; a identidade do terminal não entra.
 * `criarLacoCadastroVoz` tem a forma do laço que o teste de voz recebe.
 */
import { criarAcessoPeloEventoAtual } from "../aplicacao/casos-de-uso/acesso/index.js";
import { idEventoAtual } from "../aplicacao/casos-de-uso/eventos/index.js";
import {
  executarAcaoCadastro, executarCadastroVoz, interpretarPedidoNoLaco, selecionarCandidatosCadastro,
} from "../aplicacao/casos-de-uso/voz/index.js";
import { criarCatalogoGestaoCadastros } from "../aplicacao/catalogo-gestao-cadastros.js";
import { ENDPOINT, MODELO } from "../aplicacao/composicao-escolha-comando-jev.js";
import { criarComposicaoContextoAcl } from "../aplicacao/composicao-contexto-acl.js";
import { montarContextoCadastro, traduzirReferenciasCadastro } from "../harness/contexto-cadastro.js";
import { planejarRetornoTexto } from "../harness/planejar-retorno-texto.js";
import { criarEtapasInterpretacao, criarPortaInterpretacaoAcl } from "../harness/porta-interpretacao-acl.js";
import { preflightLoteProposto } from "../harness/preflight-lote-proposto.js";
import { projetarOperacoesHarness } from "../harness/projetar-catalogo.js";
import { criarAdapterJevInterpretacao } from "../integracoes/adapters/jev-interpretacao.js";
import { criarTransporteJev } from "../integracoes/adapters/jev-transporte.js";
import { errosDeParametros } from "../aplicacao/validacao-parametros.js";
import { criarComposicaoOperacoesMesa } from "../aplicacao/composicao-operacoes-mesa.js";
import { concessoesIniciais } from "../aplicacao/perfis-iniciais.js";

/** Origem atual do ator: a pessoa ligada à via de captura na configuração do piloto. */
export function atorDaEntradaDoPiloto(config, pessoa) {
  return config.pessoas.find(({ id, canal_usb }) => id === pessoa && canal_usb !== undefined)?.id;
}

/** Confere `gestao_<id>` da pessoa no evento atual ou, sem evento, no perfil de operador de mesa. */
export function criarPermissaoCadastroVoz({ banco, pessoa }) {
  const { fabricaAcesso } = criarComposicaoOperacoesMesa({ banco, mesa: undefined, operador: pessoa });
  const acessoDaOperacao = criarAcessoPeloEventoAtual({
    eventoAtual: () => idEventoAtual(banco),
    acessoDoEvento: fabricaAcesso,
    papeisNoEvento: (evento, ator) => (banco.pessoas.listarPessoas().some(({ id }) => id === ator)
      ? banco.eventos.papeisDaPessoaNoEvento(evento, ator) : []),
    concessoesPadrao: (contexto) => concessoesIniciais({ contexto, envios: [], canais: [] }),
  });
  return async (registro) => await acessoDaOperacao().permite({
    ator: pessoa, operacao: `gestao_${registro.id}`, alvo: { cadastro: registro.exposicao.cli.caminho[0] },
  }) === true;
}

/** Nomes de quem tem o equipamento como opção ou o usa no evento atual, para o rótulo local. */
function quemUsa(banco, equipamento) {
  const evento = idEventoAtual(banco);
  const { participantes = [], usosEquipamento = [] } = (evento && banco.eventos.consultarEvento(evento)) || {};
  const noEvento = new Set(usosEquipamento.filter((uso) => uso.equipamento === equipamento)
    .map((uso) => participantes.find(({ id }) => id === uso.participante)?.pessoa));
  return banco.pessoas.listarPessoas()
    .filter(({ id }) => noEvento.has(id) || banco.pessoas.consultarPessoa(id).equipamentos?.includes(equipamento))
    .map(({ nome }) => nome);
}

/** Candidatos ativos de um tipo de referência; a mesa não é candidata. */
export function criarListaCandidatosVoz({ banco }) {
  return (tipo) => {
    if (tipo === "modelo.pessoa") {
      return banco.pessoas.listarPessoas().map(({ id, nome }) => ({ id, rotulo: nome }));
    }
    if (tipo !== "modelo.equipamento") return [];
    const mesa = banco.vinculosEntrada.mesa();
    return banco.equipamentos.listarEquipamentos().filter(({ id }) => id !== mesa)
      .map(({ id, nome }) => ({ id, rotulo: [nome, ...quemUsa(banco, id)].join(" ") }));
  };
}

/** Estados da interpretação que viram linha no histórico; os demais não chegaram a ser um pedido de cadastro. */
const REGISTRADOS = new Set(["duvida", "limite", "falha", "interpretacao_invalida"]);
const inteiro = (valor) => Number.isSafeInteger(valor) && valor >= 1;
const fracao = (valor) => Number.isFinite(valor) && valor >= 0 && valor <= 1;

/** Os limites da PU-30 não têm padrão: sem eles nenhum pedido é interpretado. */
export function motivoDosLimitesDeVoz({ limiaresNoul, confiancaMinima, maximoAcoes } = {}) {
  const informados = [limiaresNoul?.sim, limiaresNoul?.nao, confiancaMinima, maximoAcoes];
  if (informados.some((valor) => valor === undefined)) return "limites_de_voz_ausentes";
  const validos = fracao(limiaresNoul.sim) && fracao(limiaresNoul.nao) && limiaresNoul.nao < limiaresNoul.sim
    && fracao(confiancaMinima) && inteiro(maximoAcoes);
  return validos ? null : "limites_de_voz_invalidos";
}

const AMBIENTE_DOS_LIMITES = Object.freeze({
  sim: "SOUNDCRAFT_VOZ_NOUL_SIM", nao: "SOUNDCRAFT_VOZ_NOUL_NAO",
  confianca: "SOUNDCRAFT_VOZ_CONFIANCA_MINIMA", acoes: "SOUNDCRAFT_VOZ_MAXIMO_ACOES",
});

/** Configuração explícita dos limites; variável ausente ou vazia continua ausente. */
export function limitesDeVozDoAmbiente(ambiente) {
  const numero = (nome) => (ambiente[AMBIENTE_DOS_LIMITES[nome]]?.trim()
    ? Number(ambiente[AMBIENTE_DOS_LIMITES[nome]]) : undefined);
  return {
    limiaresNoul: { sim: numero("sim"), nao: numero("nao") },
    confiancaMinima: numero("confianca"), maximoAcoes: numero("acoes"),
  };
}

/** Lote do cadastro para o preflight: os candidatos locais são as únicas entidades referenciáveis. */
function loteDoCadastro({ pedidoId, texto, via, contexto, acoes, geradoEm }) {
  const comum = { versao: "harness.v1", pedido_id: pedidoId, retrato_id: `voz-${pedidoId}`,
    catalogo_versao: contexto.revisoes.acl };
  const origem = { tipo: "modelo.origem_captura_voz", id: via, escopo: "cadastro" };
  return {
    pedido: { ...comum, texto, origem: "transcricao", origem_voz: origem, provedor: "jev",
      consentimento_id: `autorizar-jev:${pedidoId}` },
    contexto: { versao: comum.versao, retrato_id: comum.retrato_id, gerado_em: geradoEm,
      completude: "completa_no_escopo", escopo: "cadastro",
      entidades: [origem, ...Object.values(contexto.mapa.referencias)].map((ref) => ({ ref })), observacoes: [] },
    catalogo: { versao: comum.catalogo_versao, completude: "completa_no_escopo", operacoes: contexto.catalogo },
    resultado: { ...comum, tipo: "proposta", acoes, esclarecimento: null, erro: null },
  };
}

/** Portas de uma execução: vigência, concessão, consultas locais e a operação do catálogo comum. */
function portasDeExecucao({ banco, registros, permitir, vigente }) {
  const registroDe = (id) => registros.find((registro) => registro.id === id);
  const permitido = (id) => permitir(registroDe(id));
  return {
    vigente, permitido,
    existentes: (tipo) => (tipo === "modelo.pessoa"
      ? banco.pessoas.listarPessoas({ incluirInativas: true })
      : banco.equipamentos.listarEquipamentos({ incluirInativos: true })),
    mesa: () => banco.vinculosEntrada.mesa(),
    portasDeSaida: (id) => (banco.equipamentos.consultarEquipamento(id)?.portas ?? [])
      .filter(({ funcaoAudio }) => funcaoAudio === undefined || ["saida", "ambas"].includes(funcaoAudio))
      .map(({ codigo }) => codigo),
    revisaoVinculos: (mesa) => banco.vinculosEntrada.consultar(mesa).revisao,
    async despachar(id, parametros) {
      const registro = registroDe(id);
      if (errosDeParametros(registro.parametros, parametros).length) return { motivo: "parametro_invalido" };
      const concedido = await permitido(id);
      let publicado;
      const contexto = {
        cadastros: banco, permitirCadastro: () => concedido, publicar: (resultado) => { publicado = resultado; },
      };
      if (registro.autorizar({ operacao: id, parametros }, contexto) !== true) return { motivo: "negado" };
      const codigo = await registro.executar(parametros, contexto);
      return { sucesso: codigo === 0, motivo: publicado?.motivo };
    },
  };
}

/**
 * Laço do cadastro por voz. `abrirRegistro` é a porta do histórico: sem ela disponível nada é executado.
 * `limites` (PU-30) e `limiteBytes` vêm do chamador. `resolverAtor` liga a entrada de áudio à pessoa.
 */
export function criarLacoCadastroVoz({
  banco, abrirRegistro, limites, limiteBytes, resolverAtor = atorDaEntradaDoPiloto, registrarUso = () => {},
} = {}) {
  if (!banco || typeof abrirRegistro !== "function" || !inteiro(limiteBytes)) {
    throw new TypeError("laco_de_voz_invalido");
  }
  const registros = criarCatalogoGestaoCadastros().filter(({ exposicao }) => exposicao.harness);
  const operacoes = projetarOperacoesHarness(registros);
  const listar = criarListaCandidatosVoz({ banco });
  const recusado = (motivo) => ({ estado: "recusado", motivo });

  return Object.freeze({
    async interpretar(
      { config, pessoa, texto, autorizarJev, prazoMs, sinal, pedidoId },
      { fetchImpl, obterCredencial },
    ) {
      const iniciadoEm = new Date().toISOString();
      const motivo = motivoDosLimitesDeVoz(limites);
      if (motivo) return recusado(motivo);
      const ator = resolverAtor(config, pessoa);
      if (!ator) return recusado("vinculo_microfone_usb_ausente");
      // Conferido antes de consultar cadastros e de enviar nomes; o caso de uso confere de novo ao executar.
      try { await abrirRegistro(); } catch { return recusado("registro_indisponivel"); }

      const permitir = criarPermissaoCadastroVoz({ banco, pessoa: ator });
      const revisoesAcl = criarComposicaoContextoAcl({
        banco, eventoPadrao: true,
        operacoesMesa: criarComposicaoOperacoesMesa({ banco, mesa: undefined, operador: ator }),
      });
      const revisoes = revisoesAcl.lerRevisoes();
      const vinculo = config.pessoas.find(({ id }) => id === pessoa);
      const selecao = await selecionarCandidatosCadastro({ operacoes }, {
        permitido: (id) => permitir(registros.find((registro) => registro.id === id)), listar,
      });
      if (selecao.estado !== "selecionado") return selecao;

      const ciclos = [];
      const porta = criarPortaInterpretacaoAcl({
        provedores: { jev: criarAdapterJevInterpretacao({
          limiaresNoul: limites.limiaresNoul, confiancaMinima: limites.confiancaMinima,
          transportar: criarTransporteJev({
            fetchImpl, obterCredencial, endpoint: ENDPOINT, model: MODELO, maxBytes: limiteBytes,
          }),
        }) },
        autorizarEnvio: (envio) => autorizarJev === true && envio.pedidoId === pedidoId,
        revalidarContexto: revisoesAcl.revalidar,
        async registrarUso(uso) {
          ciclos.push({
            etapa: "interpretacao", instante: uso.iniciado_em, resultado: uso.desfecho, duracao_ms: uso.duracao_ms,
            provedor: uso.provedor, modelo: uso.modelo, tokens_entrada: uso.tokens_entrada,
            tokens_saida: uso.tokens_saida,
          });
          await registrarUso(uso);
        },
        limiteBytes, prazoMs,
      });

      let contexto;
      const escolha = await interpretarPedidoNoLaco({ texto, sinal }, {
        projetar: () => (contexto = montarContextoCadastro({
          pedido: texto, catalogo: selecao.operacoes, cadastros: selecao.cadastros, revisoes,
        })),
        planejar(montado) {
          const { dados, etapas } = criarEtapasInterpretacao(porta, {
            selecao: { id: "jev", revisao: MODELO }, consentimentoId: `autorizar-jev:${pedidoId}`, pedidoId,
            contexto: montado, signal: sinal,
          });
          return planejarRetornoTexto(dados, etapas, limites.maximoAcoes);
        },
      });

      let plano;
      if (escolha.comando) {
        const acoes = traduzirReferenciasCadastro(escolha.comando.acoes, contexto);
        const lote = preflightLoteProposto(loteDoCadastro({
          pedidoId, texto, via: `usb-${vinculo?.canal_usb}`, contexto, acoes,
          geradoEm: iniciadoEm,
        }));
        plano = lote.valido
          ? { estado: "proposta", acoes: lote.plano.acoes.map(({ posicao, operacao_id, parametros }) =>
            ({ posicao, operacao_id, parametros })) }
          : { estado: "interpretacao_invalida" };
      } else if (REGISTRADOS.has(escolha.estado)) plano = { estado: escolha.estado, motivo: escolha.motivo };
      else return escolha;

      return { estado: "comando", comando: {
        plano, pedidoId, iniciadoEm, ator, canal: vinculo?.canal_microfone, ciclos, permitir,
        vigente: () => revisoesAcl.revalidarEfeito(revisoes),
      } };
    },

    async executar({ plano, pedidoId, iniciadoEm, ator, canal, ciclos, permitir, vigente }, sinal) {
      const portas = portasDeExecucao({ banco, registros, permitir, vigente });
      const criados = new Map();
      return executarCadastroVoz({ pedidoId, iniciadoEm, pessoa: ator, canal, plano, ciclos }, {
        abrirRegistro,
        executar: (acao) => (sinal?.aborted
          ? { estado: "recusado", motivo: "cancelado" } : executarAcaoCadastro({ acao, criados }, portas)),
      });
    },
  });
}
