import { link, mkdtemp, readFile, rm, rmdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

export function criarRepositorioInstalacaoJson(caminho) {
  const destino = resolve(caminho);
  return Object.freeze({
    async ler() {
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
    },
    async registrar(cadastro) {
      let pasta;
      let temporario;
      try {
        const conteudo = JSON.stringify(cadastro, null, 2);
        if (conteudo === undefined) return { estado: "falha_gravacao" };
        pasta = await mkdtemp(join(dirname(destino), ".cadastro-"));
        temporario = join(pasta, "instalacao.json");
        await writeFile(temporario, conteudo + "\n", { flag: "wx" });
        // Publica o documento completo de forma exclusiva, inclusive sob corrida.
        await link(temporario, destino);
        return { estado: "registrado" };
      } catch (erro) {
        return { estado: erro.code === "EEXIST" ? "cadastro_ja_existe" : "falha_gravacao" };
      } finally {
        if (temporario) await rm(temporario, { force: true }).catch(() => {});
        if (pasta) await rmdir(pasta).catch(() => {});
      }
    },
  });
}
