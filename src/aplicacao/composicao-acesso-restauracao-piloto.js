import { alvoRestauracaoPiloto, RESTAURAR_ENVIO_PILOTO } from "../dominio/mesa/restauracao-retorno.js";
import { criarFabricaAcessoPersistido } from "./acesso-local-persistido.js";
import { idEventoAtual } from "./casos-de-uso/eventos/consultar-evento-atual.js";
import { PAPEL_ADMINISTRADOR } from "./perfis-iniciais.js";

export function criarAcessoRestauracaoPiloto({ banco, operador, endereco }) {
  if (!banco?.acesso || !banco?.eventos || typeof operador !== "string" || !operador.trim()) return undefined;
  const contexto = idEventoAtual(banco);
  if (!contexto) return undefined;
  const fabrica = criarFabricaAcessoPersistido({
    banco, papelObrigatorio: PAPEL_ADMINISTRADOR.id,
    contextoConfiavel: { ator: operador, contexto },
    resolverIdentidade: (identidade) => idEventoAtual(banco) === contexto ? identidade : null,
    mapearPermissao: (operacao) => operacao,
  });
  return (destino) => {
    const acesso = fabrica();
    const pedido = { operacao: RESTAURAR_ENVIO_PILOTO, alvo: alvoRestauracaoPiloto(endereco, destino) };
    return () => acesso.permite(pedido);
  };
}
