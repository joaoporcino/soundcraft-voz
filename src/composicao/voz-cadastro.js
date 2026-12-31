/**
 * Composição do cadastro por voz. O ator é a pessoa da entrada de áudio; a identidade do terminal não entra.
 * `criarLacoCadastroVoz` tem a forma do laço que o teste de voz recebe.
 */
import { comporAcessoPessoa } from "./acesso-pessoa.js";
import { motivoDosLimitesDeVoz } from "../dominio/voz/configuracao-servico-voz.js";
import { eventoEmUso } from "../aplicacao/casos-de-uso/eventos/index.js";
import {
  comPrazoDoRegistro, CONSULTAS_RELACAO, executarAcaoCadastro, executarCadastroVoz, FILTROS_CANDIDATO, interpretarPedidoNoLaco, listarCandidatosCadastro,
  motivoDaDuvidaNoCadastro, podeConsultarRelacao, projetarConsultaRelacao, selecionarCandidatosCadastro, temNegacao,
} from "../aplicacao/casos-de-uso/voz/index.js";
import { registroDoCadastro } from "../dominio/instalacao/relacoes-cadastro.js";
import { criarCatalogoGestaoCadastros } from "../aplicacao/operacoes/catalogo-gestao-cadastros.js";
import { CAMPOS_CONSULTA_VOZ } from "../aplicacao/operacoes/administracao-acl-local.js";
import { filtrarCamposAutorizados } from "../aplicacao/operacoes/acesso-campos.js";
import { ENDPOINT, MODELO } from "./escolha-comando-jev.js";
import { conferirParesDePortas, montarContextoCadastro, traduzirReferenciasCadastro } from "../harness/contexto-cadastro.js";
import { observarInterprete } from "../harness/observar-interpretacao.js";
import { planejarRetornoTexto } from "../harness/planejar-retorno-texto.js";
import { criarEtapasInterpretacao, criarPortaInterpretacaoAcl } from "../harness/porta-interpretacao-acl.js";
import { preflightLoteProposto } from "../harness/preflight-lote-proposto.js";
import { projetarOperacoesHarness } from "../harness/projetar-catalogo.js";
import { criarAdapterJevInterpretacao } from "../integracoes/adapters/jev-interpretacao.js";
import { criarTransporteJev } from "../integracoes/adapters/jev-transporte.js";
import { errosDeParametros } from "../aplicacao/operacoes/validacao-parametros.js";
import { criarComposicaoPortasMesa } from "./portas-mesa.js";

/** O residente entrega a via já conferida quando a execução usa os cadastros. */
export function atorDaEntradaDoPiloto(config, pessoa, vinculo) {
  if (vinculo?.ator?.tipo === "entrada") return vinculo.ator;
  const declarada = config?.pessoas.find(({ id }) => id === pessoa);
  if (config && !declarada) return undefined;
  if (declarada?.canal_usb !== undefined || (vinculo?.via && vinculo.pessoa === pessoa)) return pessoa;
}

export function criarPermissaoCadastroVoz({ banco, pessoa, conferirOrigem, conferirEntrada }) {
  const { operacoesMesa, acl, podeAtribuirAdministrador } = comporAcessoPessoa({ banco, operador: pessoa, conferirOrigem, conferirEntrada });
  const { fabricaAcesso } = operacoesMesa;
  const consultar = (acesso, registro) => acesso.permite({
    ator: pessoa, operacao: "gestao_" + registro.id, alvo: { cadastro: registro.exposicao.cli.caminho[0] },
  });
  const lerCampo = (acesso, tipo, campo) => acesso.permite({
    ator: pessoa, operacao: `ler_${tipo}_${campo}`, alvo: { cadastro: tipo },
  });
  const permitir = (registro) => consultar(fabricaAcesso(), registro);
  permitir.projetar = () => {
    const retrato = fabricaAcesso.retratar(pessoa);
    return { revisoes: retrato.revisoes, permitido: (registro) => consultar(retrato, registro),
      podeLerCampo: (tipo, campo) => lerCampo(retrato, tipo, campo) };
  };
  permitir.motivoDaRecusa = fabricaAcesso.motivoDaRecusa;
  permitir.podeAtribuirAdministrador = podeAtribuirAdministrador;
  permitir.podeLerCampo = (tipo, campo) => lerCampo(fabricaAcesso(), tipo, campo);
  permitir.fabricaAcesso = fabricaAcesso;
  permitir.acl = acl;
  return permitir;
}

