import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

/** Contrato: docs/especificacoes/infra/seguranca-repositorio.md. */
const LIMITE_BYTES = 16 * 1024 * 1024;
const MARCA_FICTICIO = "segredo-ficticio";
const SHA_ZERO = /^0+$/;
const MODO_SUBMODULO = "160000";

const NOME = "(?:api[_-]?key|secret|token|password|passwd|senha)(?:[_-]?(?:access[_-]?)?key)?";
const VALOR = "(?=[\\w~+/=-]{0,256}[A-Za-z])(?=[\\w~+/=-]{0,256}\\d)[\\w~+/=-]{16,512}";

export const REGRAS = [
  { id: "chave_privada", padrao: /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/ },
  { id: "aws", padrao: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { id: "github", padrao: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})\b/ },
  { id: "llm", padrao: /\b(?:sk-(?:ant-)?[A-Za-z0-9_-]{20,}|hf_[A-Za-z0-9]{30,}|gsk_[A-Za-z0-9]{40,})/ },
  { id: "npm", padrao: /\bnpm_[A-Za-z0-9]{36}\b/ },
  { id: "slack", padrao: /\bxox[abprs]-[A-Za-z0-9-]{10,}/ },
  { id: "google", padrao: /\bAIza[0-9A-Za-z_-]{35}/ },
  { id: "jwt", padrao: /\beyJ[A-Za-z0-9_-]{10,2048}\.eyJ[A-Za-z0-9_-]{10,8192}\.[A-Za-z0-9_-]{10}/ },
  { id: "bearer", padrao: /\bBearer\s+(?=[^\s"'`]*\d)[A-Za-z0-9._~+/-]{20,}/i },
  { id: "url_com_senha", padrao: /\b[a-z][a-z0-9+.-]{1,20}:\/\/[^\s/:@"'`<>${}]+:[^\s/@"'`<>${}]{6,}@/i },
  {
    id: "atribuicao",
    padrao: new RegExp(NOME + "[\"']?\\s*[:=]\\s*[\"'](?=[^\"'\\s]*[A-Za-z])(?=[^\"'\\s]*\\d)[^\"'\\s]{16,}[\"']", "i"),
  },
  {
    id: "atribuicao_sem_aspas",
    // Os limites evitam tempo quadrático em linhas muito longas.
    padrao: new RegExp("(?:" + NOME + "=" + VALOR + "(?=[\\s;,]|$)|^\\s{0,64}(?:- )?[\\w-]{0,64}" + NOME + ":\\s{1,16}" + VALOR + "(?=\\s|$))", "i"),
  },
];

const arquivoEnv = (nome) => /^\.env(?:\..+)?$/.test(nome) && nome !== ".env.example";
class ErroNaVarredura extends Error {}

function caminhoSeguro(arquivo) {
  if (REGRAS.some(({ padrao }) => padrao.test(arquivo))) return "[caminho com padrão de segredo ocultado]";
  return arquivo.replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, (caractere) =>
    "\\u" + caractere.codePointAt(0).toString(16).padStart(4, "0"));
}

function executarGit(raiz, args, falha, opcoes = {}) {
  try {
    return execFileSync("git", args, {
      cwd: raiz, stdio: ["pipe", "pipe", "pipe"], maxBuffer: 1024 * 1024 * 1024, ...opcoes,
    });
  } catch {
    throw new ErroNaVarredura(falha);
  }
}

function arquivosDoRepositorio(raiz) {
  const saida = executarGit(raiz, ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    "Não foi possível listar os arquivos com Git.", { encoding: "utf8" });
  return [...new Set(saida.split("\0").filter(Boolean))].sort();
}

/** O redirecionamento do PowerShell 5.1 grava UTF-16 com BOM, que contém bytes nulos e não é binário. */
function decodificar(conteudo) {
  const par = conteudo.length - (conteudo.length % 2);
  if (conteudo[0] === 0xff && conteudo[1] === 0xfe) return conteudo.toString("utf16le", 2, par);
  if (conteudo[0] === 0xfe && conteudo[1] === 0xff) return Buffer.from(conteudo.subarray(2, par)).swap16().toString("utf16le");
  return conteudo.includes(0) ? null : conteudo.toString("utf8");
}

function examinarConteudo(rotulo, conteudo) {
  const texto = decodificar(conteudo);
  if (texto === null) return [];
  return texto.split(/\r?\n/).flatMap((linha, indice) => linha.includes(MARCA_FICTICIO) ? [] :
    REGRAS.filter(({ padrao }) => padrao.test(linha)).map(({ id }) => ({ arquivo: rotulo, linha: indice + 1, regra: id })));
}

/** Achados `{ arquivo, linha, regra }`, sem o valor encontrado. `pulados` recebe os arquivos acima do limite. */
export function verificarSegredos(raiz = process.cwd(), { ler = readFileSync, pulados = [] } = {}) {
  const achados = [];
  for (const arquivo of arquivosDoRepositorio(raiz)) {
    const rotulo = caminhoSeguro(arquivo);
    const caminho = join(raiz, arquivo);
    let conteudo;
    try {
      if (statSync(caminho).size <= LIMITE_BYTES) conteudo = ler(caminho);
      else pulados.push(rotulo);
    } catch (erro) {
      if (erro?.code === "ENOENT") continue;
      throw new ErroNaVarredura(`Não foi possível ler ${rotulo}.`);
    }
    if (arquivoEnv(basename(arquivo))) achados.push({ arquivo: rotulo, linha: 0, regra: "arquivo_env" });
    if (conteudo) achados.push(...examinarConteudo(rotulo, conteudo));
  }
  return achados;
}

/** Num envio por URL o Git informa a URL no lugar do nome. O remoto configurado com ela diz o que já foi publicado. */
function nomeDoRemoto(raiz, remoto) {
  if (!remoto) return undefined;
  const linhas = executarGit(raiz, ["config", "--get-regexp", "^(remote\\..*\\.(url|pushurl)|core\\.repositoryformatversion)$"],
    "Não foi possível ler os remotos.", { encoding: "utf8" }).split(/\r?\n/);
  const achado = linhas.map((linha) => /^remote\.(.+)\.(?:url|pushurl) (.+)$/.exec(linha)).find((m) => m && (m[1] === remoto || m[2] === remoto));
  return achado?.[1];
}

/** Versões de arquivo introduzidas pelos commits que o remoto ainda não tem, inclusive as já apagadas. */
function versoesDoEnvio(raiz, entrada, remoto) {
  const pontas = new Set();
  const conhecidas = new Set();
  for (const linha of entrada.split(/\r?\n/).filter(Boolean)) {
    const [, local, , anterior] = linha.split(" ");
    if (!/^[0-9a-f]{40,64}$/.test(local ?? "") || !/^[0-9a-f]{40,64}$/.test(anterior ?? "")) {
      throw new ErroNaVarredura("Lista de referências do envio inválida.");
    }
    if (SHA_ZERO.test(local)) continue;
    pontas.add(local);
    if (!SHA_ZERO.test(anterior)) conhecidas.add(anterior);
  }
  if (!pontas.size) return new Map();
  const falha = "Não foi possível ler os commits do envio.";
  const tipos = executarGit(raiz, ["cat-file", "--batch-check=%(objecttype)"], falha, {
    encoding: "utf8", input: [...pontas].map((ponta) => ponta + "^{commit}\n").join(""),
  });
  if (tipos.trim().split("\n").some((tipo) => tipo !== "commit")) throw new ErroNaVarredura("Uma referência do envio não aponta para um commit.");
  // A ponta do remoto pode faltar neste clone. Sem ela, a varredura cobre mais commits.
  const presentes = conhecidas.size ? executarGit(raiz, ["cat-file", "--batch-check=%(objectname) %(objecttype)"], falha, {
    encoding: "utf8", input: [...conhecidas].join("\n") + "\n",
  }).split("\n").filter((linha) => /^\S+ (?:commit|tag)$/.test(linha)).map((linha) => linha.split(" ")[0]) : [];
  const nome = nomeDoRemoto(raiz, remoto);
  const campos = executarGit(raiz, ["log", "--raw", "-z", "--diff-merges=separate", "--root", "--no-renames", "--no-abbrev", "--diff-filter=d",
    "--format=", ...pontas, "--not", ...presentes, ...(nome ? [`--remotes=${nome}`] : []), "--"], falha,
  { encoding: "utf8" }).split("\0");
  const versoes = new Map();
  for (let i = 0; i < campos.length; i += 1) {
    const meta = campos[i].trim();
    if (!meta.startsWith(":")) continue;
    if (meta.startsWith("::")) throw new ErroNaVarredura(falha);
    const [, modo, , objeto] = meta.split(" ");
    const arquivo = campos[i += 1];
    if (modo !== MODO_SUBMODULO) versoes.set(`${objeto}\0${arquivo}`, { objeto, arquivo });
  }
  return versoes;
}

/** Varre o que um `git push` enviaria. `entrada` tem o formato que o Git passa ao pre-push. */
export function verificarEnvio(raiz, entrada, remoto, { pulados = [] } = {}) {
  const versoes = [...versoesDoEnvio(raiz, entrada, remoto).values()];
  if (!versoes.length) return [];
  const falha = "Não foi possível ler o conteúdo do envio.";
  const objetos = [...new Set(versoes.map(({ objeto }) => objeto))];
  const tamanhos = new Map(executarGit(raiz, ["cat-file", "--batch-check=%(objectname) %(objectsize)"], falha, {
    encoding: "utf8", input: objetos.join("\n") + "\n",
  }).trim().split("\n").map((linha) => linha.split(" ")).map(([objeto, tamanho]) => [objeto, Number(tamanho)]));
  const legiveis = objetos.filter((objeto) => tamanhos.get(objeto) <= LIMITE_BYTES);
  const saida = legiveis.length ? executarGit(raiz, ["cat-file", "--batch"], falha, { input: legiveis.join("\n") + "\n" }) : Buffer.alloc(0);
  const conteudos = new Map();
  let inicio = 0;
  for (const objeto of legiveis) {
    const corpo = saida.indexOf(10, inicio) + 1;
    const fim = corpo + tamanhos.get(objeto);
    if (!corpo || fim >= saida.length || !saida.toString("latin1", inicio, corpo).startsWith(objeto + " ")) throw new ErroNaVarredura(falha);
    conteudos.set(objeto, saida.subarray(corpo, fim));
    inicio = fim + 1;
  }
  const achados = [];
  for (const { objeto, arquivo } of versoes) {
    const rotulo = caminhoSeguro(arquivo);
    if (arquivoEnv(basename(arquivo))) achados.push({ arquivo: rotulo, linha: 0, regra: "arquivo_env" });
    if (conteudos.has(objeto)) achados.push(...examinarConteudo(rotulo, conteudos.get(objeto)));
    else pulados.push(rotulo);
  }
  return achados;
}

function relatar(verificar) {
  const pulados = [];
  let achados;
  try {
    achados = verificar(pulados);
  } catch (erro) {
    const detalhe = erro instanceof ErroNaVarredura ? erro.message : "Não foi possível concluir a operação.";
    console.error(`Erro na varredura de segredos: ${detalhe}`);
    return 2;
  }
  for (const { arquivo, linha, regra } of achados) console.error(`Possível segredo (${regra}) em ${arquivo}${linha ? `:${linha}` : ""}`);
  for (const arquivo of new Set(pulados)) console.error(`Conteúdo não verificado, acima de 16 MiB: ${arquivo}`);
  if (!achados.length) console.log("Segredos: nenhum padrão conhecido encontrado.");
  return achados.length ? 1 : 0;
}

export function principal(raiz = process.cwd(), opcoes) {
  return relatar((pulados) => verificarSegredos(raiz, { ...opcoes, pulados }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [modo, remoto, ...resto] = process.argv.slice(2);
  if (modo === undefined) process.exitCode = principal();
  else if (modo === "--envio" && !resto.length) {
    process.exitCode = relatar((pulados) => verificarEnvio(process.cwd(), readFileSync(0, "utf8"), remoto, { pulados }));
    if (process.exitCode === 1) console.error("Envio bloqueado. Retire o valor dos commits e revogue a chave se ela for real.");
  } else {
    console.error("Uso: node scripts/verificar-segredos.js [--envio [REMOTO]]");
    process.exitCode = 2;
  }
}
