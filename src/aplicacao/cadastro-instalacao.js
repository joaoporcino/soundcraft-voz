import { campoInvalidoCadastroInstalacao, localizarRetornoCadastrado } from "../dominio/instalacao/cadastro-instalacao.js";
import { proximaRevisaoVinculos } from "../dominio/instalacao/vinculo-entrada.js";

export function situacaoRetorno({ saidaLogicaMesa, portaFisicaMesa }) {
  return saidaLogicaMesa !== null && portaFisicaMesa !== null ? "mapeado" : "mapeamento_pendente";
}

export async function consultarCadastroInstalacao(repositorio) {
  const leitura = await repositorio.ler();
  if (leitura.estado !== "lido") return leitura;
  const campo = campoInvalidoCadastroInstalacao(leitura.cadastro);
  return campo === null ? leitura : { estado: "cadastro_invalido", campo };
}

export async function registrarCadastroInstalacao({ origem, repositorio }) {
  const leitura = await consultarCadastroInstalacao(origem);
  if (leitura.estado !== "lido") return leitura;
  const { cadastro } = leitura;
  const resultado = await repositorio.registrar(cadastro);
  return resultado.estado === "registrado" ? { ...resultado, mesa: cadastro.mesa.id } : resultado;
}

export async function consultarOpcoesRetorno(repositorio) {
  const leitura = await consultarCadastroInstalacao(repositorio);
  if (leitura.estado !== "lido") return leitura;
  const { mesa, equipamentos, fontesNoMixer, retornosDeOuvido, cadastros } = leitura.cadastro;
  const inativos = new Set(cadastros?.equipamentosInativos);
  const nomes = new Map([[mesa.id, mesa.modelo], ...equipamentos.map(({ id, nome }) => [id, nome])]);

  return {
    estado: "lido",
    mesa: mesa.id,
    equipamentos: equipamentos.filter(({ id }) => !inativos.has(id)).map(({ id, nome, tipo }) => ({ id, nome, tipo })),
    fontes: fontesNoMixer.filter(({ equipamento }) => !inativos.has(equipamento)).map(({ equipamento, canaisMesaInformados = [] }) => ({
      equipamento, nome: nomes.get(equipamento), canaisMesaInformados,
    })),
    retornos: retornosDeOuvido.filter(({ medusa }) => !inativos.has(medusa)).map(({ medusa, via, saidaLogicaMesa, portaFisicaMesa }) => ({
      medusa, via, saidaLogicaMesa, portaFisicaMesa,
      situacao: situacaoRetorno({ saidaLogicaMesa, portaFisicaMesa }),
    })),
  };
}

function editarCadastro(repositorio, editar) {
  return repositorio.atualizar((cadastro) => {
    const campoInicial = campoInvalidoCadastroInstalacao(cadastro);
    if (campoInicial !== null) return { resultado: { estado: "cadastro_invalido", campo: campoInicial } };
    const resultado = editar(cadastro);
    if (resultado.estado !== "atualizado") return { resultado };
    const campo = campoInvalidoCadastroInstalacao(cadastro);
    if (campo !== null) return { resultado: { estado: "cadastro_invalido", campo } };
    return { cadastro, resultado };
  });
}

export function atualizarPortaInstalacao(repositorio, { equipamento, porta, nome, tipo }) {
  const campos = Object.fromEntries(Object.entries({ nome, tipo }).filter(([, valor]) => valor !== undefined));
  const valores = Object.values(campos);
  if (!valores.length || valores.some((valor) => typeof valor !== "string" || !valor.trim())) {
    return { estado: "alteracao_invalida" };
  }
  return editarCadastro(repositorio, (cadastro) => {
    const dono = equipamento === cadastro.mesa.id ? cadastro.mesa
      : cadastro.equipamentos.find(({ id }) => id === equipamento);
    const item = dono?.portas?.find(({ id }) => id === porta);
    if (!item) return { estado: "nao_encontrado" };
    Object.assign(item, campos);
    return { estado: "atualizado", porta: item };
  });
}

export function atualizarCanaisFonteInstalacao(repositorio, { equipamento, canais }) {
  if (!Array.isArray(canais)) return { estado: "alteracao_invalida" };
  const canaisMesaInformados = Array.from(canais, (canal) =>
    typeof canal === "string" && /^[1-9]\d*(?![\s\S])/u.test(canal) ? Number(canal) : NaN);
  return editarCadastro(repositorio, (cadastro) => {
    const fontes = cadastro.fontesNoMixer.filter((fonte) => fonte.equipamento === equipamento);
    if (!fontes.length) return { estado: "nao_encontrado" };
    if (fontes.length > 1) return { estado: "fonte_ambigua" };
    const [fonte] = fontes;
    if (JSON.stringify(fonte.canaisMesaInformados) !== JSON.stringify(canaisMesaInformados)) {
      cadastro.revisaoVinculos = proximaRevisaoVinculos(cadastro.revisaoVinculos);
    }
    fonte.canaisMesaInformados = canaisMesaInformados;
    return { estado: "atualizado", fonte };
  });
}

export function atualizarMapeamentoRetornoInstalacao(repositorio, {
  medusa, via, "saida-logica": saida, "porta-fisica": porta,
  "limpar-saida-logica": limparSaida, "limpar-porta-fisica": limparPorta,
}) {
  const ids = [saida, porta].filter((id) => id !== undefined);
  const flags = [limparSaida, limparPorta].filter((flag) => flag !== undefined);
  if (ids.some((id) => typeof id !== "string" || !id.trim()) || flags.some((flag) => typeof flag !== "boolean")
    || (limparSaida && saida !== undefined) || (limparPorta && porta !== undefined)
    || (!limparSaida && !limparPorta && saida === undefined && porta === undefined)) {
    return { estado: "alteracao_invalida" };
  }
  return editarCadastro(repositorio, (cadastro) => {
    const retorno = localizarRetornoCadastrado(cadastro, { medusa, via });
    if (!retorno) return { estado: "nao_encontrado" };
    if (limparSaida || saida !== undefined) retorno.saidaLogicaMesa = limparSaida ? null : saida;
    if (limparPorta || porta !== undefined) retorno.portaFisicaMesa = limparPorta ? null : porta;
    return { estado: "atualizado", retorno };
  });
}
