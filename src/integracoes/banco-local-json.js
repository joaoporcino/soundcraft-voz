import { campoInvalidoCadastroInstalacao } from "../dominio/instalacao/cadastro-instalacao.js";
import { criarCadastrosLocais } from "../dominio/instalacao/cadastros-locais.js";
import { eventoPadraoVazio, ID_EVENTO_PADRAO, temConteudo } from "../dominio/eventos/evento-padrao.js";
import { mudaramOsAdministradores } from "../dominio/eventos/administradores-efetivos.js";
import { exigirPermissaoDoPerfil, ID_PAPEL_ADMINISTRADOR } from "../dominio/acesso/perfis.js";
import { buscar, criarCadastrosJson, incrementar } from "./cadastros-json.js";
import { criarEventosJson } from "./eventos-json.js";
import { criarAcessoEMesaJson } from "./acesso-mesa-json.js";
import { criarEntradasComputadorJson } from "./entradas-computador-json.js";
import { criarCalendarioJson } from "./calendario-json.js";
import { criarPalavraAvisoJson, criarServicoVozJson } from "./palavra-aviso-json.js";
import { criarRegistroVozJson } from "./registro-voz-json.js";
import { criarConexoesPortasJson } from "./conexoes-portas-json.js";
import { criarVinculosCadastroJson } from "./vinculos-cadastro-json.js";
import { relogioSistema } from "./relogio-sistema.js";

// O agregado vazio só existe durante a operação. A revisão sobrevive à remoção do último item.
function abrirPadrao(banco) {
  if (buscar(banco.eventos, ID_EVENTO_PADRAO)) return;
  const revisao = banco.revisaoEventoPadrao ?? { encarnacao: incrementar(banco.ultimaEncarnacao), contador: 0 };
  banco.eventos.push({ ...eventoPadraoVazio(), etapas: [], revisao });
}

function fecharPadrao(banco) {
  const evento = buscar(banco.eventos, ID_EVENTO_PADRAO);
  const { revisao } = evento;
  if (revisao.contador) banco.ultimaEncarnacao = Math.max(banco.ultimaEncarnacao, revisao.encarnacao);
  if (temConteudo(evento)) {
    delete banco.revisaoEventoPadrao;
  } else {
    banco.eventos = banco.eventos.filter((item) => item !== evento);
    if (revisao.contador) banco.revisaoEventoPadrao = revisao;
  }
}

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
    abrirPadrao(banco);
    try {
      documentoAtivo = leitura.cadastro;
      return consultar(banco, leitura.cadastro);
    } finally {
      documentoAtivo = undefined;
    }
  }

  /** A permissão que vale é a de antes da escrita: a própria escrita não a concede. */
  function exigirPermissaoSeMudarAdministrador(anterior, depois, podeAtribuirAdministrador) {
    const antes = JSON.parse(anterior);
    if (!mudaramOsAdministradores(antes.cadastros, depois)) return;
    documentoAtivo = antes;
    exigirPermissaoDoPerfil(ID_PAPEL_ADMINISTRADOR, podeAtribuirAdministrador);
  }

  /** Com `guarda`, a escrita que dá ou retira o perfil de administrador sem a permissão é recusada. */
  function gravar(executar, guarda) {
    const resposta = repositorio.atualizarSincrono((documento) => {
      try {
        const banco = validar(documento);
        abrirPadrao(banco);
        const anterior = JSON.stringify(documento);
        documentoAtivo = documento;
        const valor = executar(banco, documento);
        const resultado = { estado: "concluido", valor };
        if (anterior === JSON.stringify(documento)) return { resultado };
        if (guarda) exigirPermissaoSeMudarAdministrador(anterior, banco, guarda.podeAtribuirAdministrador);
        documentoAtivo = documento;
        fecharPadrao(banco);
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

  const alterar = (executar) => gravar(executar);
  const calendario = criarCalendarioJson(ler, alterar, relogio);
  /** As portas que gravam papéis, pessoas, equipes, eventos, etapas e relações. O calendário não dá perfil. */
  const portasDoCadastro = (escrever) => ({
    ...criarCadastrosJson(ler, escrever), ...criarEventosJson(ler, escrever, calendario),
    relacoesCadastro: criarVinculosCadastroJson(ler, escrever, calendario),
  });
  const banco = Object.freeze({ ...portasDoCadastro(alterar), ...criarAcessoEMesaJson(ler, alterar), calendario,
    conexoesPortas: criarConexoesPortasJson(ler, alterar),
    entradasComputador: criarEntradasComputadorJson(ler, alterar), palavraDeAviso: criarPalavraAvisoJson(ler, alterar),
    servicoVoz: criarServicoVozJson(ler, alterar), registroVoz: criarRegistroVozJson(ler, alterar),
    /** O mesmo banco para quem age sob a ACL: `podeAtribuirAdministrador()` diz se pode mexer no perfil. */
    guardado: (podeAtribuirAdministrador) => Object.freeze({
      ...banco, ...portasDoCadastro((executar) => gravar(executar, { podeAtribuirAdministrador })),
    }),
  });
  return banco;
}
