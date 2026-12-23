import { Linter } from "eslint";

const SETTERS = new Set([
  "setFaderLevel", "setFaderLevelDB", "setMute", "setSolo", "setPan", "setGain",
  "mute", "unmute", "toggleMute", "changeFaderLevel", "fadeTo", "fadeToDB", "setPost", "setPostProc",
  "setThreshold", "setAttack", "setHold", "setRelease", "setDepth", "setRatio", "setOutputGain", "setSoftKnee",
  "setAutoGain", "setBypass", "setEnabled", "setTone", "setFrequency", "setSlope", "setQ", "setGainDB",
  "setInvert", "setInvertL", "setInvertR",
]);
const QUADRO_ESCRITA = /^(3:::SET[DS])\^/;
const MODULO_SOUNDCRAFT = /(?:^|[\\/])soundcraft-ui-[^\\/]+/;

function lerFonteJS(fonte, arquivo = "<entrada>") {
  const linter = new Linter();
  const mensagens = linter.verify(fonte, [{
    languageOptions: { ecmaVersion: "latest", sourceType: "module" },
    linterOptions: { noInlineConfig: true },
  }]);
  const erro = mensagens.find(({ fatal }) => fatal);
  const codigo = linter.getSourceCode();
  if (erro || !codigo) throw new Error(`${arquivo}: JavaScript inválido${erro ? ` na linha ${erro.line}: ${erro.message}` : ""}`);
  return codigo;
}

export function lerArvoreJS(fonte, arquivo) {
  return lerFonteJS(fonte, arquivo).ast;
}

function* nosDaArvore(no, chaves) {
  yield no;
  for (const chave of chaves[no.type] ?? []) {
    const filhos = Array.isArray(no[chave]) ? no[chave] : [no[chave]];
    for (const filho of filhos) if (filho) yield* nosDaArvore(filho, chaves);
  }
}

function definicao(no, codigo) {
  for (let escopo = codigo.getScope(no); escopo; escopo = escopo.upper) {
    const variavel = escopo.set.get(no.name);
    if (variavel) return variavel.defs.length === 1 ? variavel.defs[0] : undefined;
  }
  return undefined;
}

function valorLiteral(no, codigo, visitados = new Set()) {
  if (no?.type === "Literal" && ["string", "number"].includes(typeof no.value)) return no.value;
  if (no?.type === "TemplateLiteral" && !no.expressions.length) return no.quasis[0].value.cooked;
  if (no?.type !== "Identifier") return undefined;
  const def = definicao(no, codigo);
  if (def?.parent?.kind !== "const" || def.node.id.type !== "Identifier" || visitados.has(def)) return undefined;
  visitados.add(def);
  return valorLiteral(def.node.init, codigo, visitados);
}

function nomeDaChave(no, codigo) {
  const chave = no.property ?? no.key;
  return !no.computed && chave.type === "Identifier" ? chave.name : valorLiteral(chave, codigo);
}

function metodoDoAlias(no, codigo, visitados) {
  const def = definicao(no, codigo);
  if (!def || visitados.has(def)) return undefined;
  visitados.add(def);
  if (def.type === "ImportBinding" && def.node.type === "ImportSpecifier" && MODULO_SOUNDCRAFT.test(def.parent.source.value)) {
    return def.node.imported.name ?? def.node.imported.value;
  }
  if (def.parent?.kind !== "const") return undefined;
  if (def.node.id.type === "Identifier") return metodoReferenciado(def.node.init, codigo, visitados);
  if (def.node.id.type === "ObjectPattern") {
    const item = def.node.id.properties.find((p) => p.type === "Property" && p.value === def.name);
    if (item) return nomeDaChave(item, codigo) ?? null;
  }
  return undefined;
}

/** null indica uma chave sem resolução estática e undefined indica ausência de método conhecido. */
function metodoReferenciado(no, codigo, visitados = new Set()) {
  if (no?.type === "ChainExpression") return metodoReferenciado(no.expression, codigo, visitados);
  if (no?.type === "Identifier") return metodoDoAlias(no, codigo, visitados);
  if (no?.type === "MemberExpression") return nomeDaChave(no, codigo) ?? null;
  if (no?.type === "CallExpression" && no.callee.type === "MemberExpression" && nomeDaChave(no.callee, codigo) === "bind") {
    return metodoReferenciado(no.callee.object, codigo, visitados);
  }
  return undefined;
}

function metodoInvocado(callee, codigo) {
  const metodo = metodoReferenciado(callee, codigo);
  if (callee.type === "MemberExpression" && (metodo === "call" || metodo === "apply")) {
    return metodoReferenciado(callee.object, codigo);
  }
  return metodo;
}

function origemEstatica(no) {
  if (no.type === "ImportExpression" || no.type === "ImportDeclaration"
    || no.type === "ExportNamedDeclaration" || no.type === "ExportAllDeclaration") {
    if (no.source?.type === "Literal" && typeof no.source.value === "string") return no.source.value;
  }
  return undefined;
}

function metodoLocalizado(no, codigo) {
  const { callee, arguments: argumentos } = no;
  if (callee.type !== "Identifier" || callee.name !== "localizarMetodo") return undefined;
  if (definicao(callee, codigo)?.type !== "FunctionName" || argumentos.length < 2) return undefined;
  return valorLiteral(argumentos[1], codigo) ?? null;
}

function quadro(no) {
  const prefixo = no.type === "Literal" ? no.value
    : no.type === "TemplateLiteral" ? no.quasis[0].value.cooked : undefined;
  return typeof prefixo === "string" ? QUADRO_ESCRITA.exec(prefixo)?.[1] : undefined;
}

export function analisarFonteJS(fonte, { arquivo, contextoSoundcraft = false } = {}) {
  const codigo = lerFonteJS(fonte, arquivo);
  const nos = [...nosDaArvore(codigo.ast, codigo.visitorKeys)];
  const referencias = [...new Set(nos.map(origemEstatica).filter((ref) => ref !== undefined))];
  const soundcraft = contextoSoundcraft || MODULO_SOUNDCRAFT.test(arquivo ?? "")
    || referencias.some((ref) => MODULO_SOUNDCRAFT.test(ref));
  const escritas = [];
  const dinamicos = [];

  for (const no of nos) {
    const linha = no.loc.start.line;
    const protocolo = quadro(no);
    if (protocolo) escritas.push({ linha, motivo: protocolo });
    if (no.type !== "CallExpression") continue;

    const invocado = metodoInvocado(no.callee, codigo);
    if (SETTERS.has(invocado)) escritas.push({ linha, motivo: invocado });
    else if (soundcraft && invocado === null) dinamicos.push({ linha, motivo: "chave_dinamica" });

    if (!soundcraft) continue;
    const localizado = metodoLocalizado(no, codigo);
    if (SETTERS.has(localizado)) escritas.push({ linha, motivo: localizado });
    else if (localizado === null) dinamicos.push({ linha, motivo: "localizador_dinamico" });
  }
  return { referencias, escritas, dinamicos };
}
