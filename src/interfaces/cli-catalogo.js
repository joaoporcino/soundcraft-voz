import { inspect } from "node:util";

const NOME = /^[a-z0-9]+(?:-[a-z0-9]+)*(?![\s\S])/;
const TIPOS = new Set(["texto", "lista", "inteiro", "numero", "booleano", "enum"]);
const RESERVADOS = new Set(["help", "h", "json", "texto"]);
const FORMATO = new Map([["--json", "json"], ["--texto", "texto"]]);
const AJUDA = new Set(["--help", "-h"]);
const NUMERO = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?(?![\s\S])/;
const INTEIRO = /^-?\d+(?![\s\S])/;

function texto(valor) {
  return typeof valor === "string" && valor.trim() !== "";
}

function valorValido(valor, parametro) {
  switch (parametro.tipo) {
    case "texto": return texto(valor) && (!parametro.formato || parametro.formato.test(valor));
    case "lista": return Array.isArray(valor) && valor.length > 0 && [...valor].every(texto)
      && new Set(valor).size === valor.length;
    case "enum": return parametro.valores.includes(valor);
    case "booleano": return typeof valor === "boolean";
    case "inteiro":
      if (!Number.isSafeInteger(valor)) return false;
      break;
    case "numero":
      if (!Number.isFinite(valor)) return false;
      break;
  }
  return valor >= (parametro.minimo ?? -Infinity) && valor <= (parametro.maximo ?? Infinity);
}

function compilarParametro(definicao) {
  const { nome, tipo, descricao, obrigatorio, minimo, maximo, formato, valores } = definicao ?? {};
  const numerico = tipo === "inteiro" || tipo === "numero";
  const limiteValido = tipo === "inteiro" ? Number.isSafeInteger : Number.isFinite;
  if (!texto(nome) || !NOME.test(nome) || RESERVADOS.has(nome) || !TIPOS.has(tipo)
    || !texto(descricao) || typeof obrigatorio !== "boolean"
    || (minimo !== undefined && (!numerico || !limiteValido(minimo)))
    || (maximo !== undefined && (!numerico || !limiteValido(maximo)))
    || (minimo ?? -Infinity) > (maximo ?? Infinity)
    || (formato !== undefined && (typeof formato !== "string" || !["texto", "inteiro", "numero"].includes(tipo)))
    || (tipo === "enum" && (!Array.isArray(valores) || !valores.length || !valores.every(texto)
      || new Set(valores).size !== valores.length))
    || (tipo !== "enum" && valores !== undefined)) throw new TypeError("Parâmetro de CLI inválido");

  const parametro = {
    ...definicao,
    formato: formato === undefined ? null : new RegExp(formato),
    valores: valores?.slice(),
  };
  if (Object.hasOwn(parametro, "valorPadrao")
    && (!valorValido(parametro.valorPadrao, parametro)
      || (parametro.formato && !parametro.formato.test(String(parametro.valorPadrao))))) {
    throw new TypeError("Valor padrão de CLI inválido");
  }
  return parametro;
}

function converter(valor, parametro) {
  if (parametro.formato && !parametro.formato.test(valor)) return undefined;
  switch (parametro.tipo) {
    case "inteiro": return INTEIRO.test(valor) ? Number(valor) : undefined;
    case "numero": return NUMERO.test(valor) ? Number(valor) : undefined;
    case "booleano":
      if (valor === "true") return true;
      return valor === "false" ? false : undefined;
    case "lista": return valor.split(",").map((item) => item.trim());
    default: return valor;
  }
}

function erroUso(mensagem, comando, formato) {
  return { tipo: "erro", mensagem, operacao: comando?.id, formato: formato ?? comando?.formatoPadrao };
}

