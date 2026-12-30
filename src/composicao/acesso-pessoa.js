import { criarComposicaoOperacoesMesa } from "../aplicacao/operacoes/acesso-operacoes-mesa.js";
import { criarComposicaoContextoAcl } from "../aplicacao/operacoes/contexto-acl.js";

/** A mesma ACL para a projeção, o cadastro, a mesa e os carregamentos de etapa. */
export function comporAcessoPessoa({ banco, operador, mesa, historico, processamentos, controles, conferirOrigem, conferirEntrada }) {
  const operacoesMesa = criarComposicaoOperacoesMesa({ banco, operador, mesa, historico, conferirOrigem, conferirEntrada });
  const acl = criarComposicaoContextoAcl({ banco, operacoesMesa, processamentos, controles });
  const { fabricaAcesso } = operacoesMesa;
  const podeAtribuirAdministrador = () => fabricaAcesso().permite({
    ator: operador, operacao: "atribuir_perfil_administrador", alvo: { cadastro: "pessoa" },
  });
  return { operacoesMesa, acl, podeAtribuirAdministrador };
}
