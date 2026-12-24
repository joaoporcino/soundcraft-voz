import { PAPEL_ADMINISTRADOR, PAPEL_DIRIGENTE } from "../../src/aplicacao/operacoes/perfis-iniciais.js";
import { PERMISSOES_ENVIO } from "../../src/dominio/acesso/acl-inicial.js";

export function cadastrarPerfis(banco) {
  for (const papel of [PAPEL_ADMINISTRADOR, PAPEL_DIRIGENTE]) {
    if (!banco.pessoas.consultarPapel(papel.id)) banco.pessoas.cadastrarPapel({ ...papel });
  }
}

/** Regras fixas de cadastros anteriores, para os cenários sem vínculos de equipamento. */
export function concederEnvios(banco, contexto, papel, alvos) {
  return banco.acesso.concederLote(alvos.flatMap(escopo =>
    PERMISSOES_ENVIO.map(permissao => ({ papel, contexto, permissao, escopo }))));
}
