import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const SHA = /^(?:[a-f0-9]{40}|[a-f0-9]{64})(?![\s\S])/;
const ZERO = /^0+$/;

/** O estado da base já passa de 1 MiB, o limite padrão do Node para a saída. */
const LIMITE_DA_SAIDA = 64 * 1024 * 1024;

export function git(args, raiz, opcoes = {}) {
  return execFileSync("git", args, {
    cwd: raiz, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: LIMITE_DA_SAIDA, ...opcoes,
  });
}

function shaDoEvento(valor, campo, aceitaZero = false) {
  if (typeof valor !== "string" || !SHA.test(valor) || (!aceitaZero && ZERO.test(valor))) {
    throw new Error(campo + " deve conter um SHA Git completo do evento");
  }
  return valor;
}

function lerPayload(caminho) {
  try {
    const payload = JSON.parse(readFileSync(caminho, "utf8"));
    if (payload && typeof payload === "object" && !Array.isArray(payload)) return payload;
  } catch { /* O conteúdo pode conter dados do evento. */ }
  throw new Error("GITHUB_EVENT_PATH indisponível ou inválido");
}

function buscar(raiz, args, motivo) {
  try {
    git(["fetch", "--no-tags", "--no-recurse-submodules", ...args], raiz, {
      timeout: 30_000, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    });
  } catch {
    throw new Error(motivo + " após tentativa de busca em origin");
  }
}

function verificarCommit(raiz, hash, origem, aceitaTag = false) {
  const comando = ["rev-parse", "--verify", "--end-of-options", hash + "^{commit}"];
  const tentar = () => {
    try {
      const commit = git(comando, raiz).trim();
      return commit === hash || (aceitaTag && SHA.test(commit)) ? commit : null;
    } catch { return null; }
  };
  const inicial = tentar();
  if (inicial) return inicial;
  const motivo = origem + " indisponível (" + hash + ")";
  buscar(raiz, ["origin", hash], motivo);
  const recuperado = tentar();
  if (!recuperado) throw new Error(motivo + " após tentativa de busca em origin");
  return recuperado;
}

function obterPadrao(raiz, nome) {
  if (typeof nome !== "string" || !nome) {
    throw new Error("Branch padrão ausente ou inválida no evento");
  }
  const ref = "refs/heads/" + nome;
  const remota = "refs/remotes/origin/" + nome;
  try { git(["check-ref-format", ref], raiz); } catch { throw new Error("Branch padrão inválida no evento"); }
  const resolver = () => git(["rev-parse", "--verify", "--end-of-options", remota + "^{commit}"], raiz).trim();
  try { return resolver(); } catch {
    buscar(raiz, ["origin", ref + ":" + remota], "Branch padrão indisponível");
  }
  try { return resolver(); } catch { throw new Error("Branch padrão indisponível após tentativa de busca em origin"); }
}

function paisDoCommit(raiz, commit) {
  return git(["show", "-s", "--no-show-signature", "--format=%P", commit, "--"], raiz).trim().split(" ").filter(Boolean);
}

function compararPush(raiz, payload, ambiente, testada, tag) {
  const ref = payload.ref;
  if (typeof ref !== "string" || !/^refs\/(?:heads|tags)\/.+/.test(ref) || ref !== ambiente.GITHUB_REF) {
    throw new Error("A referência ou o destino do push diverge da revisão testada");
  }
  try { git(["check-ref-format", ref], raiz); } catch { throw new Error("Referência Git inválida no push"); }
  const depois = shaDoEvento(payload.after, "push.after");
  if ((tag ? verificarCommit(raiz, depois, "Destino do push", true) : depois) !== testada) {
    throw new Error("O destino do push diverge da revisão testada");
  }
  const antes = shaDoEvento(payload.before, "push.before", true);
  if (!ZERO.test(antes)) return { base: verificarCommit(raiz, antes, "Base do push", tag) };

  if (payload.created !== true) throw new Error("O SHA zero de push.before exige um evento de criação");
  const nomePadrao = payload.repository?.default_branch;
  const padrao = obterPadrao(raiz, nomePadrao);
  if (ref === "refs/heads/" + nomePadrao && padrao === testada && paisDoCommit(raiz, testada).length === 0) {
    return { base: null, padrao };
  }
  let bases;
  try { bases = git(["merge-base", "--all", padrao, testada], raiz).trim().split(/\s+/); } catch {
    throw new Error("Ancestral comum indisponível para a referência criada e a branch padrão");
  }
  if (bases.length !== 1 || !SHA.test(bases[0])) throw new Error("Ancestral comum ambíguo para a referência criada");
  return { base: bases[0], padrao };
}

