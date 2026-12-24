import { avaliarConcessao } from '../../dominio/acesso/avaliar-concessao.js';

function objetoPlano(valor) {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) return false;
  const prototipo = Object.getPrototypeOf(valor);
  return prototipo === Object.prototype || prototipo === null;
}

function campo(valor, nome) {
  const descritor = Object.getOwnPropertyDescriptor(valor, nome);
  return descritor && Object.hasOwn(descritor, 'value') ? descritor.value : undefined;
}

function texto(valor) {
  return typeof valor === 'string' && valor.trim().length > 0;
}

function alvoCopiado(alvo) {
  if (!objetoPlano(alvo)) return null;
  const chaves = Reflect.ownKeys(alvo);
  if (chaves.length === 0 || chaves.some(chave => typeof chave !== 'string')) return null;
  const copia = Object.create(null);
  for (const chave of chaves) {
    const valor = campo(alvo, chave);
    if (!texto(valor)) return null;
    copia[chave] = valor;
  }
  return copia;
}

/** Compõe dependências confiáveis; não autentica o contexto nem resolve a política. */
export function criarAcessoPorContexto(contextoConfiavel, dependencias) {
  if (!objetoPlano(dependencias)) throw new TypeError('dependências de acesso inválidas');
  const resolverIdentidade = campo(dependencias, 'resolverIdentidade');
  const carregarPolitica = campo(dependencias, 'carregarPolitica');
  const mapearPermissao = campo(dependencias, 'mapearPermissao');
  if (typeof resolverIdentidade !== 'function'
      || typeof carregarPolitica !== 'function' || typeof mapearPermissao !== 'function') {
    throw new TypeError('dependências de acesso inválidas');
  }

  return {
    async permite(solicitacao) {
      try {
        if (!objetoPlano(solicitacao)) return false;
        const operacao = campo(solicitacao, 'operacao');
        const alvo = alvoCopiado(campo(solicitacao, 'alvo'));
        if (!texto(operacao) || !alvo) return false;

        const permissao = await mapearPermissao(operacao);
        if (!texto(permissao)) return false;
        const identidade = await resolverIdentidade(contextoConfiavel);
        if (!objetoPlano(identidade)) return false;
        const ator = campo(identidade, 'ator');
        const contexto = campo(identidade, 'contexto');
        if (!texto(ator) || !texto(contexto)) return false;

        const politica = await carregarPolitica({ ator, contexto });
        if (!objetoPlano(politica)) return false;
        return avaliarConcessao({
          papeis: campo(politica, 'papeis'),
          regras: campo(politica, 'regras'),
          permissao,
          contexto,
          alvo,
        });
      } catch {
        return false;
      }
    },
  };
}
