// Mapeamento puro do DigiTech das entradas 1 e 2. Não escreve.
// Contrato: docs/especificacoes/integracoes/adapters/soundcraft-ui.md#porta-de-controles
import { arredondar, campo, CHAVE, numeroDoCanal, recusa } from "./soundcraft-ui-controles-escalas.js";

const ENTRADAS_COM_DIGITECH = 2;
const POSICAO = Object.freeze({
  limite: { tipo: "numero", unidade: "linear", minimo: 0, maximo: 1, passo: 0.001 },
  ler: bruto => bruto >= 0 && bruto <= 1 ? arredondar(bruto, 3) : undefined,
  bruto: valor => valor,
});
const TOM = Object.freeze({
  limite: { tipo: "numero", unidade: "posição", minimo: -100, maximo: 100, passo: 0.1 },
  ler: bruto => bruto >= 0 && bruto <= 1 ? arredondar(bruto * 200 - 100, 1) : undefined,
  bruto: valor => (valor + 100) / 200,
});

/** O fork escreve também no par estéreo; o par precisa ter DigiTech. */
const doCanal = (escala, parametro) => (alvo, leitura) => {
  const numero = numeroDoCanal(alvo.canal);
  if (!numero) return recusa("canal_nao_resolvido");
  if (numero > ENTRADAS_COM_DIGITECH) return recusa("canal_sem_digitech");
  const canais = leitura.vinculoCanal(numero);
  if (canais.vinculo === "desconhecido" || canais.numeros.some(lado => lado > ENTRADAS_COM_DIGITECH)) {
    return recusa("vinculo_desconhecido");
  }
  return campo(escala, canais.numeros.map(lado => ({
    chave: `i.${lado - 1}.digitech.${parametro}`, alvo: { mesa: alvo.mesa, canal: `canal-${lado}` },
  })), { tipo: "digitech", numero, parametro });
};

export const CAMPOS_DIGITECH = Object.freeze({
  digitech_canal: {
    ligado: doCanal(CHAVE, "enabled"),
    ganho: doCanal(POSICAO, "gain"),
    nivel: doCanal(POSICAO, "level"),
    graves: doCanal(TOM, "bass"),
    medios: doCanal(TOM, "mid"),
    agudos: doCanal(TOM, "treble"),
  },
});
