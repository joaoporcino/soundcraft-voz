import { criarRepositorioRegistroJsonl } from "../integracoes/registro-piloto-jsonl.js";
import { criarHistoricoPilotoLocal } from "../aplicacao/operacoes/historico-piloto-local.js";

export function criarComposicaoRegistroPiloto({ caminho, banco, terminal, repositorio }) {
  let arquivo = repositorio;
  return criarHistoricoPilotoLocal({
    banco, terminal, obterRepositorio: () => arquivo ??= criarRepositorioRegistroJsonl({ caminho }),
  });
}
