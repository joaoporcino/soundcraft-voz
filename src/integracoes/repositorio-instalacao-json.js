import { link, mkdtemp, open, readFile, rename, rm, rmdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

export function criarRepositorioInstalacaoJson(caminho) {
  const destino = resolve(caminho);

  async function ler() {
    let conteudo;
    try {
      conteudo = await readFile(destino, "utf8");
    } catch (erro) {
      return { estado: erro.code === "ENOENT" ? "cadastro_ausente" : "arquivo_ilegivel" };
    }
    try {
      return { estado: "lido", cadastro: JSON.parse(conteudo) };
    } catch {
      return { estado: "json_invalido" };
    }
  }

  async function publicar(cadastro, mover) {
    const conteudo = JSON.stringify(cadastro, null, 2);
    if (conteudo === undefined) throw new TypeError("cadastro_ilegivel");
    const pasta = await mkdtemp(join(dirname(destino), ".cadastro-"));
    const temporario = join(pasta, "instalacao.json");
    try {
      await writeFile(temporario, conteudo + "\n", { flag: "wx" });
      await mover(temporario, destino);
    } finally {
      await rm(temporario, { force: true }).catch(() => {});
      await rmdir(pasta).catch(() => {});
    }
  }

  return Object.freeze({
    ler,
    async registrar(cadastro) {
      try {
        // Publica o documento completo de forma exclusiva, inclusive sob corrida.
        await publicar(cadastro, link);
        return { estado: "registrado" };
      } catch (erro) {
        return { estado: erro.code === "EEXIST" ? "cadastro_ja_existe" : "falha_gravacao" };
      }
    },
    async atualizar(transformar) {
      const caminhoTrava = destino + ".lock";
      let trava;
      try {
        trava = await open(caminhoTrava, "wx");
      } catch (erro) {
        return { estado: erro.code === "EEXIST" ? "repositorio_ocupado" : "falha_gravacao" };
      }
      try {
        const leitura = await ler();
        if (leitura.estado !== "lido") return leitura;
        const mudanca = transformar(leitura.cadastro);
        if (mudanca.cadastro !== undefined) await publicar(mudanca.cadastro, rename);
        return mudanca.resultado;
      } catch {
        return { estado: "falha_gravacao" };
      } finally {
        await trava.close().catch(() => {});
        await rm(caminhoTrava, { force: true }).catch(() => {});
      }
    },
  });
}
