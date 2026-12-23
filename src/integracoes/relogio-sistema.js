/** Porta do relógio do computador da instalação: instante em milissegundos e fuso IANA. */
export const relogioSistema = Object.freeze({
  agora: () => Date.now(),
  fuso: () => new Intl.DateTimeFormat().resolvedOptions().timeZone,
});
