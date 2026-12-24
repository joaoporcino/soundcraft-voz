/**
 * Composição do cadastro por voz. O ator é a pessoa da entrada de áudio; a identidade do terminal não entra.
 * `criarLacoCadastroVoz` tem a forma do laço que o teste de voz recebe.
 */
import { criarAcessoPeloEventoAtual } from "../aplicacao/casos-de-uso/acesso/index.js";
import { idEventoAtual } from "../aplicacao/casos-de-uso/eventos/index.js";
import {
  executarAcaoCadastro, executarCadastroVoz, interpretarPedidoNoLaco, listarCandidatosCadastro,
  motivoDaDuvidaNoCadastro, selecionarCandidatosCadastro, temNegacao,
} from "../aplicacao/casos-de-uso/voz/index.js";
import { criarCatalogoGestaoCadastros } from "../aplicacao/operacoes/catalogo-gestao-cadastros.js";
import { ENDPOINT, MODELO } from "./escolha-comando-jev.js";
import { criarComposicaoContextoAcl } from "../aplicacao/operacoes/contexto-acl.js";
import { montarContextoCadastro, traduzirReferenciasCadastro } from "../harness/contexto-cadastro.js";
import { planejarRetornoTexto } from "../harness/planejar-retorno-texto.js";
import { criarEtapasInterpretacao, criarPortaInterpretacaoAcl } from "../harness/porta-interpretacao-acl.js";
import { preflightLoteProposto } from "../harness/preflight-lote-proposto.js";
import { projetarOperacoesHarness } from "../harness/projetar-catalogo.js";
import { criarAdapterJevInterpretacao } from "../integracoes/adapters/jev-interpretacao.js";
import { criarTransporteJev } from "../integracoes/adapters/jev-transporte.js";
import { errosDeParametros } from "../aplicacao/operacoes/validacao-parametros.js";
import { criarComposicaoOperacoesMesa } from "../aplicacao/operacoes/acesso-operacoes-mesa.js";
import { concessoesIniciais, semearPerfisIniciais } from "../aplicacao/operacoes/perfis-iniciais.js";
import { ehEquipamentoMesa } from "../dominio/instalacao/conexao-mesa.js";
import { alvosDosPerfisDoPiloto } from "../aplicacao/casos-de-uso/voz/index.js";
import { criarComposicaoPortasMesa } from "./portas-mesa.js";

/** Origem atual do ator: a pessoa ligada à via de captura na configuração do piloto. */
export function atorDaEntradaDoPiloto(config, pessoa) {
  return config.pessoas.find(({ id, canal_usb }) => id === pessoa && canal_usb !== undefined)?.id;
}

/** ACL da pessoa no evento atual; `mesas` são as que o perfil de operador de mesa em memória alcança. */
function acessoDaPessoa({ banco, pessoa, mesas = () => [], exigeEventoDefinido }) {
  const { fabricaAcesso } = criarComposicaoOperacoesMesa({ banco, mesa: undefined, operador: pessoa });
  return criarAcessoPeloEventoAtual({
    eventoAtual: () => idEventoAtual(banco),
    exigeEventoDefinido,
    acessoDoEvento: fabricaAcesso,
    papeisNoEvento: (evento, ator) => (banco.pessoas.listarPessoas().some(({ id }) => id === ator)
      ? banco.eventos.papeisDaPessoaNoEvento(evento, ator) : []),
    concessoesPadrao: (contexto) => concessoesIniciais({ contexto, envios: [], canais: [], mesas: mesas() }),
    etapaAtual: (evento) => banco.etapas.atual(evento),
    nomeDoPerfil: (id) => banco.pessoas.consultarPapel(id)?.nome ?? id,
  });
}

/** Acesso dos carregamentos da troca de etapa, que nunca valem sem evento definido. */
function acessoDeCarregamento({ banco, pessoa }) {
  return acessoDaPessoa({
    banco, pessoa, exigeEventoDefinido: () => true,
    mesas: () => banco.equipamentos.listarEquipamentos().filter(ehEquipamentoMesa).map(({ id }) => id),
  });
}

