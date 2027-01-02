import { closeSync, linkSync, mkdirSync, mkdtempSync, openSync, readFileSync, renameSync, rmSync, rmdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const esperaPublicacao = new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT));

export function criarRepositorioInstalacaoJson(caminho, { plataforma = process.platform, renomear = renameSync } = {}) {
  const destino = resolve(caminho);

  function lerSincrono() {
    let conteudo;
    try {
      conteudo = readFileSync(destino, "utf8");
    } catch (erro) {
      return { estado: erro.code === "ENOENT" ? "cadastro_ausente" : "arquivo_ilegivel" };
    }
    try {
      return { estado: "lido", cadastro: JSON.parse(conteudo) };
    } catch {
      return { estado: "json_invalido" };
    }
  }

  function limpar(acao) {
    try { acao(); } catch { /* A publicação já pode ter concluído. */ }
  }

  function publicar(cadastro, mover) {
    const conteudo = JSON.stringify(cadastro, null, 2);
    if (conteudo === undefined) throw new TypeError("cadastro_ilegivel");
    const pasta = mkdtempSync(join(dirname(destino), ".cadastro-"));
    const temporario = join(pasta, "instalacao.json");
    try {
      writeFileSync(temporario, conteudo + "\n", { flag: "wx", mode: 0o600 });
      mover(temporario, destino);
    } finally {
      limpar(() => rmSync(temporario, { force: true }));
      limpar(() => rmdirSync(pasta));
    }
  }

  function substituir(temporario, caminhoDestino) {
    let atraso = 10;
    for (;;) {
      try {
        renomear(temporario, caminhoDestino);
        return;
      } catch (erro) {
        if (plataforma !== "win32" || erro.code !== "EPERM" || atraso > 80) throw erro;
        // Mantém a trava e o temporário validado durante a espera por liberação do arquivo.
        Atomics.wait(esperaPublicacao, 0, 0, atraso);
        atraso *= 2;
      }
    }
  }

  function atualizarSincrono(transformar) {
    const caminhoTrava = destino + ".lock";
    let trava;
    try {
      trava = openSync(caminhoTrava, "wx");
    } catch (erro) {
      return { estado: erro.code === "EEXIST" ? "repositorio_ocupado" : "falha_gravacao" };
    }
    try {
      const leitura = lerSincrono();
      if (leitura.estado !== "lido") return leitura;
      const mudanca = transformar(leitura.cadastro);
      if (mudanca.cadastro !== undefined) publicar(mudanca.cadastro, substituir);
      return mudanca.resultado;
    } catch {
      return { estado: "falha_gravacao" };
    } finally {
      limpar(() => closeSync(trava));
      limpar(() => rmSync(caminhoTrava, { force: true }));
    }
  }

  return Object.freeze({
    lerSincrono,
    atualizarSincrono,
    async ler() { return lerSincrono(); },
    async atualizar(transformar) { return atualizarSincrono(transformar); },
    async registrar(cadastro, { criarPasta = false } = {}) {
      try {
        if (criarPasta) mkdirSync(dirname(destino), { recursive: true });
        publicar(cadastro, linkSync);
        return { estado: "registrado" };
      } catch (erro) {
        return { estado: erro.code === "EEXIST" ? "cadastro_ja_existe" : "falha_gravacao" };
      }
    },
  });
}
