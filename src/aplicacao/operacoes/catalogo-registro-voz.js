/**
 * O que a voz guarda: escolhas, limpeza, consentimento e gravações. Só no terminal local, na CLI e na TUI; não há
 * voz nem harness. Contrato: docs/especificacoes/aplicacao/avaliacao-comandos-voz.md#operações.
 */
import { prepararCaso } from "../../dominio/analise/avaliacao-gravacoes.js";
import { CAMPOS_ESCOLHAS } from "../../dominio/analise/escolhas-registro-voz.js";
import { MARCACOES, revisarGravacao, temTipo } from "../../dominio/analise/gravacao-voz.js";
import { instanteUtc } from "../../dominio/analise/registro-operacional.js";
import { PERFIS_AUDIO_PARAKEET } from "../../dominio/voz/configuracao-servico-voz.js";
import { FILTROS_DETECTOR_FALA } from "../../dominio/voz/detector-de-fala.js";
import { ehTerminalLocal } from "../casos-de-uso/acesso/index.js";
import { limparRegistrosVoz, TIPOS_LIMPEZA } from "../casos-de-uso/voz/index.js";

const parametro = (nome, tipo, descricao, extras = {}) => ({ nome, tipo, descricao, obrigatorio: true, ...extras });
const opcional = (nome, tipo, descricao, extras) => parametro(nome, tipo, descricao, { ...extras, obrigatorio: false });

function operacao(id, caminho, descricao, parametros, sucesso, executar) {
  return {
    id, descricao, parametros,
    exposicao: { cli: { caminho }, tui: { validarParametros: true } },
    autorizar: (_solicitacao, contexto) => ehTerminalLocal(contexto?.terminal),
    async executar(valores, contexto) {
      let resultado;
      try {
        if (!contexto.cadastros?.registroVoz || !contexto.gravacoesVoz) resultado = { estado: "cadastros_indisponiveis" };
        else resultado = await executar(valores, contexto);
      } catch (erro) {
        // Só o código da recusa: a mensagem de um erro do disco pode trazer o caminho.
        resultado = { estado: "recusado", motivo: /^[a-z][a-z0-9_]*$/.test(erro?.message) ? erro.message : "falha_gravacao" };
      }
      contexto.publicar(resultado);
      return sucesso.includes(resultado.estado) ? 0 : 1;
    },
  };
}

const conteudoDe = ({ dados, audio }) => [...["frase", "contexto"].filter((tipo) => temTipo(dados, tipo)), ...(audio ? ["audio"] : [])];

function resumir({ dados, revisao, audio, bytes }) {
  const { gravacao_id, modo, situacao, motivo, iniciado_em, encerrado_em, duracao_ms, via, pessoa_id: pessoa, pedidos } = dados;
  return { gravacao_id, modo, situacao, ...(motivo && { motivo }), iniciado_em, ...(encerrado_em && { encerrado_em }),
    ...(duracao_ms !== undefined && { duracao_ms }), via, pessoa, pedidos: pedidos.length, revisados: revisao?.marcacoes.length ?? 0,
    conteudo: conteudoDe({ dados, audio }), bytes };
}

/** A frase só sai onde a composição permite: a tela da gravação. A saída da CLI diz só o que a pasta contém. */
function detalhar(gravacao, comFrase) {
  const marcacoes = gravacao.revisao?.marcacoes ?? [];
  const semDito = ({ complemento, ...item }) => ({ ...item, ...(comFrase && complemento && { complemento }) });
  return { ...resumir(gravacao), pasta: gravacao.pasta,
    pedidos: gravacao.dados.pedidos.map(({ pedido_id, inicio_ms, desfecho, frase }) => {
      const marcacao = marcacoes.find((item) => item.pedido_id === pedido_id);
      return { pedido_id, ...(inicio_ms !== undefined && { inicio_ms }), desfecho,
        ...(marcacao && { marcacao: semDito(marcacao) }),
        ...(comFrase && frase && { transcricao: frase.transcricao, texto: frase.texto }) };
    }),
    perdidos: marcacoes.filter(({ pedido_id }) => pedido_id === undefined).map(semDito) };
}

async function exigirGravacao({ armazem }, id) {
  const gravacao = await armazem.ler(id);
  if (!gravacao) throw new RangeError("gravacao_nao_encontrada");
  return gravacao;
}

async function espacoUsado({ registroVoz, gravacoesVoz }) {
  const { audio, conteudo, livre } = await gravacoesVoz.armazem.uso();
  return { resultado: await registroVoz?.tamanho() ?? 0, conteudo, audio, livre };
}