/** Confere `gestao_<id>` da pessoa no evento atual ou, sem evento, no perfil de operador de mesa. */
export function criarPermissaoCadastroVoz({ banco, pessoa }) {
  const acessoDaOperacao = acessoDaPessoa({ banco, pessoa });
  const permitir = async (registro) => await acessoDaOperacao().permite({
    ator: pessoa, operacao: `gestao_${registro.id}`, alvo: { cadastro: registro.exposicao.cli.caminho[0] },
  }) === true;
  permitir.recusaPelaEtapa = acessoDaOperacao.recusaPelaEtapa;
  return permitir;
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

/**
 * Laço do cadastro com os limites do ambiente e o histórico, para os executáveis; ou `{ falha }`. `portas`
 * são as de mesa que o chamador já tem e encerra; sem elas, o laço monta as suas, que `encerrar` fecha.
 * Nenhuma conecta antes de uma troca de etapa com configurações. `historicoAjustes` é o do laço de som.
 */
export function montarLacoCadastroVoz({ banco, ambiente, registro, portas, historicoAjustes }) {
  const limites = limitesDeVozDoAmbiente(ambiente);
  const motivo = banco ? motivoDosLimitesDeVoz(limites) : "cadastros_indisponiveis";
  if (motivo) return { falha: { estado: "recusado", motivo } };
  const usadas = portas
    ?? criarComposicaoPortasMesa({ consultarConexao: (mesa) => banco.conexaoMesa?.consultar(mesa) });
  return {
    limites,
    laco: criarLacoCadastroVoz({
      banco, limites, limiteBytes: 65536, processamentos: usadas.processamentos, historicoAjustes,
      abrirRegistro: () => registro?.iniciarGravacaoCadastro() ?? Promise.reject(new Error("sem_registro")),
    }),
    encerrar: portas ? async () => {} : usadas.encerrar,
  };
}

/** Rótulos dos candidatos que o plano referencia: um número do nome de um item já cadastrado está usado. */
function rotulosCitados({ projecao }, acoes) {
  const usados = new Set(acoes.flatMap(({ parametros }) => Object.values(parametros)));
  return Object.values(projecao.candidatos).flat().filter(({ id }) => usados.has(id)).map(({ rotulo }) => rotulo);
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

/** Candidatos locais pelos cadastros do banco, com o evento atual no rótulo dos equipamentos. */
export function listaDeCandidatos(banco) {
  return listarCandidatosCadastro({
    pessoas: banco.pessoas, equipes: banco.equipes, equipamentos: banco.equipamentos, eventos: banco.eventos,
    mesa: () => banco.vinculosEntrada.mesa(), eventoAtual: () => idEventoAtual(banco),
    etapas: (evento) => banco.etapas.listar(evento),
  });
}

/**
 * Vigência do pedido e perfis do evento que ele cria. A concessão gravada pelo próprio pedido muda a revisão
 * da ACL; quando o contexto ainda era o interpretado, a revisão de referência passa a ser a nova.
 */
function vigencia(banco, revisoesAcl, interpretadas, config) {
  let revisoes = interpretadas;
  const vigente = (escala) => escala ? revisoesAcl.revalidar(revisoes) : revisoesAcl.revalidarEfeito(revisoes);
  return {
    vigente,
    atualizarRevisaoDaEscala(id) {
      if (id === idEventoAtual(banco)) revisoes = revisoesAcl.lerRevisoes();
    },
    aplicarPerfis(evento) {
      const valia = vigente();
      semearPerfisIniciais({ banco, contexto: evento, ...alvosDosPerfisDoPiloto(config) });
      if (valia) revisoes = revisoesAcl.lerRevisoes();
    },
  };
}

/** Portas de uma execução: vigência, concessão, consultas locais e a operação do catálogo comum. */
function portasDeExecucao({
  banco, registros, permitir, vigente, aplicarPerfis, atualizarRevisaoDaEscala, carregamento,
}) {
  const registroDe = (id) => registros.find((registro) => registro.id === id);
  const permitido = (id) => permitir(registroDe(id));
  return {
    vigente, permitido, aplicarPerfis, atualizarRevisaoDaEscala,
    motivoDaNegacao: () => permitir.recusaPelaEtapa()?.motivo ?? "negado",
    etapas: (evento) => banco.etapas.listar(evento),
    existentes: (tipo) => ({
      "modelo.pessoa": () => banco.pessoas.listarPessoas({ incluirInativas: true }),
      "modelo.equipamento": () => banco.equipamentos.listarEquipamentos({ incluirInativos: true }),
      "modelo.evento": () => banco.eventos.listarEventos(),
    })[tipo](),
    eventoAtual: () => idEventoAtual(banco),
    evento: (id) => banco.eventos.consultarEvento(id),
    pessoasAtivas: () => banco.pessoas.listarPessoas().map(({ id }) => id),
    concessoes: (papel, contexto) => banco.acesso.listarComRevisao({ papeis: [papel], contexto }).regras,
    mesa: () => banco.vinculosEntrada.mesa(),
    portasDeSaida: (id) => (banco.equipamentos.consultarEquipamento(id)?.portas ?? [])
      .filter(({ funcaoAudio }) => funcaoAudio === undefined || ["saida", "ambas"].includes(funcaoAudio))
      .map(({ codigo }) => codigo),
    revisaoVinculos: (mesa) => banco.vinculosEntrada.consultar(mesa).revisao,
    vinculosDe: (mesa, equipamento) => (banco.vinculosEntrada.consultar(mesa).vinculos ?? [])
      .filter((vinculo) => vinculo.equipamento === equipamento),
    retornosDe: (mesa, equipamento) => (banco.vinculosRetorno.consultar(mesa).vinculos ?? [])
      .filter((vinculo) => vinculo.equipamento === equipamento),
    async despachar(id, parametros) {
      const registro = registroDe(id);
      if (errosDeParametros(registro.parametros, parametros).length) return { motivo: "parametro_invalido" };
      const concedido = await permitido(id);
      let publicado;
      const contexto = {
        ...carregamento,
        cadastros: banco, permitirCadastro: () => concedido, publicar: (resultado) => { publicado = resultado; },
      };
      if (registro.autorizar({ operacao: id, parametros }, contexto) !== true) return { motivo: "negado" };
      const codigo = await registro.executar(parametros, contexto);
      const { estado, motivo, tentativas } = publicado ?? {};
      return { sucesso: codigo === 0, estado, motivo, tentativas };
    },
  };
}

/**
 * Laço do cadastro por voz. `abrirRegistro` é a porta do histórico: sem ela disponível nada é executado.
 * `limites` (PU-30) e `limiteBytes` vêm do chamador. `resolverAtor` liga a entrada de áudio à pessoa.
 * Sem a porta `processamentos`, etapa com configurações da mesa não é trocada.
 */
export function criarLacoCadastroVoz({
  banco, abrirRegistro, limites, limiteBytes, resolverAtor = atorDaEntradaDoPiloto, registrarUso = () => {},
  processamentos, historicoAjustes,
} = {}) {
  if (!banco || typeof abrirRegistro !== "function" || !inteiro(limiteBytes)) {
    throw new TypeError("laco_de_voz_invalido");
  }
  const registros = criarCatalogoGestaoCadastros().filter(({ exposicao }) => exposicao.harness);
  const operacoes = projetarOperacoesHarness(registros);
  const listar = listaDeCandidatos(banco);
  const recusado = (motivo) => ({ estado: "recusado", motivo });

  return Object.freeze({
    /** Se este pedido pode virar cadastro: sem negação e com alguma operação concedida agora. Não consulta provedor. */
    async podeAtender({ config, pessoa, texto }) {
      const ator = resolverAtor(config, pessoa);
      if (!ator || temNegacao(texto)) return false;
      const permitir = criarPermissaoCadastroVoz({ banco, pessoa: ator });
      for (const registro of registros) if (await permitir(registro)) return true;
      return false;
    },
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
      if (selecao.estado !== "selecionado") {
        const pelaEtapa = permitir.recusaPelaEtapa();
        return pelaEtapa ? { ...selecao, ...pelaEtapa } : selecao;
      }

      const duvida = (motivoDaDuvida, ciclos = []) => ({ estado: "comando", comando: {
        plano: { estado: "duvida", motivo: motivoDaDuvida }, pedidoId, iniciadoEm, ator,
        canal: vinculo?.canal_microfone, ciclos, permitir,
      } });
      // Pedido negado não sai do computador.
      if (temNegacao(texto)) return duvida("negacao_na_frase");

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
      const motivoDaGuarda = escolha.comando && motivoDaDuvidaNoCadastro(texto, escolha.comando.acoes,
        rotulosCitados(contexto, escolha.comando.acoes), contexto.projecao.candidatos["modelo.evento"]);
      if (motivoDaGuarda) return duvida(motivoDaGuarda, ciclos);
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
        ...vigencia(banco, revisoesAcl, revisoes, config),
      } };
    },

    async executar({ plano, pedidoId, iniciadoEm, ator, canal, ciclos, permitir, ...vigenciaDoPedido }, sinal) {
      const carregamento = processamentos && {
        processamentos, operador: ator, sinalAbortar: sinal, historicoAjustes,
        fabricaAcesso: acessoDeCarregamento({ banco, pessoa: ator }),
      };
      const portas = portasDeExecucao({ banco, registros, permitir, carregamento, ...vigenciaDoPedido });
      const criados = new Map();
      return executarCadastroVoz({ pedidoId, iniciadoEm, pessoa: ator, canal, plano, ciclos }, {
        abrirRegistro,
        executar: (acao) => (sinal?.aborted
          ? { estado: "recusado", motivo: "cancelado" } : executarAcaoCadastro({ acao, criados }, portas)),
      });
    },
  });
}
