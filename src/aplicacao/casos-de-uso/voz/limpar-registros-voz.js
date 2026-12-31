/**
 * Mostra e apaga o que a voz guardou, por período, pessoa, gravação e tipo. Sem o código da prévia, nada sai.
 * Contrato: docs/especificacoes/aplicacao/casos/voz/limpar-registros-voz.md.
 */
import { instanteUtc } from "../../../dominio/analise/campos-registro.js";
import { linhasParaLimpar } from "../../../dominio/analise/comandos-voz.js";
import { revisaoSemFrase, semTipos, temTipo, TIPOS_CONTEUDO } from "../../../dominio/analise/gravacao-voz.js";

export const TIPOS_LIMPEZA = Object.freeze(["resultado", ...TIPOS_CONTEUDO, "tudo"]);

const chaveDaLinha = ({ versao, tipo, pedido_id }) => `${versao}:${tipo ?? ""}:${pedido_id}`;
/** O complemento da revisão é o que a pessoa disse: conta como frase, mesmo sem a transcrição. */
const temFrase = ({ dados, revisao }) => temTipo(dados, "frase") || revisao?.marcacoes.some(({ complemento }) => complemento !== undefined);
const tiposEm = (item) => [...(temFrase(item) ? ["frase"] : []), ...(temTipo(item.dados, "contexto") ? ["contexto"] : []),
  ...(item.audio ? ["audio"] : [])];

async function apagarConteudo({ dados, revisao, audio }, tipos, armazem) {
  const id = dados.gravacao_id;
  const restante = semTipos(dados, tipos);
  if (!["frase", "contexto"].some((tipo) => temTipo(restante, tipo)) && !(audio && !tipos.includes("audio"))) return armazem.apagar(id);
  await armazem.salvar(restante);
  if (revisao && tipos.includes("frase")) await armazem.salvarRevisao(id, revisaoSemFrase(revisao));
  return audio && tipos.includes("audio") ? armazem.apagarAudio(id) : true;
}

/** `registro` lê e apaga linhas; `armazem` é a pasta das gravações; `codigoDe(texto)` resume a seleção. */
export async function limparRegistrosVoz({ tipo, de, ate, pessoa, gravacao, confirmar }, { registro, armazem, codigoDe }) {
  const inicio = de === undefined ? -Infinity : instanteUtc(de);
  const fim = ate === undefined ? Infinity : instanteUtc(ate);
  if (!TIPOS_LIMPEZA.includes(tipo) || !(inicio <= fim)) return { estado: "filtros_invalidos" };
  if ([de, ate, pessoa, gravacao].every((valor) => valor === undefined)) return { estado: "filtro_obrigatorio" };
  const filtros = { de: inicio, ate: fim, pessoa, gravacao };
  const tipos = tipo === "tudo" ? TIPOS_CONTEUDO : TIPOS_CONTEUDO.filter((item) => item === tipo);
  const comLinhas = ["resultado", "tudo"].includes(tipo);

  // Fecha as interrompidas e tira as vencidas antes de contar o que sairia.
  await armazem.expurgar().catch(() => {});
  let linhas = [];
  let lidas = { gravacoes: [], ilegiveis: [] };
  try {
    if (comLinhas) linhas = linhasParaLimpar(await registro.lerTudo(), filtros);
    if (tipos.length) lidas = await armazem.listar({ de: inicio, ate: fim, pessoa });
  } catch {
    return { estado: "falha_registro" };
  }
  const alvos = lidas.gravacoes.filter(({ dados }) => gravacao === undefined || dados.gravacao_id === gravacao);
  const emUso = alvos.filter(({ dados }) => dados.situacao === "em_curso").map(({ dados }) => dados.gravacao_id);
  const gravacoes = alvos.filter((item) => item.dados.situacao !== "em_curso" && tiposEm(item).some((presente) => tipos.includes(presente)));
  const chaves = linhas.map(chaveDaLinha).sort();
  const codigo = codigoDe(JSON.stringify([tipo, chaves,
    gravacoes.map((item) => [item.dados.gravacao_id, item.bytes, ...tiposEm(item)]).sort(([a], [b]) => (a < b ? -1 : 1))]));
  const avisos = {
    ...(emUso.length && { em_uso: emUso }), ...(lidas.ilegiveis.length && { ilegiveis: lidas.ilegiveis.length }),
  };
  const resumo = {
    registros: linhas.length, gravacoes: gravacoes.length,
    bytes: linhas.reduce((total, linha) => total + JSON.stringify(linha).length + 1, 0)
      + gravacoes.reduce((total, { bytes, audio }) => total + (tipo === "audio" ? audio.bytes : bytes), 0),
    ...avisos,
  };
  if (confirmar === undefined) return { estado: "previa", ...resumo, codigo };
  if (confirmar !== codigo) return { estado: "previa_vencida", ...resumo, codigo };

  // O conteúdo sai primeiro: se parar no meio, sobra o resultado sem conteúdo, e não o contrário.
  const restaram = [];
  for (const item of gravacoes) {
    if (await apagarConteudo(item, tipos, armazem).catch(() => false) !== true) restaram.push(item.dados.gravacao_id);
  }
  let registros = 0;
  let falhou = false;
  if (linhas.length) {
    const sair = new Set(chaves);
    try { registros = await registro.apagar((linha) => sair.has(chaveDaLinha(linha))); } catch { falhou = true; }
  }
  return { estado: restaram.length || falhou ? "limpo_em_parte" : "limpo", registros, gravacoes: gravacoes.length - restaram.length,
    ...(restaram.length && { restaram }), ...(falhou && { registro: "falha_registro" }), ...avisos };
}