/** Estados da interpretação que viram linha no histórico; os demais não chegaram a ser um pedido de cadastro. */
const REGISTRADOS = new Set(["duvida", "limite", "falha", "interpretacao_invalida"]);
const inteiro = (valor) => Number.isSafeInteger(valor) && valor >= 1;

const AMBIENTE_DOS_LIMITES = Object.freeze({
  sim: "SOUNDCRAFT_VOZ_NOUL_SIM", nao: "SOUNDCRAFT_VOZ_NOUL_NAO",
  confianca: "SOUNDCRAFT_VOZ_CONFIANCA_MINIMA",
});

/** Configuração explícita dos limites; variável ausente ou vazia continua ausente. */
export function limitesDeVozDoAmbiente(ambiente) {
  const numero = (nome) => (ambiente[AMBIENTE_DOS_LIMITES[nome]]?.trim()
    ? Number(ambiente[AMBIENTE_DOS_LIMITES[nome]]) : undefined);
  return {
    limiaresNoul: { sim: numero("sim"), nao: numero("nao") },
    confiancaMinima: numero("confianca"),
  };
}

/**
 * Laço do cadastro com os limites do ambiente e o histórico, para os executáveis; ou `{ falha }`. `portas`
 * são as de mesa que o chamador já tem e encerra; sem elas, o laço monta as suas, que `encerrar` fecha.
 * Nenhuma conecta antes de uma troca de etapa com configurações. `historicoAjustes` é o do laço de som.
 */
export function montarLacoCadastroVoz({ banco, ambiente, limites = limitesDeVozDoAmbiente(ambiente), registro, portas, historicoAjustes }) {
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
    mesa: () => banco.vinculosEntrada.mesa(), eventoAtual: () => eventoEmUso(banco),
    etapas: (evento) => banco.etapas.listar(evento),
  });
}

/** Depois de cada escrita do próprio pedido, a origem e as revisões passam a ser as que ele deixou. */
function vigencia(acl, interpretadas, renovarOrigem) {
  let revisoes = interpretadas;
  return {
    vigente: (escala) => escala ? acl.revalidar(revisoes) : acl.revalidarEfeito(revisoes),
    revisaoConsulta: () => structuredClone(revisoes),
    atualizarRevisao() {
      renovarOrigem?.();
      revisoes = acl.lerRevisoes();
    },
  };
}

/** Portas de uma execução: vigência, concessão, consultas locais e a operação do catálogo comum. */
const CONSULTAS_VOZ = Object.freeze({
  pessoa_consultar: ["pessoa", "pessoa"], pessoa_listar: ["pessoas", "pessoa"],
  equipe_consultar: ["equipe", "equipe"], equipe_listar: ["equipes", "equipe"],
  papel_consultar: ["papel", "papel"], papel_listar: ["papeis", "papel"],
  equipamento_consultar: ["equipamento", "equipamento"], equipamento_listar: ["equipamentos", "equipamento"],
  evento_consultar: ["evento", "evento"], evento_listar: ["eventos", "evento"],
});

const FILTROS_DE_CONSULTA = Object.freeze({
  pessoa_listar: ["pessoa", "ativa"], equipamento_listar: ["equipamento", "ativo"], evento_listar: ["evento", "padrao"],
});

const TIPOS_DE_CANDIDATO = Object.freeze({
  "modelo.pessoa": "pessoa", "modelo.pessoa_inativa": "pessoa",
  "modelo.equipamento": "equipamento", "modelo.equipamento_mesa": "equipamento",
  "modelo.equipamento_inativo": "equipamento", "modelo.equipamento_consultavel": "equipamento",
  "modelo.evento": "evento", "modelo.equipe": "equipe", "modelo.papel": "papel",
  "modelo.etapa_evento": "etapa", "modelo.etapa_em_evento": "etapa",
  "modelo.porta_equipamento": "porta",
});

