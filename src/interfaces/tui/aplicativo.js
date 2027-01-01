import { createElement as h, useMemo, useReducer } from "react";
import { Box, Text, useApp, useInput, useWindowSize } from "ink";
import { TELAS_ACESSOS } from "./acessos.js";
import { TELAS_AUDIO_VOZ } from "./audio-voz.js";
import { ContextoTela } from "./componentes.js";
import { ContextoOperacoes } from "./contexto.js";
import { TELAS_EQUIPAMENTOS } from "./equipamentos.js";
import { TELAS_EQUIPES } from "./equipes.js";
import { TELAS_EVENTOS } from "./eventos.js";
import { TelaInicio } from "./inicio.js";
import { TELAS_INSTALACAO } from "./instalacao.js";
import { TELAS_MESA } from "./mesa.js";
import { caminho, inicial, navegar } from "./navegacao.js";
import { TELAS_PATCH } from "./patch-revisao.js";
import { TELAS_PESSOAS } from "./pessoas.js";
import { TELAS_PRIMEIRO_USO } from "./primeiro-uso.js";
import { TELAS_SELETOR } from "./seletor.js";
import { ContextoTema, criarTema } from "./tema.js";

export const TAMANHO_MINIMO = Object.freeze({ colunas: 40, linhas: 12 });

const TELAS = { inicio: TelaInicio, ...TELAS_PESSOAS, ...TELAS_EQUIPAMENTOS,
  ...TELAS_EQUIPES, ...TELAS_EVENTOS, ...TELAS_ACESSOS, ...TELAS_INSTALACAO,
  ...TELAS_AUDIO_VOZ, ...TELAS_MESA, ...TELAS_SELETOR, ...TELAS_PATCH, ...TELAS_PRIMEIRO_USO };

export function Aplicativo({ porta, cor = true, linear = false }) {
  const tema = useMemo(() => criarTema({ cor, linear }), [cor, linear]);
  const { exit } = useApp();
  const { columns: colunas, rows: linhas } = useWindowSize();
  const [estado, enviar] = useReducer(navegar, inicial);
  const topo = estado.pilha.at(-1);
  const pequeno = colunas < TAMANHO_MINIMO.colunas || linhas < TAMANHO_MINIMO.linhas;

  // Sempre ativo: mantém o modo bruto e garante a saída em qualquer tela e tamanho.
  useInput((entrada, tecla) => {
    if ((tecla.ctrl && entrada === "c") || (pequeno && entrada === "q")) exit();
  });

  // Só o topo da pilha é montado. Ele continua montado quando o terminal encolhe, para preservar a digitação.
  return h(ContextoOperacoes.Provider, { value: porta },
    h(ContextoTema.Provider, { value: tema },
      h(ContextoTela.Provider, { value: { caminho: caminho(estado.pilha), colunas, linhas } },
        pequeno ? h(Text, null,
          `Terminal pequeno: aumente para ao menos ${TAMANHO_MINIMO.colunas}x${TAMANHO_MINIMO.linhas}. q ou Ctrl+C sai.`)
          : null,
        h(Box, { flexDirection: "column", display: pequeno ? "none" : "flex" },
          h(TELAS[topo.tela], {
            key: topo.chave, ativo: !pequeno,
            params: topo.params, visao: topo.visao, aviso: topo.aviso,
            abrir: (tela, params) => enviar({ tipo: "abrir", tela, params }),
            voltar: (dados) => enviar({ tipo: "voltar", ...dados }),
            substituir: (tela, params, aviso) => enviar({ tipo: "substituir", tela, params, aviso }),
            lembrar: (visao) => enviar({ tipo: "lembrar", visao }),
          })))));
}
