import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

export const FORMATO_SUITE = "soundcraft.suite.v1";
const DIFF_MAXIMO = 32 * 1024 * 1024;
const EXCLUIDAS = new Set(["NODE_TEST_CONTEXT", "TYPESAFE_API_KEY", "JEV_API_KEY", "GITHUB_STEP_SUMMARY",
  "SOUNDCRAFT_RESUMO_ADERENCIA", "SOUNDCRAFT_RELATORIO_ADERENCIA", "SOUNDCRAFT_ADERENCIA_CONCORRENCIA"]);

/** O mesmo ambiente na suíte e no cenário isolado: sem credencial e sem variável do próprio verificador. */
export function ambienteDosTestes(origem = process.env) {
  return Object.fromEntries(Object.entries(origem).filter(([nome]) => !EXCLUIDAS.has(nome.toUpperCase())));
}

/** Identifica commit, alterações locais, arquivos novos e Node. Qualquer diferença impede aproveitar o resultado. */
export function assinaturaDaArvore(raiz, { platform, arch, version } = process) {
  const git = (args) => execFileSync("git", args, { cwd: raiz, maxBuffer: DIFF_MAXIMO, stdio: ["ignore", "pipe", "pipe"] });
  const hash = createHash("sha256");
  const incluir = (valor) => hash.update(valor).update("\0");
  for (const valor of [platform, arch, version]) incluir(valor);
  incluir(git(["rev-parse", "--verify", "HEAD^{commit}"]));
  incluir(git(["diff", "--binary", "--no-ext-diff", "--no-textconv", "HEAD", "--"]));
  const novos = git(["ls-files", "--others", "--exclude-standard", "-z"]).toString("utf8").split("\0").filter(Boolean);
  for (const arquivo of novos.sort()) {
    incluir(arquivo);
    incluir(createHash("sha256").update(readFileSync(join(raiz, arquivo))).digest());
  }
  return hash.digest("hex");
}

export function listarArquivosDeTeste(raiz) {
  return readdirSync(join(raiz, "test"), { recursive: true })
    .filter((arquivo) => arquivo.endsWith(".test.js"))
    .map((arquivo) => "test/" + arquivo.split(sep).join("/")).sort();
}

/** Divisão estável: do maior arquivo para o menor, cada um vai para a parte mais leve até ali. */
export function arquivosDaParte(raiz, arquivos, { parte, total }) {
  const partes = Array.from({ length: total }, () => ({ peso: 0, arquivos: [] }));
  const pesados = arquivos.map((arquivo) => ({ arquivo, peso: statSync(join(raiz, arquivo)).size }))
    .sort((a, b) => b.peso - a.peso || (a.arquivo < b.arquivo ? -1 : 1));
  for (const { arquivo, peso } of pesados) {
    const leve = partes.reduce((menor, atual) => (atual.peso < menor.peso ? atual : menor));
    leve.peso += peso;
    leve.arquivos.push(arquivo);
  }
  return partes[parte - 1].arquivos.sort();
}

export const chaveDoCenario = (arquivo, cenario) => JSON.stringify([arquivo, cenario]);

/** Junta os eventos do executor: só o teste de primeiro nível, aprovado e de nome único no arquivo, serve como prova. */
export function criarColetor(raiz) {
  const ocorrencias = new Map();
  let falhas = 0;
  return {
    receber(type, { name, file, nesting, skip, todo, details }) {
      // Como no executor do Node, a falha de um teste pendente não reprova a suíte.
      if (type === "test:fail" && todo === undefined) falhas += 1;
      if (details?.type === "suite" || !file) return;
      const chave = chaveDoCenario(relative(raiz, file).split(sep).join("/"), name);
      const atual = ocorrencias.get(chave) ?? { vezes: 0, aprovado: true };
      ocorrencias.set(chave, { vezes: atual.vezes + 1,
        aprovado: atual.aprovado && type === "test:pass" && nesting === 0 && skip === undefined && todo === undefined });
    },
    get falhas() { return falhas; },
    aprovados: () => [...ocorrencias].filter(([, { vezes, aprovado }]) => vezes === 1 && aprovado).map(([chave]) => JSON.parse(chave)),
  };
}

const listaDeTextos = (valor) => Array.isArray(valor) && valor.every((item) => typeof item === "string");

function parteValida(dados) {
  return dados?.formato === FORMATO_SUITE && typeof dados.assinatura === "string" && dados.falhas === 0
    && Number.isSafeInteger(dados.parte) && Number.isSafeInteger(dados.total) && dados.parte >= 1 && dados.parte <= dados.total
    && listaDeTextos(dados.arquivos) && Array.isArray(dados.aprovados) && dados.aprovados.every((par) => listaDeTextos(par) && par.length === 2);
}

/**
 * Lê o resultado de uma suíte inteira, em um arquivo ou em uma pasta com todas as partes. Devolve `motivo`, sem
 * aprovações, quando falta uma parte ou um arquivo de teste, houve falha ou a árvore testada é outra.
 */
export function lerResultadoDaSuite(raiz, caminho) {
  let partes;
  try {
    const arquivos = statSync(caminho).isDirectory()
      ? readdirSync(caminho).filter((nome) => nome.endsWith(".json")).map((nome) => join(caminho, nome)) : [caminho];
    partes = arquivos.map((arquivo) => JSON.parse(readFileSync(arquivo, "utf8")));
  } catch { return { motivo: "resultado da suíte ausente ou ilegível" }; }
  if (!partes.length || !partes.every(parteValida)) return { motivo: "resultado da suíte inválido ou com falha" };
  const { total } = partes[0];
  if (partes.length !== total || partes.some((parte) => parte.total !== total)
    || new Set(partes.map(({ parte }) => parte)).size !== total) return { motivo: "partes da suíte ausentes ou repetidas" };
  const assinatura = assinaturaDaArvore(raiz);
  if (partes.some((parte) => parte.assinatura !== assinatura)) return { motivo: "suíte executada em outra árvore ou versão do Node" };
  const executados = partes.flatMap(({ arquivos }) => arquivos).sort();
  if (JSON.stringify(executados) !== JSON.stringify(listarArquivosDeTeste(raiz))) return { motivo: "arquivos de teste fora da suíte" };
  return { aprovados: new Set(partes.flatMap(({ aprovados }) => aprovados.map(([arquivo, cenario]) => chaveDoCenario(arquivo, cenario)))) };
}
