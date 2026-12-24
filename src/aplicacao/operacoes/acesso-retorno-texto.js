import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { normalizarNome } from "../../dominio/instalacao/configuracao-piloto.js";
import { filtrarCamposAutorizados } from "./acesso-campos.js";
import { criarAcessoPorContexto } from "./acesso-concessoes.js";

export const NIVEL_ENVIO = "nivel_envio";
const LER_FONTE = "ler_fonte";
const CAMPOS_SESSAO = ["formato", "config_piloto", "pessoa", "contexto", "papeis", "regras", "rotulos_compartilhaveis"];
const objeto = (valor) => valor !== null && typeof valor === "object" && !Array.isArray(valor);
const texto = (valor) => typeof valor === "string" && valor.trim().length > 0 && valor.trim() === valor;
const chavesExatas = (valor, chaves) => objeto(valor) && Object.keys(valor).length === chaves.length
  && chaves.every((chave) => Object.hasOwn(valor, chave));

function indiceValido(valor, maximo) {
  return typeof valor === "string" && /^[1-9]\d?$/.test(valor) && Number(valor) <= maximo;
}

function regraValida(regra) {
  return chavesExatas(regra, ["papel", "permissao", "contexto", "escopo"])
    && texto(regra.papel) && texto(regra.contexto) && [LER_FONTE, NIVEL_ENVIO].includes(regra.permissao)
    && chavesExatas(regra.escopo, ["canal", "aux"])
    && indiceValido(regra.escopo.canal, 24) && indiceValido(regra.escopo.aux, 10);
}

function sessaoValida(sessao) {
  return chavesExatas(sessao, CAMPOS_SESSAO) && sessao.formato === "soundcraft.retorno-texto-acl.v1"
    && texto(sessao.config_piloto) && texto(sessao.pessoa) && texto(sessao.contexto)
    && Array.isArray(sessao.papeis) && sessao.papeis.length > 0 && sessao.papeis.every(texto)
    && new Set(sessao.papeis).size === sessao.papeis.length
    && Array.isArray(sessao.regras) && sessao.regras.every(regraValida)
    && objeto(sessao.rotulos_compartilhaveis);
}

function resolverRotulos(config, autorizados) {
  const rotulos = new Map();
  for (const [chave, rotulo] of Object.entries(autorizados)) {
    if (!indiceValido(chave, 24) || !texto(rotulo) || rotulo.length > 48) return null;
    const normalizado = normalizarNome(rotulo);
    const fonte = config.fontes.find(({ canal }) => canal === Number(chave));
    if (!/^[a-z]+(?:[ -][a-z]+)*$/.test(normalizado)
      || !fonte?.nomes.some((nome) => normalizarNome(nome) === normalizado)) return null;
    rotulos.set(fonte.canal, normalizado);
  }
  return rotulos;
}

/** `configPiloto` é a leitura da configuração do piloto (`lerConfigPiloto`, `bibliotecaControleCompativel`), injetada. */
export function criarLeitorSessaoRetornoTexto(caminho, { lerConfigPiloto, bibliotecaControleCompativel }) {
  const arquivo = texto(caminho) ? resolve(caminho) : null;
  return async function lerSessao() {
    if (!arquivo) return { estado: "identidade_indisponivel" };
    let sessao;
    try { sessao = JSON.parse(await readFile(arquivo, "utf8")); }
    catch { return { estado: "sessao_invalida" }; }
    if (!objeto(sessao) || !texto(sessao.pessoa)) return { estado: "identidade_indisponivel" };
    if (!sessaoValida(sessao)) return { estado: "sessao_invalida" };

    const { config } = await lerConfigPiloto(resolve(dirname(arquivo), sessao.config_piloto));
    const porta = config && /^127\.0\.0\.1:([1-9]\d{0,4})$/.exec(config.mesa.endereco)?.[1];
    if (!porta || Number(porta) > 65535 || !bibliotecaControleCompativel(config)) {
      return { estado: "configuracao_invalida" };
    }
    const pessoa = config.pessoas.find(({ id }) => id === sessao.pessoa);
    if (!pessoa) return { estado: "identidade_indisponivel" };
    const rotulos = resolverRotulos(config, sessao.rotulos_compartilhaveis);
    if (!rotulos) return { estado: "sessao_invalida" };

    const identidade = { ator: pessoa.id, contexto: sessao.contexto };
    const acesso = criarAcessoPorContexto(identidade, {
      resolverIdentidade: (contexto) => contexto,
      carregarPolitica: () => ({ papeis: sessao.papeis, regras: sessao.regras }),
      mapearPermissao: (operacao) => operacao,
    });
    const revisao = createHash("sha256").update(JSON.stringify({ sessao, config })).digest("hex");
    return { config, pessoa: pessoa.id, aux: pessoa.aux_retorno, identidade, rotulos, acesso, revisao };
  };
}

export async function podeAjustarFonte({ acesso, aux }, canal) {
  const alvo = { canal: String(canal), aux: String(aux) };
  return await acesso.permite({ operacao: LER_FONTE, alvo })
    && await acesso.permite({ operacao: NIVEL_ENVIO, alvo });
}

export async function projetarFontesRetorno(sessao) {
  const fontes = [];
  for (const [canal, rotulo] of sessao.rotulos) {
    if (!await podeAjustarFonte(sessao, canal)) continue;
    const campos = filtrarCamposAutorizados({
      dados: { rotulo },
      campos: ["rotulo"],
      contextoConfiavel: sessao.identidade,
      avaliarCampo: ({ campo }) => campo === "rotulo" && sessao.rotulos.has(canal),
    });
    if (campos.rotulo) fontes.push({ canal, rotulo: campos.rotulo });
  }
  return fontes;
}
