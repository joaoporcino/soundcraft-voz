// Mapeamento puro dos controles de canal, envio, efeito e grupo de mute: onde cada campo mora na mesa, quem a
// escrita alcança, a faixa, o passo e a conversão. Não escreve: a emissão fica no adapter de escrita.
// Contrato: docs/especificacoes/integracoes/adapters/soundcraft-ui.md#porta-de-controles
import { CONTROLES_MESA } from "../../dominio/mesa/controle-mesa.js";

const ENTRADAS = 24;
const AUXILIARES = 10;

const indiceDe = (prefixo, maximo) => valor => {
  const numero = Number(new RegExp(`^${prefixo}-([1-9]\\d?)$`).exec(valor ?? "")?.[1]);
  return numero <= maximo ? numero : null;
};
const numeroDoCanal = indiceDe("canal", ENTRADAS);
const numeroDoAux = indiceDe("aux", AUXILIARES);

const arredondar = (valor, casas) => Number(valor.toFixed(casas)) + 0;
const tresCasas = valor => Math.round((valor + 2 ** -52) * 1000) / 1000;

// Cada escala diz como o valor físico vira o número enviado e como o número lido volta.
const CHAVE = Object.freeze({
  limite: { tipo: "booleano" },
  ler: bruto => bruto === 0 ? false : bruto === 1 ? true : undefined,
  bruto: Number,
});
const PAN = Object.freeze({
  limite: { tipo: "numero", unidade: "posição", minimo: -100, maximo: 100, passo: 0.2 },
  ler: bruto => bruto >= 0 && bruto <= 1 ? arredondar(tresCasas(bruto) * 200 - 100, 1) : undefined,
  // O fork arredonda o pan a três casas antes de enviar.
  bruto: valor => tresCasas((valor + 100) / 200),
});

const campo = (escala, locais, emissor) => ({
  ...escala, limite: { ...escala.limite }, locais, emissor,
});
const recusa = motivo => ({ motivo });

/** Envio AUX: exige aux fora do modo matriz e vínculo conhecido do aux; devolve os auxiliares do par. */
function auxiliaresDe(numero, leitura) {
  const matriz = leitura.numero(`a.${numero - 1}.matrix`);
  if (matriz === 1) return recusa("aux_em_modo_matriz");
  if (matriz !== 0) return recusa("vinculo_desconhecido");
  const { vinculo, numeros } = leitura.vinculoAux(numero);
  return vinculo === "desconhecido" ? recusa("vinculo_desconhecido") : { vinculo, numeros };
}

function canalEAux(alvo) {
  const canal = numeroDoCanal(alvo.canal);
  if (!canal) return recusa("canal_nao_resolvido");
  const aux = numeroDoAux(alvo.saida);
  return aux ? { canal, aux } : recusa("saida_nao_resolvida");
}

const chaveEnvio = (canal, aux, parametro) => `i.${canal - 1}.aux.${aux - 1}.${parametro}`;
const alvoDeEnvio = (alvo, canal, aux) => ({ mesa: alvo.mesa, canal: `canal-${canal}`, saida: `aux-${aux}` });

const CAMPOS = Object.freeze({
  pan_canal: {
    posicao(alvo) {
      const numero = numeroDoCanal(alvo.canal);
      if (!numero) return recusa("canal_nao_resolvido");
      // O fork escreve o pan principal somente no canal pedido, mesmo em par estéreo.
      return campo(PAN, [{ chave: `i.${numero - 1}.pan`, alvo: { mesa: alvo.mesa, canal: alvo.canal } }],
        { tipo: "pan_canal", numero });
    },
  },
  pan_envio: {
    posicao(alvo, leitura) {
      const { canal, aux, motivo } = canalEAux(alvo);
      if (motivo) return recusa(motivo);
      const par = auxiliaresDe(aux, leitura);
      if (par.motivo) return recusa(par.motivo);
      // Em AUX mono o fork escreveria um pan sem efeito; o adapter recusa antes.
      if (par.vinculo !== "vinculado") return recusa("aux_sem_par_estereo");
      return campo(PAN, par.numeros.map(lado => ({
        chave: chaveEnvio(canal, lado, "pan"), alvo: alvoDeEnvio(alvo, canal, lado),
      })), { tipo: "pan_envio", numero: canal, aux });
    },
  },
  prepos_envio: {
    pos(alvo, leitura) {
      const { canal, aux, motivo } = canalEAux(alvo);
      if (motivo) return recusa(motivo);
      const par = auxiliaresDe(aux, leitura);
      if (par.motivo) return recusa(par.motivo);
      const canais = leitura.vinculoCanal(canal);
      if (canais.vinculo === "desconhecido") return recusa("vinculo_desconhecido");
      return campo(CHAVE, canais.numeros.flatMap(numero => par.numeros.map(lado => ({
        chave: chaveEnvio(numero, lado, "post"), alvo: alvoDeEnvio(alvo, numero, lado),
      }))), { tipo: "post_envio", numero: canal, aux });
    },
  },
});

/** Campos de um controle no alvo, ou o motivo que o torna indisponível. */
export function resolverControle({ controle, alvo }, leitura) {
  const campos = {};
  for (const nome of Object.keys(CONTROLES_MESA[controle].campos)) {
    const resolvido = CAMPOS[controle][nome](alvo, leitura);
    if (resolvido.motivo) return { motivo: resolvido.motivo };
    campos[nome] = resolvido;
  }
  return { campos };
}
