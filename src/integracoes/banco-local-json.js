import { campoInvalidoCadastroInstalacao } from "../dominio/instalacao/cadastro-instalacao.js";
import { criarCadastrosLocais } from "../dominio/instalacao/cadastros-locais.js";
import { criarCadastrosJson } from "./cadastros-json.js";
import { criarEventosJson } from "./eventos-json.js";
import { criarAcessoEMesaJson } from "./acesso-mesa-json.js";
import { criarEntradasComputadorJson } from "./entradas-computador-json.js";
import { criarCalendarioJson } from "./calendario-json.js";
import { criarPalavraAvisoJson } from "./palavra-aviso-json.js";
import { criarConexoesPortasJson } from "./conexoes-portas-json.js";
import { criarVinculosCadastroJson } from "./vinculos-cadastro-json.js";
import { relogioSistema } from "./relogio-sistema.js";

export function criarBancoLocalJson(repositorio, { relogio = relogioSistema } = {}) {
  let documentoAtivo;

  function validar(documento) {
    const campo = campoInvalidoCadastroInstalacao(documento);
    if (campo !== null) throw new Error(`cadastro_invalido: ${campo}`);
    documento.cadastros ??= criarCadastrosLocais();
    return documento.cadastros;
  }

  function ler(consultar) {
    if (documentoAtivo) return structuredClone(consultar(documentoAtivo.cadastros, documentoAtivo));
    const leitura = repositorio.lerSincrono();
    if (leitura.estado !== "lido") throw new Error(leitura.estado);
    const banco = validar(leitura.cadastro);
    try {
      documentoAtivo = leitura.cadastro;
      return consultar(banco, leitura.cadastro);
    } finally {
      documentoAtivo = undefined;
    }
  }

  function alterar(executar) {
    const resposta = repositorio.atualizarSincrono((documento) => {
      try {
        const banco = validar(documento);
        const anterior = JSON.stringify(documento);
        documentoAtivo = documento;
        const valor = executar(banco, documento);
        const resultado = { estado: "concluido", valor };
        if (anterior === JSON.stringify(documento)) return { resultado };
        validar(documento);
        return { cadastro: documento, resultado };
      } catch (erro) {
        return { resultado: { estado: "falha", erro } };
      } finally {
        documentoAtivo = undefined;
      }
    });
    if (resposta.estado === "concluido") return resposta.valor;
    if (resposta.estado === "falha") throw resposta.erro;
    throw new Error(resposta.estado);
  }

  const cadastros = criarCadastrosJson(ler, alterar);
  const calendario = criarCalendarioJson(ler, alterar, relogio);
  const eventos = criarEventosJson(ler, alterar, calendario);
  return Object.freeze({ ...cadastros, ...eventos, ...criarAcessoEMesaJson(ler, alterar), calendario,
    conexoesPortas: criarConexoesPortasJson(ler, alterar), relacoesCadastro: criarVinculosCadastroJson(ler, alterar, calendario),
    entradasComputador: criarEntradasComputadorJson(ler, alterar), palavraDeAviso: criarPalavraAvisoJson(ler, alterar) });
}