/** Campos básicos: relações e dados de terceiros dependem de política de leitura própria. */
function consultaLocal(id, publicado, camposPermitidos) {
  const declaracao = CONSULTAS_VOZ[id];
  if (!declaracao) return undefined;
  const [campo, tipo] = declaracao;
  if (!Object.hasOwn(publicado ?? {}, campo)) return undefined;
  const projetar = (item) => filtrarCamposAutorizados({ dados: item, campos: CAMPOS_CONSULTA_VOZ[tipo],
    contextoConfiavel: { tipo }, avaliarCampo: ({ campo: nome }) => camposPermitidos.has(nome) });
  const valor = publicado[campo];
  if (Array.isArray(valor)) return { [campo]: valor.map(projetar).filter((item) => Object.keys(item).length) };
  if (!valor || typeof valor !== "object") return undefined;
  return { [campo]: projetar(valor) };
}

/** Horizonte da consulta de datas por voz, em dias a partir de hoje no fuso da instalação. */
const DIAS_DA_AGENDA = 30;

function proximosDias({ agora, fuso }) {
  const dia = (instante) => new Intl.DateTimeFormat("en-CA", { timeZone: fuso, dateStyle: "short" }).format(instante);
  return { de: dia(agora), ate: dia(agora + DIAS_DA_AGENDA * 86_400_000) };
}

