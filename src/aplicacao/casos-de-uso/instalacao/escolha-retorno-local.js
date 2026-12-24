import { consultarCadastroInstalacao, situacaoRetorno } from "./cadastro-instalacao.js";
import {
  campoInvalidoCadastroInstalacao, localizarRetornoCadastrado, retornoEmUso,
} from "../../../dominio/instalacao/cadastro-instalacao.js";
import { criarPessoa } from "../../../dominio/pessoas/pessoa.js";

function atualizarCadastro(repositorio, transformar) {
  return repositorio.atualizar((cadastro) => {
    const campo = campoInvalidoCadastroInstalacao(cadastro);
    return campo === null ? transformar(cadastro) : { resultado: { estado: "cadastro_invalido", campo } };
  });
}

export function registrarMusicoLocal(repositorio, dados) {
  const pessoa = criarPessoa(dados);
  return atualizarCadastro(repositorio, (cadastro) => {
    const musicos = cadastro.musicos ?? [];
    if (musicos.some(({ id }) => id === pessoa.id)) {
      return { resultado: { estado: "musico_ja_cadastrado" } };
    }
    return {
      cadastro: { ...cadastro, musicos: [...musicos, pessoa] },
      resultado: { estado: "musico_registrado", musico: pessoa },
    };
  });
}

function resultadoEscolha(cadastro, escolha, estado) {
  const retorno = localizarRetornoCadastrado(cadastro, escolha);
  return {
    estado, escolha,
    saidaLogicaMesa: retorno.saidaLogicaMesa,
    portaFisicaMesa: retorno.portaFisicaMesa,
    situacao: situacaoRetorno(retorno),
  };
}

export function escolherRetornoLocal(repositorio, { musico, equipamento, medusa, via }) {
  const escolha = { musico, equipamento, medusa, via };
  return atualizarCadastro(repositorio, (cadastro) => {
    const recusar = (estado) => ({ resultado: { estado } });
    if (!(cadastro.musicos ?? []).some(({ id }) => id === musico)) return recusar("musico_nao_cadastrado");
    const inativos = cadastro.cadastros?.equipamentosInativos ?? [];
    if (inativos.includes(equipamento) || !cadastro.fontesNoMixer.some((fonte) => fonte.equipamento === equipamento)) {
      return recusar("equipamento_indisponivel");
    }
    if (inativos.includes(medusa) || !localizarRetornoCadastrado(cadastro, escolha)) return recusar("retorno_indisponivel");
    const escolhas = cadastro.escolhasRetorno ?? [];
    if (retornoEmUso(cadastro, escolha, escolhas)) return recusar("retorno_em_uso");

    return {
      cadastro: { ...cadastro, escolhasRetorno: [...escolhas.filter((item) => item.musico !== musico), escolha] },
      resultado: resultadoEscolha(cadastro, escolha, "escolha_salva"),
    };
  });
}

export async function consultarEscolhaRetornoLocal(repositorio, musico) {
  const leitura = await consultarCadastroInstalacao(repositorio);
  if (leitura.estado !== "lido") return leitura;
  const { cadastro } = leitura;
  if (!(cadastro.musicos ?? []).some(({ id }) => id === musico)) return { estado: "musico_nao_cadastrado" };
  const escolha = cadastro.escolhasRetorno?.find((item) => item.musico === musico);
  return escolha ? resultadoEscolha(cadastro, escolha, "lido") : { estado: "escolha_ausente" };
}