export function compararCI(raiz, ambiente) {
  const { GITHUB_EVENT_NAME: evento, GITHUB_EVENT_PATH: caminho, GITHUB_SHA, GITHUB_REF } = ambiente;
  if (!["pull_request", "push"].includes(evento)) throw new Error("Evento GitHub Actions sem comparação de revisão");
  const payload = lerPayload(caminho);
  if (evento === "push" && payload.deleted === true) throw new Error("Push de exclusão não tem revisão candidata");
  const tag = evento === "push" && GITHUB_REF?.startsWith("refs/tags/");
  const sha = shaDoEvento(GITHUB_SHA, "GITHUB_SHA");
  const testada = tag ? verificarCommit(raiz, sha, "GITHUB_SHA", true) : sha;
  const head = git(["rev-parse", "--verify", "HEAD^{commit}"], raiz).trim();
  if (head !== testada) throw new Error("HEAD do checkout diverge de GITHUB_SHA");
  if (git(["status", "--porcelain=v1", "-z", "--untracked-files=all"], raiz)) {
    throw new Error("O modo CI exige um checkout limpo");
  }
  if (git(["rev-parse", "--is-shallow-repository"], raiz).trim() === "true") {
    buscar(raiz, ["--unshallow", "origin"], "Histórico completo indisponível");
    if (git(["rev-parse", "--is-shallow-repository"], raiz).trim() === "true") {
      throw new Error("O checkout permanece raso após a busca em origin");
    }
  }
  if (evento === "push") return { evento, testada, ...compararPush(raiz, payload, ambiente, testada, tag) };

  const base = shaDoEvento(payload.pull_request?.base?.sha, "pull_request.base.sha");
  const ponta = shaDoEvento(payload.pull_request?.head?.sha, "pull_request.head.sha");
  const pais = paisDoCommit(raiz, testada);
  if (!Number.isSafeInteger(payload.number) || payload.number < 1 || GITHUB_REF !== "refs/pull/" + payload.number + "/merge"
    || pais.length !== 2 || pais[0] !== base || pais[1] !== ponta) {
    throw new Error("O merge testado não corresponde à referência, base e ponta da pull request");
  }
  return { evento, testada, base: verificarCommit(raiz, base, "Base da pull request"),
    ponta_pr: verificarCommit(raiz, ponta, "Ponta da pull request") };
}

export function listarAlterados(raiz, { base, testada }) {
  const diff = ["diff", "--name-only", "--no-renames", "-z"];
  const listas = testada
    ? [base === null
      ? git(["ls-tree", "-r", "--name-only", "-z", testada, "--"], raiz)
      : git([...diff, base, testada, "--"], raiz)]
    : [
      git([...diff, "--cached", base, "--"], raiz),
      git([...diff, "--"], raiz),
      git(["ls-files", "--others", "--exclude-standard", "-z"], raiz),
    ];
  return new Set(listas.flatMap(lista => lista.split("\0")).filter(Boolean).sort());
}

export function listarArquivos(raiz, revisao) {
  const caminhos = (args) => git(args, raiz).split("\0").filter(Boolean);
  if (revisao === null) return new Set();
  if (revisao !== undefined) return new Set(caminhos(["ls-tree", "-r", "--name-only", "-z", revisao, "--"]));

  const removidos = new Set(caminhos(["ls-files", "--deleted", "-z"]));
  const atuais = caminhos(["ls-files", "--cached", "--others", "--exclude-standard", "-z"]);
  return new Set(atuais.filter((arquivo) => !removidos.has(arquivo)));
}