function portasDeExecucao({
  banco, registros, permitir, vigente, atualizarRevisao, revisaoConsulta, consultasRegistradas, carregamento, confirmar, sinal,
}) {
  const registroDe = (id) => registros.find((registro) => registro.id === id);
  const permitido = (id) => permitir(registroDe(id));
  const podeDivulgarIdsAcl = () => permitir.podeLerCampo("papel", "id") === true
    && permitir.podeLerCampo("evento", "id") === true;
  const podeLerExtremidades = () => [["equipamento", "id"], ["equipamento", "nome"],
    ["equipamento", "ativo"], ["equipamento", "modelo"], ["porta", "codigo"], ["porta", "equipamento"]]
    .every(([tipo, campo]) => permitir.podeLerCampo(tipo, campo) === true);
  const podeDivulgarDesafio = ({ operacao, parametros }) => {
    if (operacao === "conexao_portas_conectar" && !podeLerExtremidades()) return false;
    const exposicao = registroDe(operacao)?.exposicao.harness;
    if (!exposicao) return false;
    const padroes = { evento: "modelo.evento", pessoa: "modelo.pessoa", papel: "modelo.papel",
      equipe: "modelo.equipe", equipamento: "modelo.equipamento", mesa: "modelo.equipamento" };
    const tipos = { ...padroes, ...exposicao.referencias, ...(exposicao.cria ? { id: exposicao.cria } : {}) };
    for (const campo of ["id", "evento", "pessoa", "papel", "equipe", "equipamento", "mesa"]) {
      if (typeof parametros[campo] !== "string") continue;
      const cadastro = TIPOS_DE_CANDIDATO[tipos[campo]];
      if (!cadastro || permitir.podeLerCampo(cadastro, "id") !== true) return false;
    }
    return true;
  };
  const confirmarSeguro = typeof confirmar !== "function" ? undefined : async (desafio) => {
    try {
      if (sinal?.aborted || vigente(true) !== true || permitido(desafio.operacao) !== true || !podeDivulgarDesafio(desafio)) return false;
    } catch { return false; }
    return confirmar(desafio);
  };
  return {
    vigente, permitido, atualizarRevisao, confirmar: confirmarSeguro, sinal,
    motivoDaNegacao: permitir.motivoDaRecusa,
    podeLerCampo: permitir.podeLerCampo,
    referenciasPublicaveis(id, parametros) {
      if (["acl_conceder", "acl_revogar"].includes(id)) return {};
      const exposicao = registroDe(id)?.exposicao.harness;
      const tipos = { ...exposicao?.referencias, ...(exposicao?.cria ? { id: exposicao.cria } : {}) };
      const referencias = {};
      for (const [campo, tipo] of Object.entries(tipos)) {
        const cadastro = TIPOS_DE_CANDIDATO[tipo];
        if (cadastro && typeof parametros[campo] === "string" && permitir.podeLerCampo(cadastro, "id") === true) {
          referencias[campo] = parametros[campo];
        }
      }
      if (Object.keys(referencias).length) consultasRegistradas.push({ id, revisoes: revisaoConsulta() });
      return referencias;
    },
    etapas: (evento) => banco.etapas.listar(evento),
    existentes: (tipo) => ({
      "modelo.pessoa": () => banco.pessoas.listarPessoas({ incluirInativas: true }),
      "modelo.papel": () => banco.pessoas.listarPapeis(),
      "modelo.equipe": () => banco.equipes.listarEquipes(),
      "modelo.equipamento": () => banco.equipamentos.listarEquipamentos({ incluirInativos: true }),
      "modelo.evento": () => banco.eventos.listarEventos(),
    })[tipo](),
    eventoAtual: () => eventoEmUso(banco),
    revisaoAcl: () => banco.acesso.revisaoAtual(),
    podeAtribuirAdministrador: permitir.podeAtribuirAdministrador,
    mesaAtiva: (id) => banco.equipamentos.estaAtivo(id),
    conexaoMesa: (id) => banco.conexaoMesa.consultar(id),
    evento: (id) => banco.eventos.consultarEvento(id),
    proximosDias: () => proximosDias(banco.calendario.ler()),
    eventoComRevisao: (id) => banco.eventos.consultarEventoComRevisao(id),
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
      const relacao = Object.hasOwn(CONSULTAS_RELACAO, id);
      const revisaoDaLeitura = CONSULTAS_VOZ[id] || relacao ? revisaoConsulta() : undefined;
      let camposPermitidos;
      if (CONSULTAS_VOZ[id]) {
        const tipo = CONSULTAS_VOZ[id][1];
        try {
          const filtro = FILTROS_DE_CONSULTA[id];
          if (filtro && permitir.podeLerCampo(...filtro) !== true) return { motivo: "campos_nao_autorizados" };
          camposPermitidos = new Set(CAMPOS_CONSULTA_VOZ[tipo].filter((campo) => permitir.podeLerCampo(tipo, campo)));
          if (tipo === "equipamento" && camposPermitidos.has("nome") && !permitir.podeLerCampo("equipamento", "modelo")) {
            camposPermitidos.delete("nome");
          }
        } catch { return { motivo: "campos_nao_autorizados" }; }
        if (!camposPermitidos.size) return { motivo: "campos_nao_autorizados" };
      }
      const permite = (tipo, campo) => permitir.podeLerCampo(tipo, campo) === true;
      try {
        if (relacao && !podeConsultarRelacao(id, permite)) return { motivo: "campos_nao_autorizados" };
      } catch { return { motivo: "campos_nao_autorizados" }; }
      let publicado;
      const parametrosAutorizados = structuredClone(parametros);
      const contexto = {
        ...carregamento,
        cadastros: banco, podeAtribuirAdministrador: permitir.podeAtribuirAdministrador,
        permitirCadastro: () => ["evento_etapa_criar", "evento_etapa_renomear", "conexao_portas_conectar"].includes(id)
          ? !sinal?.aborted && vigente(true) === true && permitido(id) === true
            && (id !== "conexao_portas_conectar" || podeLerExtremidades()) : concedido,
        publicar: (resultado) => { publicado = resultado; },
        autorizarAclVoz: (acao, valores) => !sinal?.aborted && id === `acl_${acao}`
          && JSON.stringify(valores) === JSON.stringify(parametrosAutorizados) && vigente(true) === true && permitido(id) === true
          && podeDivulgarIdsAcl()
          && (valores.permissao !== "atribuir_perfil_administrador" || permitir.podeAtribuirAdministrador() === true),
      };
      if (registro.autorizar({ operacao: id, parametros }, contexto) !== true) return { motivo: "negado" };
      const codigo = await registro.executar(parametros, contexto);
      const { estado, motivo, tentativas, permissao } = publicado ?? {};
      let consulta = codigo === 0 && camposPermitidos ? consultaLocal(id, publicado, camposPermitidos) : undefined;
      if (codigo === 0 && relacao) {
        try {
          consulta = banco.relacoesCadastro.ler((retrato) => projetarConsultaRelacao(id, publicado, parametros, {
            permite, nomeDe: (tipo, item) => registroDoCadastro(retrato, tipo, item)?.nome,
          }));
        } catch { consulta = undefined; }
        if (!consulta) return { motivo: "campos_nao_autorizados" };
      }
      if (consulta) consultasRegistradas.push({ id, revisoes: revisaoDaLeitura });
      return { sucesso: codigo === 0, estado, motivo, tentativas, permissao, ...(consulta && { consulta }) };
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
  const abrirComPrazo = comPrazoDoRegistro(abrirRegistro);
  const registros = criarCatalogoGestaoCadastros().filter(({ exposicao }) => exposicao.harness);
  const operacoes = projetarOperacoesHarness(registros);
  const listar = listaDeCandidatos(banco);
  const recusado = (motivo) => ({ estado: "recusado", motivo });

  return Object.freeze({
    /** Se este pedido pode virar cadastro: sem negação e com alguma operação concedida agora. Não consulta provedor. */
    async podeAtender({ config, pessoa, texto, vinculo, conferirOrigem, conferirEntrada }) {
      const ator = resolverAtor(config, pessoa, vinculo);
      if (!ator || temNegacao(texto)) return false;
      const permitir = criarPermissaoCadastroVoz({ banco, pessoa: ator, conferirOrigem, conferirEntrada });
      try {
        return registros.some(permitir.projetar().permitido);
      } catch {
        return false;
      }
    },
    async interpretar(
      { config, pessoa, texto, autorizarJev, prazoMs, sinal, pedidoId, vinculo: entrada, conferirOrigem, conferirEntrada, renovarOrigem, medicao },
      { fetchImpl, obterCredencial },
    ) {
      medicao?.entrar("autorizacao");
      const iniciadoEm = new Date().toISOString();
      const motivo = motivoDosLimitesDeVoz(limites);
      if (motivo) return recusado(motivo);
      const ator = resolverAtor(config, pessoa, entrada);
      if (!ator) return recusado("vinculo_microfone_usb_ausente");
      // Conferido antes de consultar cadastros e de enviar nomes; o caso de uso confere de novo ao executar.
      try { await abrirComPrazo(); } catch { return recusado("registro_indisponivel"); }

      const permitir = criarPermissaoCadastroVoz({ banco, pessoa: ator, conferirOrigem, conferirEntrada });
      let projecao;
      try {
        projecao = permitir.projetar();
      } catch {
        return recusado("indisponivel");
      }
      const { revisoes } = projecao;
      const declarada = config?.pessoas.find(({ id }) => id === pessoa);
      const vinculo = {
        canal_usb: declarada?.canal_usb ?? entrada?.via, canal_microfone: declarada?.canal_microfone ?? entrada?.canalMesa,
      };
      const selecao = await selecionarCandidatosCadastro({ operacoes }, {
        permitido: (id) => projecao.permitido(registros.find((registro) => registro.id === id)),
        campos: (tipo) => {
          const cadastro = TIPOS_DE_CANDIDATO[tipo];
          if (!cadastro) return new Set();
          const campos = new Set(["id", "nome"].filter((campo) => projecao.podeLerCampo(cadastro, campo)));
          for (const campo of [...(FILTROS_CANDIDATO[tipo] ?? []), ...(cadastro === "equipamento" ? ["equipamento.modelo"] : [])]) {
            const [entidade, nome] = campo.split(".");
            if (projecao.podeLerCampo(entidade, nome)) campos.add(campo);
          }
          return campos;
        },
        listar,
      });
      if (selecao.estado !== "selecionado") {
        const pelaEtapa = permitir.motivoDaRecusa();
        return pelaEtapa ? { ...selecao, ...pelaEtapa } : selecao;
      }

      const duvida = (motivoDaDuvida, ciclos = []) => ({ estado: "comando", comando: {
        plano: { estado: "duvida", motivo: motivoDaDuvida }, pedidoId, iniciadoEm, ator,
        canal: vinculo?.canal_microfone, ciclos, permitir,
      } });
      // Pedido negado não sai do computador.
      if (temNegacao(texto)) {
        medicao?.entrar("analise_local");
        return duvida("negacao_na_frase");
      }
      medicao?.entrar("interpretacao");

      const ciclos = [];
      const porta = criarPortaInterpretacaoAcl({
        provedores: { jev: observarInterprete(criarAdapterJevInterpretacao({
          limiaresNoul: limites.limiaresNoul, confiancaMinima: limites.confiancaMinima,
          transportar: criarTransporteJev({
            fetchImpl, obterCredencial, endpoint: ENDPOINT, model: MODELO, maxBytes: limiteBytes,
          }),
        }), medicao) },
        autorizarEnvio: (envio) => autorizarJev === true && envio.pedidoId === pedidoId,
        revalidarContexto: permitir.acl.revalidar,
        async registrarUso(uso) {
          ciclos.push({
            etapa: "interpretacao", instante: uso.iniciado_em, resultado: uso.desfecho, duracao_ms: uso.duracao_ms,
            provedor: uso.provedor, modelo: uso.modelo, tokens_entrada: uso.tokens_entrada,
            tokens_saida: uso.tokens_saida,
          });
          medicao?.chamada(uso);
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
          return planejarRetornoTexto(dados, etapas);
        },
      });

      let plano;
      if (escolha.comando) {
        medicao?.propor(escolha.comando.acoes.map(({ operacao_id }) => ({ operacao: operacao_id, origem: "interprete" })));
        medicao?.entrar("conferencia");
      }
      if (escolha.comando && !conferirParesDePortas(escolha.comando.acoes, contexto)) {
        medicao?.conferir("cadastro");
        return duvida("referencia_ambigua", ciclos);
      }
      const motivoDaGuarda = escolha.comando && motivoDaDuvidaNoCadastro(texto, escolha.comando.acoes,
        rotulosCitados(contexto, escolha.comando.acoes), contexto.projecao.candidatos["modelo.evento"]);
      if (escolha.comando) medicao?.conferir(motivoDaGuarda && "cadastro");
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
        ...vigencia(permitir.acl, revisoes, renovarOrigem),
      } };
    },

    async executar({ plano, pedidoId, iniciadoEm, ator, canal, ciclos, permitir, ...vigenciaDoPedido }, sinal, _pedidoId, confirmar) {
      const carregamento = processamentos && {
        processamentos, operador: ator, sinalAbortar: sinal, historicoAjustes,
        fabricaAcesso: permitir.fabricaAcesso,
      };
      const consultasRegistradas = [];
      const portas = portasDeExecucao({ banco, registros, permitir, carregamento, confirmar, sinal, consultasRegistradas, ...vigenciaDoPedido });
      const criados = new Map();
      const pessoaHistorico = typeof ator === "object" ? ator.pessoa : ator;
      const resultado = await executarCadastroVoz({ pedidoId, iniciadoEm, pessoa: pessoaHistorico, canal, plano, ciclos }, {
        abrirRegistro: abrirComPrazo,
        async executar(acao) {
          if (sinal?.aborted) return { estado: "recusado", motivo: "cancelado" };
          const resposta = await executarAcaoCadastro({ acao, criados }, portas);
          return resposta.estado === "recusado" ? { ...resposta, semEfeito: true } : resposta;
        },
      });
      if (!resultado.acoes?.some(({ consulta, referencias }) => consulta || Object.keys(referencias ?? {}).length)) return resultado;
      return { ...resultado, verificarConsulta: () => !sinal?.aborted && consultasRegistradas.length > 0
        && consultasRegistradas.every(({ id, revisoes }) => permitir.acl.revalidar(revisoes) === true
          && portas.permitido(id) === true) };
    },
  });
}
