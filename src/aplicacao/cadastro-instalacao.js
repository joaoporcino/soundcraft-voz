import { campoInvalidoCadastroInstalacao } from "../dominio/instalacao/cadastro-instalacao.js";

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
  const { mesa, equipamentos, fontesNoMixer, retornosDeOuvido } = leitura.cadastro;
  const nomes = new Map([[mesa.id, mesa.modelo], ...equipamentos.map(({ id, nome }) => [id, nome])]);

  return {
    estado: "lido",
    mesa: mesa.id,
    equipamentos: equipamentos.map(({ id, nome, tipo }) => ({ id, nome, tipo })),
    fontes: fontesNoMixer.map(({ equipamento, canaisMesaInformados }) => ({
      equipamento, nome: nomes.get(equipamento), canaisMesaInformados,
    })),
    retornos: retornosDeOuvido.map(({ medusa, via, saidaLogicaMesa, portaFisicaMesa }) => ({
      medusa, via, saidaLogicaMesa, portaFisicaMesa,
      situacao: situacaoRetorno({ saidaLogicaMesa, portaFisicaMesa }),
    })),
  };
}