/** Todas as gravações da pessoa; a que está em curso é apagada pela escuta que a faz. */
async function apagarDaPessoa({ armazem }, pessoa) {
  const restaram = [];
  let apagadas = 0;
  for (const { dados: { gravacao_id: id } } of (await armazem.listar({ pessoa })).gravacoes) {
    if (await armazem.apagar(id).catch(() => false)) apagadas += 1;
    else restaram.push(id);
  }
  return { apagadas, ...(restaram.length && { restaram }) };
}

export function criarCatalogoRegistroVoz() {
  const gravacao = parametro("gravacao", "texto", "Identificador da gravação.");
  const pedido = opcional("pedido", "texto", "Identificador do pedido, quando a gravação tem mais de um.");
  const pessoa = parametro("pessoa", "texto", "Identificador da pessoa cadastrada.");
  const daPessoa = { ...pessoa, obrigatorio: false };
  const periodo = [opcional("de", "texto", "Início inclusivo em ISO 8601 UTC."), opcional("ate", "texto", "Fim inclusivo em ISO 8601 UTC.")];
  const gravacoes = (acao) => ["voz", "gravacoes", acao];
  const textos = { resultado: "desfechos, tempos e custo", frase: "transcrição e texto do pedido",
    contexto: "alvos, plano, envio e respostas do Jev", acompanhar: "etapas do pedido no painel; não é um dado guardado" };
  return [
    operacao("registro_voz_consultar", ["registro", "escolhas", "consultar"], "Mostra o que a voz guarda e o espaço usado.", [], ["lido"],
      async (_valores, contexto) => ({ estado: "lido", escolhas: contexto.cadastros.registroVoz.consultar(), espaco: await espacoUsado(contexto) })),
    operacao("registro_voz_definir", ["registro", "escolhas", "definir"], "Liga ou desliga o que a voz guarda; vale para a próxima escuta.",
      [parametro("revisao", "inteiro", "Revisão devolvida pela consulta.", { minimo: 0 }),
        ...CAMPOS_ESCOLHAS.map((nome) => opcional(nome, "booleano", `true guarda ou mostra: ${textos[nome]}.`))],
      ["escolhas_salvas", "inalterado"], (valores, { cadastros }) => cadastros.registroVoz.definir(valores)),
    operacao("registro_voz_limpar", ["registro", "limpar"], "Mostra o que sairia e, com o código da prévia, apaga.",
      [parametro("tipo", "enum", "O que apagar.", { valores: [...TIPOS_LIMPEZA] }), ...periodo, daPessoa,
        { ...gravacao, obrigatorio: false }, opcional("confirmar", "texto", "Código da prévia.")],
      ["previa", "limpo"], (valores, { registroVoz, gravacoesVoz: { armazem, codigoDe } }) =>
        limparRegistrosVoz(valores, { registro: registroVoz, armazem, codigoDe })),
    operacao("gravacao_voz_consentir", gravacoes("consentir"),
      "Registra que a pessoa concordou. Os arquivos ficam sem criptografia própria: quem entra nesta conta do computador consegue ouvi-los.",
      [pessoa, parametro("modos", "lista", "texto, pedidos ou sessao, separados por vírgula."),
        parametro("maior-de-idade", "booleano", "true declara que a pessoa é maior de idade.")], ["consentimento_salvo"],
      ({ pessoa: id, modos, "maior-de-idade": maiorDeIdade }, { cadastros }) =>
        cadastros.registroVoz.consentir({ pessoa: id, modos, maiorDeIdade, registradoPor: "terminal_local" })),
    operacao("gravacao_voz_revogar", gravacoes("revogar"), "Retira o consentimento e apaga as gravações da pessoa.", [pessoa],
      ["revogado", "inalterado"], async (valores, { cadastros, gravacoesVoz }) => {
        const resultado = cadastros.registroVoz.revogar(valores);
        const limpeza = await apagarDaPessoa(gravacoesVoz, valores.pessoa).catch(() => ({ falha: "falha_gravacao" }));
        return limpeza.restaram || limpeza.falha ? { ...resultado, estado: "revogado_em_parte", ...limpeza } : { ...resultado, ...limpeza };
      }),
    operacao("gravacao_voz_consentimentos", gravacoes("consentimentos"), "Lista quem concordou e com o quê.", [], ["lido"],
      (_valores, { cadastros }) => ({ estado: "lido", consentimentos: cadastros.registroVoz.consentimentos() })),
    operacao("gravacao_voz_listar", gravacoes("listar"), "Lista as gravações, da mais nova para a mais antiga.",
      [...periodo, daPessoa, opcional("sem-revisao", "booleano", "true mostra só o que falta revisar.")], ["lido"],
      async ({ de, ate, pessoa: id, "sem-revisao": semRevisao }, { gravacoesVoz: { armazem } }) => {
        const [inicio, fim] = [de === undefined ? -Infinity : instanteUtc(de), ate === undefined ? Infinity : instanteUtc(ate)];
        if (!(inicio <= fim)) return { estado: "filtros_invalidos" };
        await armazem.expurgar();
        const { gravacoes: lidas, ilegiveis } = await armazem.listar({ de: inicio, ate: fim, pessoa: id });
        const itens = lidas.map(resumir).filter(({ pedidos, revisados }) => !semRevisao || revisados < Math.max(pedidos, 1));
        return { estado: "lido", gravacoes: itens, ...(ilegiveis.length && { ilegiveis: ilegiveis.length }) };
      }),
    operacao("gravacao_voz_mostrar", gravacoes("mostrar"), "Mostra a pasta da gravação, o que ela contém e o desfecho dos pedidos.",
      [gravacao], ["lido"], async ({ gravacao: id }, { gravacoesVoz, mostrarFrase }) =>
        ({ estado: "lido", gravacao: detalhar(await exigirGravacao(gravacoesVoz, id), mostrarFrase === true) })),
    operacao("gravacao_voz_parar", gravacoes("parar"), "Encerra o áudio em curso; a escuta continua.", [], ["parada_pedida"],
      async (_valores, { gravacoesVoz: { armazem } }) => {
        await armazem.pedirParada();
        return { estado: "parada_pedida" };
      }),
    operacao("gravacao_voz_revisar", gravacoes("revisar"), "Marca se o pedido foi ouvido e entendido.",
      [gravacao, pedido, parametro("marcacao", "enum", "O que aconteceu com o pedido.", { valores: [...MARCACOES] }),
        opcional("complemento", "texto", "O que foi dito ou devia ser feito."),
        opcional("posicao-ms", "inteiro", "Em nao_ouviu, onde o pedido começa no áudio.", { minimo: 0 })], ["revisado"],
      async ({ gravacao: id, "posicao-ms": posicaoMs, ...marca }, { gravacoesVoz }) => {
        const { dados, revisao } = await exigirGravacao(gravacoesVoz, id);
        if (dados.situacao === "em_curso") throw new RangeError("gravacao_em_curso");
        const nova = revisarGravacao({ gravacao: dados, revisao, ...marca, posicaoMs, em: new Date().toISOString() });
        await gravacoesVoz.armazem.salvarRevisao(id, nova);
        return { estado: "revisado", gravacao_id: id, marcacao: marca.marcacao };
      }),
    operacao("gravacao_voz_avaliar", gravacoes("avaliar"), "Refaz detecção, transcrição e conferência das gravações revisadas, neste computador.",
      [opcional("perfis-audio", "lista", `Perfis a comparar: ${PERFIS_AUDIO_PARAKEET.join(", ")}.`),
        opcional("limiar-dbfs", "numero", "Limiar do detector em dBFS.", { minimo: -90, maximo: 0 }),
        opcional("filtro-detector", "enum", "Filtro da detecção de fala.", { valores: FILTROS_DETECTOR_FALA })], ["avaliado"],
      ({ "perfis-audio": perfis, "limiar-dbfs": limiarDbfs, "filtro-detector": filtroDetector }, { gravacoesVoz, sinalAbortar }) => {
        if (perfis && (new Set(perfis).size !== perfis.length || perfis.some((perfil) => !PERFIS_AUDIO_PARAKEET.includes(perfil)))) {
          throw new RangeError("perfil_audio_invalido");
        }
        return gravacoesVoz.avaliar({ perfis, limiarDbfs, filtroDetector, sinal: sinalAbortar });
      }),
    operacao("gravacao_voz_promover", gravacoes("promover"), "Prepara um caso de teste só de texto; sem arquivo, apenas mostra.",
      [gravacao, pedido, opcional("arquivo", "texto", "Onde salvar o caso; não substitui arquivo existente.")], ["caso_preparado", "caso_salvo"],
      async ({ gravacao: id, pedido: doPedido, arquivo }, { gravacoesVoz }) => {
        const { dados, revisao } = await exigirGravacao(gravacoesVoz, id);
        const caso = prepararCaso({ gravacao: dados, revisao, pedido: doPedido, nomes: gravacoesVoz.nomes() });
        if (arquivo === undefined) return { estado: "caso_preparado", caso };
        await gravacoesVoz.salvarCaso(arquivo, caso);
        return { estado: "caso_salvo", arquivo };
      }),
  ];
}
