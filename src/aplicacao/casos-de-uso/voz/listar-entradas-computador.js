import { mesmoDispositivo } from "../../../dominio/voz/vinculo-entrada-computador.js";

const INSTALAR = "Instale as dependências da captura no mesmo Python: python -m pip install -r requirements-captura.txt.";
const CONFIGURAR = "Informe em SOUNDCRAFT_PYTHON_CAPTURA ou SOUNDCRAFT_PYTHON o caminho do Python da captura.";
const ORIENTACOES = Object.freeze({
  python_nao_configurado: `${CONFIGURAR} ${INSTALAR}`,
  backend_indisponivel: `O Python da captura não abriu ou não tem sounddevice e numpy. ${CONFIGURAR} ${INSTALAR}`,
});
const PADRAO = "A descoberta dos dispositivos falhou. Confira o driver de áudio e tente novamente.";

/**
 * Lista os dispositivos de entrada observados agora, sem abrir fluxo. O índice não sai daqui.
 * Contrato: docs/especificacoes/aplicacao/casos/voz/listar-entradas-computador.md.
 */
export async function listarEntradasComputador({ descoberta }) {
  const resposta = descoberta
    ? await descoberta.listar() : { estado: "falha", motivo: "backend_indisponivel" };
  if (resposta.estado !== "ok") {
    return { estado: "falha", motivo: resposta.motivo, orientacao: ORIENTACOES[resposta.motivo] ?? PADRAO };
  }
  const observadas = resposta.entradas.filter(({ nome, api }) => nome !== null && api !== null);
  return {
    estado: "lido",
    entradas: observadas.map(({ nome, api, canais }) => ({
      nome, api, canais,
      ambigua: observadas.filter((outra) => mesmoDispositivo({ nome, api }, outra)).length > 1,
    })),
  };
}
