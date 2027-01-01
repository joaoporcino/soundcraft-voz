/** Diz se há quem atenda no endereço da mesa, sem trocar mensagem com ela. */
import { connect } from "node:net";

export function aceitaConexao(endereco, prazoMs = 1000) {
  const separador = endereco.lastIndexOf(":");
  const { promise, resolve } = Promise.withResolvers();
  const soquete = connect({ host: endereco.slice(0, separador), port: Number(endereco.slice(separador + 1)) });
  const concluir = (atende) => () => {
    soquete.destroy();
    resolve(atende);
  };
  soquete.setTimeout(prazoMs, concluir(false));
  soquete.once("connect", concluir(true));
  soquete.on("error", concluir(false));
  return promise;
}
