import { readFile } from "node:fs/promises";

const objeto = (valor) => valor !== null && typeof valor === "object" && !Array.isArray(valor);
const texto = (valor) => typeof valor === "string" && valor.trim().length > 0;
const inteiro = (valor, minimo, maximo = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(valor) && valor >= minimo && valor <= maximo;

function enderecoValido(endereco) {
  return texto(endereco) && endereco.length <= 253
    && endereco.trim() === endereco && !/[\s/@\\?#]/.test(endereco)
    && !/^[a-z][a-z\d+.-]*:\/\//i.test(endereco);
}

export function normalizarNome(nome) {
  return nome.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

function registrarUnico(valores, valor) {
  if (valores.has(valor)) return false;
  valores.add(valor);
  return true;
}

function campoInvalidoPessoas(pessoas) {
  if (!Array.isArray(pessoas) || !inteiro(pessoas.length, 1, 2)) return "pessoas";
  const ids = new Set();
  const retornos = new Set();
  const pedais = new Set();
  for (const [indice, pessoa] of pessoas.entries()) {
    const campo = `pessoas[${indice}]`;
    if (!objeto(pessoa)) return campo;
    if (typeof pessoa.id !== "string" || !/^[a-z]+(?:-[a-z]+)*$/.test(pessoa.id)
      || !registrarUnico(ids, pessoa.id)) return `${campo}.id`;
    if (!texto(pessoa.nome)) return `${campo}.nome`;
    if (!inteiro(pessoa.aux_retorno, 1, 10) || !registrarUnico(retornos, pessoa.aux_retorno)) {
      return `${campo}.aux_retorno`;
    }
    if (pessoa.canal_microfone !== undefined && !inteiro(pessoa.canal_microfone, 1, 24)) {
      return `${campo}.canal_microfone`;
    }
    if (pessoa.canal_usb !== undefined && !inteiro(pessoa.canal_usb, 1)) return `${campo}.canal_usb`;
    const { pedal } = pessoa;
    if (pedal === undefined) continue;
    if (!objeto(pedal)) return `${campo}.pedal`;
    if (!["hid", "midi"].includes(pedal.tipo)) return `${campo}.pedal.tipo`;
    if (!texto(pedal.identificador) || !registrarUnico(pedais, pedal.identificador)) {
      return `${campo}.pedal.identificador`;
    }
  }
  return null;
}

function campoInvalidoFontes(fontes) {
  if (!Array.isArray(fontes) || fontes.length === 0) return "fontes";
  const canais = new Set();
  const nomes = new Set();
  for (const [indice, fonte] of fontes.entries()) {
    const campo = `fontes[${indice}]`;
    if (!objeto(fonte)) return campo;
    if (!inteiro(fonte.canal, 1, 24) || !registrarUnico(canais, fonte.canal)) return `${campo}.canal`;
    if (!Array.isArray(fonte.nomes) || fonte.nomes.length === 0) return `${campo}.nomes`;
    for (const [indiceNome, nome] of fonte.nomes.entries()) {
      const normalizado = texto(nome) && normalizarNome(nome);
      if (!normalizado || !registrarUnico(nomes, normalizado)) return `${campo}.nomes[${indiceNome}]`;
    }
  }
  return null;
}

function campoInvalidoConfigPiloto(config) {
  if (!objeto(config)) return "$";
  if (!objeto(config.mesa)) return "mesa";
  if (!enderecoValido(config.mesa.endereco)) return "mesa.endereco";
  if (!["fork-fixado", "7.0.3"].includes(config.mesa.biblioteca)) return "mesa.biblioteca";
  const campo = campoInvalidoPessoas(config.pessoas) ?? campoInvalidoFontes(config.fontes);
  if (campo) return campo;
  const { travas, registro, transcricao } = config;
  if (!objeto(travas)) return "travas";
  if (!inteiro(travas.passo, 1, 100)) return "travas.passo";
  if (!inteiro(travas.passo_maximo, travas.passo, 100)) return "travas.passo_maximo";
  if (!inteiro(travas.teto, 0, 100)) return "travas.teto";
  if (!inteiro(travas.comandos_por_minuto, 1)) return "travas.comandos_por_minuto";
  if (!inteiro(travas.duracao_maxima_fala_ms, 1)) return "travas.duracao_maxima_fala_ms";
  if (!objeto(registro)) return "registro";
  if (registro.guardar_texto !== false) return "registro.guardar_texto";
  if (transcricao !== undefined) {
    if (!objeto(transcricao)) return "transcricao";
    if (!texto(transcricao.modelo)) return "transcricao.modelo";
  }
  return null;
}

export function validarConfigPiloto(config) {
  return campoInvalidoConfigPiloto(config) === null;
}

export function bibliotecaControleCompativel(config) {
  return config.mesa.biblioteca === "fork-fixado";
}

export function paresConfiguradosPiloto({ pessoas, fontes }) {
  return pessoas.map(({ id, aux_retorno: aux }) => ({
    pessoa: id,
    pares: fontes.map(({ canal }) => ({ canal, aux })),
  }));
}

export async function lerConfigPiloto(caminho) {
  let conteudo;
  try { conteudo = await readFile(caminho, "utf8"); }
  catch { return { estado: "arquivo_ilegivel" }; }

  let config;
  try { config = JSON.parse(conteudo); }
  catch { return { estado: "json_invalido" }; }

  const campo = campoInvalidoConfigPiloto(config);
  return campo ? { estado: "campo_invalido", campo } : { config };
}

export async function carregarConfigPiloto(caminho) {
  const { config } = await lerConfigPiloto(caminho);
  return config ?? null;
}
