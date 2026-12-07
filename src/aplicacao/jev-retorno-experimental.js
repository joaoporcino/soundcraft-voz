import { criarSessaoRetornoSoundcraft } from "./composicao-controle-retorno.js";
import { criarTransporteJev } from "../integracoes/adapters/jev-transporte.js";
import {
  bibliotecaControleCompativel, normalizarNome, validarConfigPiloto,
} from "../integracoes/configuracao-piloto.js";

const NIVEL = 55;
const AJUSTAR = "ajustar_violao_55";
const SEM_COMANDO = "sem_comando";
const FRASE_AUTORIZADA = "ajuste o violao para 55 no meu retorno";
const PERGUNTAS = {
  intencao: {
    type: "choice",
    instructions: "Classifique o texto em português. Exija pedido explícito com a fonte, o destino e o nível indicados.",
    criteria: {
      [AJUSTAR]: "Pedido explícito para ajustar o violão para 55 no retorno de quem falou.",
      [SEM_COMANDO]: "Comentário, pedido ambíguo ou qualquer outra ação, fonte, destino ou nível.",
    },
  },
};
const EXPECTATIVAS = [{ id: "intencao", opcoes: [AJUSTAR, SEM_COMANDO] }];

function alvoDoExperimento(config) {
  if (!validarConfigPiloto(config) || !bibliotecaControleCompativel(config)
    || config.pessoas.length !== 1 || config.fontes.length !== 1) return null;
  const porta = /^127\.0\.0\.1:([1-9]\d{0,4})$/.exec(config.mesa.endereco)?.[1];
  if (!porta || Number(porta) > 65535) return null;
  const [pessoa] = config.pessoas;
  const [fonte] = config.fontes;
  if (!fonte.nomes.some((nome) => normalizarNome(nome) === "violao")) return null;
  return { pessoa: pessoa.id, canal: fonte.canal, aux: pessoa.aux_retorno };
}

async function ajustarRetorno({ sessao, alvo, sinal, aoPossuirTransporte }) {
  let resultado;
  let encerramento;
  aoPossuirTransporte?.();
  try {
    if (!sessao.iniciar()) resultado = { estado: "conexao_indisponivel" };
    else {
      const leitura = await sessao.aguardarObservacao({ canal: alvo.canal, aux: alvo.aux, sinal });
      resultado = leitura
        ? await sessao.executar({ acao: "ajustar", pessoa: alvo.pessoa, fonte: alvo.canal, nivel: NIVEL }, sinal)
        : { estado: sinal?.aborted ? "cancelado" : "observacao_indisponivel" };
    }
  } finally {
    encerramento = await sessao.encerrar();
  }
  return { ...resultado, encerramento };
}

export async function executarExperimentoJevRetorno({ config, texto, prazoMs, autorizarJev, sinal }, {
  fetchImpl, obterCredencial, aoPossuirTransporte,
}) {
  const alvo = alvoDoExperimento(config);
  if (!alvo) return { estado: "configuracao_invalida" };
  if (autorizarJev !== true) return { estado: "provedor_nao_autorizado" };
  if (sinal?.aborted) return { estado: "cancelado" };

  let escolha;
  try {
    const prazo = AbortSignal.timeout(prazoMs);
    const transportar = criarTransporteJev({
      fetchImpl, obterCredencial, endpoint: "https://api.typesafe.ai/v1/systemone",
      model: "jev-latest", maxBytes: 4096,
    });
    const resposta = await transportar({ state: texto, questions: PERGUNTAS, expectativas: EXPECTATIVAS }, {
      signal: sinal ? AbortSignal.any([sinal, prazo]) : prazo,
    });
    escolha = resposta.answers.intencao.choice;
  } catch {
    return { estado: sinal?.aborted ? "cancelado" : "falha_provedor" };
  }

  if (sinal?.aborted) return { estado: "cancelado" };
  if (escolha === SEM_COMANDO) return { estado: SEM_COMANDO };
  if (normalizarNome(texto).replace(/\s+/g, " ") !== FRASE_AUTORIZADA) {
    return { estado: "pedido_fora_do_escopo" };
  }

  const sessao = criarSessaoRetornoSoundcraft({ config, prazoMs });
  return ajustarRetorno({ sessao, alvo, sinal, aoPossuirTransporte });
}
