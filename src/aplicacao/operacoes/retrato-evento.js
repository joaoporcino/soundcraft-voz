import { tokenRevisaoEvento } from '../../dominio/eventos/revisao-evento.js';
import { montarRetratoEvento, revalidarRetratoEvento } from '../../harness/retrato-evento.js';
import { criarFabricaAcessoPersistido } from './acesso-local-persistido.js';

/**
 * Liga o retrato às revisões persistidas do evento e da ACL do banco local recebido. Cada montagem
 * e cada revalidação usam um acesso novo; identidade e mapeamento de permissão são injetados.
 */
export function criarRetratoEventoPersistido({ banco, contextoConfiavel, resolverIdentidade, mapearPermissao }) {
  const novoAcesso = criarFabricaAcessoPersistido({ banco, contextoConfiavel, resolverIdentidade, mapearPermissao });

  function dependencias(eventoId) {
    const acesso = novoAcesso();
    const permite = (operacao) => acesso.permite({ operacao, alvo: { evento: eventoId } });
    return {
      eventoId,
      escopo: eventoId,
      autorizarConsulta: () => permite('consultar_evento'),
      autorizarCampo: () => permite('ler_evento_id'),
      lerRevisoes: () => ({
        fonte: tokenRevisaoEvento(banco.eventos.consultarEventoComRevisao(eventoId)?.revisao),
        acl: `acl:${banco.acesso.revisaoAtual()}`,
      }),
    };
  }

  return Object.freeze({
    montar: ({ eventoId, retratoId, geradoEm }) => montarRetratoEvento({
      ...dependencias(eventoId), retratoId, geradoEm, leitor: banco.eventos,
    }),
    revalidar: (retrato) => revalidarRetratoEvento({
      ...dependencias(retrato?.contexto?.escopo), revisoes: retrato?.revisoes,
    }),
  });
}
