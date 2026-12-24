import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

/** Única dependência distribuída pela árvore: a porta `{listar, despachar}`. */
export const ContextoOperacoes = createContext(null);

export function useOperacoes() {
  const porta = useContext(ContextoOperacoes);
  const listar = useCallback((id) => porta.listar().find((operacao) => operacao.id === id), [porta]);
  return { porta, operacao: listar };
}

/**
 * Consulta ao entrar na tela e a pedido. A resposta de uma carga substituída ou fechada é descartada.
 * Sem `id`, não há pedido.
 */
export function useConsulta(id, parametros) {
  const { porta } = useOperacoes();
  const [resposta, setResposta] = useState();
  const [versao, setVersao] = useState(0);
  const chave = JSON.stringify(parametros);

  useEffect(() => {
    const abortar = new AbortController();
    let ignorar = false;
    setResposta(undefined);
    if (!id) return undefined;
    porta.despachar(id, JSON.parse(chave), { sinal: abortar.signal, carregamentoDeTela: true }).then((recebida) => {
      if (!ignorar) setResposta(recebida);
    });
    return () => { ignorar = true; abortar.abort(); };
  }, [porta, id, chave, versao]);

  return { resposta, recarregar: () => setVersao((atual) => atual + 1) };
}

/** Alteração só por evento do usuário: um envio por vez, sem cancelamento e sem reenvio. */
export function useMutacao(executar) {
  const { porta } = useOperacoes();
  const [enviando, setEnviando] = useState(false);
  const emVoo = useRef(false);

  async function enviar(id, parametros) {
    emVoo.current = true;
    setEnviando(true);
    try {
      return await (executar ? executar(porta.despachar, parametros) : porta.despachar(id, parametros));
    } finally {
      emVoo.current = false;
      setEnviando(false);
    }
  }

  return { enviando, emVoo, enviar };
}