function analisarOpcoes(opcoes, comando) {
  const parametros = new Map();
  const formatos = opcoes.filter((opcao) => FORMATO.has(opcao));
  const formato = FORMATO.get(formatos[0]);
  if (formatos.length > 1) return erroUso("Escolha um formato de saída.", comando, formato);
  for (let i = 0; i < opcoes.length; i += 1) {
    const opcao = opcoes[i];
    if (FORMATO.has(opcao)) continue;
    const parametro = comando.opcoes.get(opcao);
    if (!parametro) return erroUso("Opção desconhecida ou argumento adicional.", comando, formato);
    if (parametros.has(parametro.nome)) return erroUso("Opção " + opcao + " repetida.", comando, formato);
    const entrada = opcoes[++i];
    if (entrada === undefined || entrada.startsWith("--") || AJUDA.has(entrada)) {
      return erroUso("Informe o valor de " + opcao + ".", comando, formato);
    }
    const valor = converter(entrada, parametro);
    if (valor === undefined || !valorValido(valor, parametro)) {
      return erroUso("Valor inválido para " + opcao + ".", comando, formato);
    }
    parametros.set(parametro.nome, valor);
  }
  for (const [opcao, parametro] of comando.opcoes) {
    if (parametros.has(parametro.nome)) continue;
    if (Object.hasOwn(parametro, "valorPadrao")) parametros.set(parametro.nome, parametro.valorPadrao);
    else if (parametro.obrigatorio) return erroUso("Informe a opção " + opcao + ".", comando, formato);
  }
  return {
    tipo: "executar",
    formato: formato ?? comando.formatoPadrao,
    pedido: { operacao: comando.id, parametros: Object.fromEntries(parametros) },
  };
}

function descricaoParametro(parametro) {
  const detalhes = [parametro.tipo === "lista" ? "lista de texto" : parametro.tipo];
  if (parametro.obrigatorio && !Object.hasOwn(parametro, "valorPadrao")) detalhes.push("obrigatório");
  if (parametro.minimo !== undefined || parametro.maximo !== undefined) {
    detalhes.push("faixa " + (parametro.minimo ?? "sem mínimo") + " a " + (parametro.maximo ?? "sem máximo"));
  }
  if (parametro.valores) detalhes.push(parametro.valores.join(" | "));
  if (Object.hasOwn(parametro, "valorPadrao")) detalhes.push("padrão " + parametro.valorPadrao);
  return detalhes.join(", ");
}

function textoResultado(resultado) {
  return typeof resultado === "string" ? resultado : inspect(resultado, { colors: false, depth: null, customInspect: false });
}

