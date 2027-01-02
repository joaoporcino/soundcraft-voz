/** Folga para terminar a fala que começou dentro da duração máxima. */
const FOLGA_MS = 10_000;

/** Duração máxima do pedido com palavra de fim, no áudio da via e a partir da palavra de aviso. */
export function criarDuracaoDoPedido(maximaMs) {
  return Object.freeze({
    /** A parte recebida começou depois do limite ou passou da folga. */
    excedeu: ({ desdeMs }, { inicioMs, fimMs }) => inicioMs > desdeMs + maximaMs || fimMs > desdeMs + maximaMs + FOLGA_MS,
    /** O limite passou e nenhuma fala começada antes dele ainda pode trazer a palavra de fim. */
    passou(via, desdeMs) {
      const ateMs = desdeMs + maximaMs;
      return via.posicaoMs > ateMs
        && !(via.falando && via.inicioFalaMs <= ateMs && via.posicaoMs <= ateMs + FOLGA_MS)
        && ![...via.pendentes].some(({ inicioMs }) => inicioMs <= ateMs);
    },
  });
}
