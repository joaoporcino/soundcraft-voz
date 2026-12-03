import { readFile } from "node:fs/promises";

const objeto = (valor) => valor !== null && typeof valor === "object" && !Array.isArray(valor);
const texto = (valor) => typeof valor === "string" && valor.trim().length > 0;
const inteiro = (valor, minimo, maximo = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(valor) && valor >= minimo && valor <= maximo;
const unicos = (valores) => new Set(valores).size === valores.length;

function enderecoValido(endereco) {
  return texto(endereco) && endereco.length <= 253
    && endereco.trim() === endereco && !/[\s/@\\?#]/.test(endereco)
    && !/^[a-z][a-z\d+.-]*:\/\//i.test(endereco);
}

function pessoaValida(pessoa) {
  if (!objeto(pessoa) || typeof pessoa.id !== "string" || !/^[a-z]+(?:-[a-z]+)*$/.test(pessoa.id)
    || !texto(pessoa.nome) || !inteiro(pessoa.aux_retorno, 1, 10)
    || (pessoa.canal_microfone !== undefined && !inteiro(pessoa.canal_microfone, 1, 24))
    || (pessoa.canal_usb !== undefined && !inteiro(pessoa.canal_usb, 1))) return false;

  return pessoa.pedal === undefined || (
    objeto(pessoa.pedal) && ["hid", "midi"].includes(pessoa.pedal.tipo) && texto(pessoa.pedal.identificador)
  );
}

function fonteValida(fonte) {
  return objeto(fonte) && inteiro(fonte.canal, 1, 24)
    && Array.isArray(fonte.nomes) && fonte.nomes.length > 0 && fonte.nomes.every(texto);
}

function travasValidas(travas) {
  return objeto(travas)
    && inteiro(travas.passo, 1, 100) && inteiro(travas.passo_maximo, 1, 100)
    && travas.passo <= travas.passo_maximo
    && inteiro(travas.teto, 0, 100) && inteiro(travas.comandos_por_minuto, 1)
    && inteiro(travas.duracao_maxima_fala_ms, 1);
}

function normalizarNome(nome) {
  return nome.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

export function validarConfigPiloto(config) {
  if (!objeto(config) || !objeto(config.mesa) || !enderecoValido(config.mesa.endereco)
    || !["fork-fixado", "7.0.3"].includes(config.mesa.biblioteca)
    || !Array.isArray(config.pessoas) || !inteiro(config.pessoas.length, 1, 2)
    || !config.pessoas.every(pessoaValida)
    || !Array.isArray(config.fontes) || config.fontes.length === 0 || !config.fontes.every(fonteValida)
    || !travasValidas(config.travas)
    || !objeto(config.registro) || config.registro.guardar_texto !== false
    || (config.transcricao !== undefined
      && (!objeto(config.transcricao) || !texto(config.transcricao.modelo)))) return false;

  const pedais = config.pessoas.filter((pessoa) => pessoa.pedal).map((pessoa) => pessoa.pedal.identificador);
  const nomes = config.fontes.flatMap((fonte) => fonte.nomes.map(normalizarNome));
  return unicos(config.pessoas.map((pessoa) => pessoa.id))
    && unicos(config.pessoas.map((pessoa) => pessoa.aux_retorno))
    && unicos(pedais) && unicos(config.fontes.map((fonte) => fonte.canal))
    && nomes.every(texto) && unicos(nomes);
}

export async function carregarConfigPiloto(caminho) {
  try {
    const config = JSON.parse(await readFile(caminho, "utf8"));
    return validarConfigPiloto(config) ? config : null;
  } catch {
    return null;
  }
}
