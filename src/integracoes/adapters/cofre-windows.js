import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export function criarCofreWindows({ plataforma = process.platform, Entry } = {}) {
  function acessar(nome, operar) {
    try {
      if (plataforma !== "win32") throw new Error();
      const Entrada = Entry ?? require("@napi-rs/keyring").Entry;
      return operar(new Entrada("soundcraft", nome));
    } catch {
      throw new Error("cofre_indisponivel");
    }
  }

  return Object.freeze({
    presente: (nome) => acessar(nome, (entrada) => entrada.getPassword() !== null),
    ler: (nome) => acessar(nome, (entrada) => entrada.getPassword()),
    gravar: (nome, valor) => acessar(nome, (entrada) => entrada.setPassword(valor)),
    remover: (nome) => acessar(nome, (entrada) => entrada.deleteCredential()),
  });
}