export function criarCliCatalogo(registros, { programa }) {
  const comandos = new Map();
  const errosDeUso = new Map();
  const apresentadores = new Map();
  const grupos = new Set([""]);
  const ids = new Set();
  for (const registro of registros) {
    if (!texto(registro?.id) || ids.has(registro.id)) throw new TypeError("ID de operação inválido ou repetido");
    ids.add(registro.id);
    const exposicao = registro.exposicao?.cli;
    if (exposicao === undefined) continue;
    const { caminho, formatoPadrao = "texto", erroUsoLegado, apresentar } = exposicao ?? {};
    if (!Array.isArray(caminho) || !caminho.length || ![...caminho].every((item) =>
      texto(item) && NOME.test(item) && !RESERVADOS.has(item))
      || !["json", "texto"].includes(formatoPadrao) || !texto(registro.descricao)
      || !Array.isArray(registro.parametros)) throw new TypeError("Exposição de CLI inválida");
    if (apresentar !== undefined) {
      if (typeof apresentar !== "function") throw new TypeError("Apresentador de CLI inválido");
      apresentadores.set(registro.id, apresentar);
    }
    if (erroUsoLegado !== undefined) {
      if (![1, 2].includes(erroUsoLegado?.codigo) || !Object.hasOwn(erroUsoLegado, "resultado")
        || JSON.stringify(erroUsoLegado.resultado) === undefined) throw new TypeError("Erro de uso legado inválido");
      errosDeUso.set(registro.id, structuredClone(erroUsoLegado));
    }
    const rota = caminho.join(" ");
    if (comandos.has(rota)) throw new TypeError("Caminho de CLI repetido");

    const opcoes = new Map();
    for (const definicao of registro.parametros) {
      const parametro = compilarParametro(definicao);
      const opcao = "--" + parametro.nome;
      if (opcoes.has(opcao)) throw new TypeError("Opção de CLI repetida");
      opcoes.set(opcao, parametro);
    }
    for (let i = 1; i < caminho.length; i += 1) grupos.add(caminho.slice(0, i).join(" "));
    comandos.set(rota, { id: registro.id, rota, descricao: registro.descricao, formatoPadrao, opcoes });
  }

  function analisar(argv) {
    if (!Array.isArray(argv) || !argv.every((item) => typeof item === "string")) {
      return erroUso("Argumentos inválidos.");
    }
    const primeiraOpcao = argv.findIndex((item) => item.startsWith("-"));
    const separador = primeiraOpcao < 0 ? argv.length : primeiraOpcao;
    const caminho = argv.slice(0, separador);
    if (!caminho.every((segmento) => NOME.test(segmento))) return erroUso("Caminho de comando inválido.");
    const rota = caminho.join(" ");
    const resto = argv.slice(separador);
    const comando = comandos.get(rota);
    if ((!argv.length || (resto.length === 1 && AJUDA.has(resto[0]))) && (comando || grupos.has(rota))) {
      return { tipo: "ajuda", rota };
    }
    if (!comando) return erroUso("Comando desconhecido ou incompleto. Use --help.");
    return analisarOpcoes(resto, comando);
  }

  function ajuda(rota) {
    const comando = comandos.get(rota);
    const prefixo = rota ? rota + " " : "";
    const filhos = new Map();
    for (const registro of comandos.values()) {
      if (registro.rota === rota || !registro.rota.startsWith(prefixo)) continue;
      const filho = registro.rota.slice(prefixo.length).split(" ")[0];
      filhos.set(filho, comandos.get(prefixo + filho)?.descricao ?? "");
    }
    const caminho = rota ? " " + rota : "";
    const sufixo = comando ? " [opções]" : " <comando>";
    const linhas = ["Uso: " + programa + caminho + sufixo];
    if (comando) linhas.push("", comando.descricao);
    if (filhos.size) {
      linhas.push("", "Comandos:");
      for (const [nome, descricao] of filhos) linhas.push("  " + nome + (descricao ? "  " + descricao : ""));
    }
    linhas.push("", "Opções:", "  -h, --help  Mostra a ajuda.");
    if (comando) {
      for (const [opcao, parametro] of comando.opcoes) {
        linhas.push("  " + opcao + " <valor>  " + parametro.descricao + " (" + descricaoParametro(parametro) + ")");
      }
      linhas.push("  --json  Emite JSON para automação.", "  --texto  Emite saída legível.");
    }
    return linhas.join("\n") + "\n";
  }

  return Object.freeze({
    analisar,
    async executar(argv, { despachar, stdout, stderr }) {
      const analise = analisar(argv);
      if (analise.tipo === "ajuda") {
        stdout.write(ajuda(analise.rota));
        return 0;
      }
      if (analise.tipo === "erro") {
        const { operacao, mensagem, formato } = analise;
        const legado = errosDeUso.get(operacao);
        if (legado && formato === "json") {
          stdout.write(JSON.stringify(legado.resultado) + "\n");
        } else stderr.write(mensagem + "\n");
        return legado?.codigo ?? 2;
      }
      const publicar = (resultado) => {
        const linha = analise.formato === "json" ? JSON.stringify(resultado) : textoResultado(resultado);
        stdout.write(linha + "\n");
      };
      try {
        const resposta = await despachar(analise.pedido, publicar);
        if (resposta.estado === "executado") {
          const apresentar = apresentadores.get(analise.pedido.operacao);
          const codigo = apresentar ? apresentar(resposta.resultado, publicar) : resposta.resultado;
          if ([0, 1, 2].includes(codigo)) return codigo;
        }
        stderr.write(resposta.estado === "negado" ? "Operação negada.\n" : "Falha na operação.\n");
      } catch {
        stderr.write("Falha na operação.\n");
      }
      return 1;
    },
  });
}
