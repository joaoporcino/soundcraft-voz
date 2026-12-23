import { createContext, useContext } from "react";

/**
 * Cor por função, com os nomes ANSI do terminal. Sem cor, cada função devolve `undefined`;
 * negrito, inverso e os prefixos em texto continuam. `linear` pede texto sem molduras, para leitor de tela.
 */
export function criarTema({ cor = true, linear = false } = {}) {
  const ansi = (nome) => (cor ? nome : undefined);
  return Object.freeze({
    linear, foco: ansi("cyan"), sucesso: ansi("green"), erro: ansi("red"), aviso: ansi("yellow"), titulo: ansi("blue"),
  });
}

export const ContextoTema = createContext(criarTema());
export const useTema = () => useContext(ContextoTema);
