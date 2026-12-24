import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { criarCapturadorAudio } from "../integracoes/captura-porta.js";
import { criarBackendSounddevice } from "../integracoes/adapters/captura-continua-sounddevice.js";
import { ID_PAPEL_ADMINISTRADOR } from "../dominio/acesso/perfis.js";
import { semearPerfisIniciais } from "../aplicacao/operacoes/perfis-iniciais.js";
import { criarIdentidadeTerminal } from "../aplicacao/casos-de-uso/acesso/index.js";
import { criarCatalogoGestaoCadastros, criarConsultaTopologiaInstalacao } from "../aplicacao/operacoes/catalogo-gestao-cadastros.js";
import { criarCatalogoOperacoesMesa } from "../aplicacao/operacoes/catalogo-operacoes-mesa.js";
import { contextoOperadorPiloto } from "../aplicacao/operacoes/catalogo-operacoes-piloto.js";
import { criarComposicaoInstalacao } from "./instalacao.js";
import { criarComposicaoOperacoesMesa } from "../aplicacao/operacoes/acesso-operacoes-mesa.js";
import { criarComposicaoRegistroPiloto } from "./registro-piloto.js";
import { criarCatalogoEntradasComputador } from "../aplicacao/operacoes/catalogo-entradas-computador.js";
import { criarCatalogoHistorico } from "../aplicacao/operacoes/catalogo-historico.js";

/** Registros do catálogo comum que não dependem de uma interface; a CLI e o terminal partem deles. */
export function criarOperacoesComuns() {
  // Só as concessões do administrador: os alvos de mesa não são conhecidos aqui e saem do perfil em memória.
  const semearPerfilAdministrador = (banco, evento) => semearPerfisIniciais({
    banco, contexto: evento, envios: [], canais: [], somente: [ID_PAPEL_ADMINISTRADOR],
  });
  return [...criarCatalogoOperacoesMesa(), ...criarCatalogoGestaoCadastros({ semearPerfilAdministrador }),
    ...criarCatalogoEntradasComputador(), ...criarCatalogoHistorico(),
    criarConsultaTopologiaInstalacao({ modoLocal: contextoOperadorPiloto.modo })];
}

const RAIZ = fileURLToPath(new URL("../../", import.meta.url));

/** Comandos para preparar o Python da captura, para copiar e rodar na pasta do projeto. */
function comandosDeInstalacao({ python, local, windows }) {
  const doProjeto = windows ? ".venv\\Scripts\\python" : ".venv/bin/python";
  const instalar = (executavel) => `${executavel} -m pip install -r requirements-captura.txt`;
  if (!python) return [`${windows ? "python" : "python3"} -m venv .venv`, instalar(doProjeto)];
  if (python === local) return [instalar(doProjeto)];
  return [instalar(windows ? `& "${python}"` : `"${python}"`)];
}

/**
 * Descoberta das entradas de áudio do computador: só lista, sem abrir fluxo. A biblioteca ASIO é habilitada
 * porque o caminho USB DAW da mesa passa por ela. Sem as variáveis, vale o Python do `.venv` do projeto,
 * conferido a cada listagem.
 */
export function criarDescobertaEntradas({
  ambiente, criarBackend = criarBackendSounddevice, raiz = RAIZ, plataforma = process.platform,
}) {
  const { SOUNDCRAFT_PYTHON_CAPTURA: captura, SOUNDCRAFT_PYTHON: geral } = ambiente;
  const windows = plataforma === "win32";
  const local = path.join(raiz, ".venv", ...(windows ? ["Scripts", "python.exe"] : ["bin", "python"]));
  return Object.freeze({
    async listar() {
      // Variável definida, mesmo vazia, é a escolha de quem abriu o terminal.
      const python = captura === undefined && geral === undefined
        ? (existsSync(local) ? local : undefined) : (captura || geral)?.trim();
      const falha = (motivo) => ({ estado: "falha", motivo, comandos: comandosDeInstalacao({ python, local, windows }) });
      if (!python) return falha("python_nao_configurado");
      const resposta = await criarCapturadorAudio({ backend: criarBackend({ python, asio: true }) }).listarEntradas();
      return resposta.motivo === "backend_indisponivel" ? falha(resposta.motivo) : resposta;
    },
  });
}

/** Histórico local de pedidos, quando o ambiente o habilita. */
export function criarRegistroDoAmbiente({ ambiente, banco, terminal }) {
  const caminho = ambiente.SOUNDCRAFT_REGISTRO;
  return caminho ? criarComposicaoRegistroPiloto({ caminho, banco, terminal }) : undefined;
}

/**
 * Composição comum da CLI e do terminal: só aqui o ambiente escolhe o armazenamento.
 * Quem usa o terminal é administrador, com a mesma identidade nas duas interfaces; o ambiente não a escolhe.
 */
export function criarComposicaoTerminal({ ambiente }) {
  const instalacao = criarComposicaoInstalacao({ caminhoPadrao: ambiente.SOUNDCRAFT_BANCO || undefined });
  const banco = instalacao.banco;
  const terminal = criarIdentidadeTerminal();
  const registro = criarRegistroDoAmbiente({ ambiente, banco, terminal });
  const entradasComputador = criarDescobertaEntradas({ ambiente });
  return Object.freeze({
    instalacao,
    cadastros: banco,
    terminal,
    entradasComputador,
    operacoesMesa: criarComposicaoOperacoesMesa({ banco, mesa: undefined, terminal }),
    ator: contextoOperadorPiloto,
    registros: criarOperacoesComuns(),
    contexto: Object.freeze({
      instalacao, cadastros: banco, terminal, entradasComputador, ator: contextoOperadorPiloto, ...(registro ? { registro } : {}),
    }),
  });
}
