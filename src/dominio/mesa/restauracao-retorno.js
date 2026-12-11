export const RESTAURAR_ENVIO_PILOTO = "restaurar_envio_piloto";

export function alvoRestauracaoPiloto(endereco, { canal, aux }) {
  return { mesa: endereco, canal: "canal-" + canal, saida: "aux-" + aux };
}
