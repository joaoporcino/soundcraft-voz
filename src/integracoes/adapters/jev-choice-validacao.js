function ehObjeto(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function lerPropriedade(valor, chave) {
  const descriptor = Object.getOwnPropertyDescriptor(valor, chave);
  if (!descriptor || !("value" in descriptor)) throw new TypeError("propriedade_invalida");
  return descriptor.value;
}

function lerLista(valor) {
  if (!Array.isArray(valor)) throw new TypeError("lista_invalida");
  const itens = [];
  for (let indice = 0; indice < valor.length; indice += 1) {
    itens.push(lerPropriedade(valor, String(indice)));
  }
  return itens;
}

function textoNaoVazio(valor) {
  return typeof valor === "string" && valor.trim() !== "";
}

function numeroProbabilidadeValido(valor) {
  return typeof valor === "number" && Number.isFinite(valor) && valor >= 0 && valor <= 1;
}

/** Lê as opções de uma expectativa Choice; a expectativa `noul` não tem opções e devolve `null`. */
function opcoesEsperadas(pergunta) {
  if (Object.hasOwn(pergunta, "tipo")) {
    if (lerPropriedade(pergunta, "tipo") !== "noul" || Object.hasOwn(pergunta, "opcoes")) {
      throw new TypeError("expectativas_invalidas");
    }
    return null;
  }
  const opcoes = lerLista(lerPropriedade(pergunta, "opcoes"));
  if (opcoes.length === 0 || opcoes.some((opcao) => !textoNaoVazio(opcao)) || new Set(opcoes).size !== opcoes.length) {
    throw new TypeError("expectativas_invalidas");
  }
  return new Set(opcoes);
}

/** Valida somente a estrutura de respostas Choice e Noul contra perguntas/opções explícitas. */
export function validarRespostaJevChoice(entrada) {
  const erros = [];
  try {
    if (!ehObjeto(entrada)) throw new TypeError("entrada_invalida");
    const perguntas = lerLista(lerPropriedade(entrada, "perguntas"));
    const resposta = lerPropriedade(entrada, "resposta");
    if (perguntas.length === 0 || !ehObjeto(resposta)) throw new TypeError("entrada_invalida");
    const answers = lerPropriedade(resposta, "answers");
    if (!ehObjeto(answers)) throw new TypeError("answers_invalidas");

    const esperadas = new Map();
    for (const pergunta of perguntas) {
      if (!ehObjeto(pergunta)) throw new TypeError("pergunta_invalida");
      const id = lerPropriedade(pergunta, "id");
      const opcoes = opcoesEsperadas(pergunta);
      if (!textoNaoVazio(id) || esperadas.has(id)) throw new TypeError("expectativas_invalidas");
      esperadas.set(id, opcoes);
    }

    const idsResposta = Reflect.ownKeys(answers);
    if (idsResposta.length !== esperadas.size
      || idsResposta.some((id) => typeof id !== "string" || !esperadas.has(id))) {
      erros.push("ids_pergunta_divergentes");
    }

    for (const [id, opcoes] of esperadas) {
      if (!Object.hasOwn(answers, id)) continue;
      const item = lerPropriedade(answers, id);
      if (!ehObjeto(item)) {
        erros.push(`resposta_invalida:${id}`);
        continue;
      }
      if (opcoes === null) {
        if (lerPropriedade(item, "type") !== "noul" || !numeroProbabilidadeValido(lerPropriedade(item, "noul"))) {
          erros.push(`noul_invalido:${id}`);
        }
        continue;
      }
      if (lerPropriedade(item, "type") !== "choice" || !opcoes.has(lerPropriedade(item, "choice"))) {
        erros.push(`choice_invalido:${id}`);
      }
      if (Object.hasOwn(item, "confidence")
        && !numeroProbabilidadeValido(lerPropriedade(item, "confidence"))) {
        erros.push(`confidence_invalida:${id}`);
      }
      if (Object.hasOwn(item, "probabilities")) {
        const probabilities = lerPropriedade(item, "probabilities");
        if (!ehObjeto(probabilities)) {
          erros.push(`probabilities_invalidas:${id}`);
        } else {
          for (const chave of Object.keys(probabilities)) {
            if (!numeroProbabilidadeValido(lerPropriedade(probabilities, chave))) {
              erros.push(`probabilities_invalidas:${id}`);
              break;
            }
          }
        }
      }
    }
  } catch {
    erros.push("entrada_malformada");
  }
  return { valido: erros.length === 0, erros };
}
