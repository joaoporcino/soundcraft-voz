import { mesmoDispositivo, taxaDeEscuta } from "../../../dominio/voz/vinculo-entrada-computador.js";

const INSTALAR = "Instale as dependências da captura no mesmo Python: python -m pip install -r requirements-captura.txt.";
const CONFIGURAR = "Informe em SOUNDCRAFT_PYTHON_CAPTURA ou SOUNDCRAFT_PYTHON o caminho do Python da captura.";
const ORIENTACOES = Object.freeze({
  python_nao_configurado: "Não há Python para a captura: nem variável informada nem .venv na pasta do projeto.",
  backend_indisponivel: "O Python da captura não abriu ou não tem sounddevice e numpy.",
});
const PADRAO = "A descoberta dos dispositivos falhou. Confira o driver de áudio e tente novamente.";

/** Os comandos vêm de quem compôs a porta, que conhece o sistema e o Python usado; cada um fica em sua linha. */
function orientacaoDe({ motivo, comandos }) {
  const texto = ORIENTACOES[motivo];
  if (!texto) return PADRAO;
  return comandos?.length
    ? [texto, "Para instalar, rode na pasta do projeto:", ...comandos].join("\n") : `${texto} ${CONFIGURAR} ${INSTALAR}`;
}

/**
 * Lista os dispositivos de entrada observados agora, sem abrir fluxo. O índice não sai daqui.
 * A entrada padrão do Windows vem primeiro.
 * Contrato: docs/especificacoes/aplicacao/casos/voz/listar-entradas-computador.md.
 */
export async function listarEntradasComputador({ descoberta }) {
  const resposta = descoberta
    ? await descoberta.listar() : { estado: "falha", motivo: "backend_indisponivel" };
  if (resposta.estado !== "ok") {
    return { estado: "falha", motivo: resposta.motivo, orientacao: orientacaoDe(resposta) };
  }
  const observadas = resposta.entradas.filter(({ nome, api }) => nome !== null && api !== null);
  return {
    estado: "lido",
    entradas: observadas.toSorted((a, b) => Number(b.padrao === true) - Number(a.padrao === true))
      .map(({ nome, api, canais, taxas, padrao }) => ({
        nome, api, canais,
        ambigua: observadas.filter((outra) => mesmoDispositivo({ nome, api }, outra)).length > 1,
        ...(padrao && { padrao }),
        ...(taxaDeEscuta(taxas) === undefined && { indisponivel: "taxa_nao_suportada" }),
      })),
  };
}
