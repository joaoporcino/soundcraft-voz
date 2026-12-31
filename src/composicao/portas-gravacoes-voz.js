/** Portas das operações de gravação do terminal; a escuta não depende delas. */
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { criarArmazemDoAmbiente } from "./gravacoes-voz.js";

/** Portas das operações de gravação; `criarSessao` é substituível por testes. */
export function criarGravacoesVoz({ banco, ambiente, armazem = criarArmazemDoAmbiente(ambiente), criarSessao }) {
  return Object.freeze({
    armazem,
    codigoDe: (texto) => createHash("sha256").update(texto).digest("hex").slice(0, 8),
    nomes: () => [...banco.pessoas.listarPessoas({ incluirInativas: true }),
      ...banco.equipamentos.listarEquipamentos({ incluirInativos: true }), ...banco.equipes.listarEquipes(),
      ...banco.eventos.listarEventos()].map(({ nome }) => nome).filter((nome) => typeof nome === "string"),
    async salvarCaso(arquivo, caso) {
      try {
        await writeFile(arquivo, JSON.stringify(caso, null, 2) + "\n", { encoding: "utf8", flag: "wx" });
      } catch (erro) {
        throw new Error(erro.code === "EEXIST" ? "arquivo_existente" : "falha_gravacao", { cause: erro });
      }
    },
    async avaliar(opcoes) {
      const { avaliarGravacoesLocais } = await import("./avaliacao-gravacoes-voz.js");
      return avaliarGravacoesLocais(opcoes, { banco, ambiente, armazem, criarSessao });
    },
  });
}
