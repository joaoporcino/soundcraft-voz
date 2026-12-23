import { createElement as h, useState } from "react";
import { Box, Text, useApp, useInput } from "ink";
import { Menu, mover, passoDeFoco, Tela } from "./componentes.js";
import { useConsulta, useOperacoes } from "./contexto.js";
import { classificar, limpar } from "./desfechos.js";

const AREAS = [
  { chave: "pessoas", rotulo: "Pessoas", operacao: "pessoa_listar" },
  { chave: "equipamentos", rotulo: "Equipamentos e conexões", operacao: "equipamento_listar" },
  { chave: "equipes", rotulo: "Equipes e eventos", operacao: "evento_listar" },
  { chave: "acessos", rotulo: "Perfis e acessos", operacao: "papel_listar" },
  { chave: "mesa", rotulo: "Mesa" },
  { chave: "voz", rotulo: "Áudio e voz" },
  { chave: "configuracao", rotulo: "Configuração e recuperação" },
];

function situacaoCadastros(resposta) {
  if (!resposta) return "consultando";
  const { tipo } = classificar(resposta);
  if (tipo === "dados" || tipo === "vazio") return "disponível (consulta respondida agora)";
  if (resposta.estado === "negado") return "desconhecido (consulta negada)";
  if (tipo === "falha") return "desconhecido (a consulta falhou)";
  return `indisponível (${limpar(classificar(resposta).mensagem)})`;
}

/** TUI-01: diagnóstico conhecido e menu de áreas. */
export function TelaInicio({ operador, ativo, abrir }) {
  const { exit } = useApp();
  const { operacao } = useOperacoes();
  const { resposta } = useConsulta("pessoa_listar", {});
  const [cursor, setCursor] = useState(0);
  const [aviso, setAviso] = useState("");

  const motivoIndisponivel = (area) => {
    if (!area.operacao || !operacao(area.operacao)) return "ainda não está disponível neste terminal";
    return operador ? undefined : "exige o operador local (SOUNDCRAFT_OPERADOR)";
  };
  const itens = [
    ...AREAS.map((area) => ({ ...area, rotulo: motivoIndisponivel(area) ? `${area.rotulo} (indisponível)` : area.rotulo })),
    { chave: "sair", rotulo: "Sair" },
  ];

  useInput((entrada, tecla) => {
    if (tecla.escape || entrada === "q" || (tecla.return && itens[cursor].chave === "sair")) return exit();
    const passo = passoDeFoco(tecla);
    if (passo) {
      setAviso("");
      return setCursor((atual) => mover(atual, passo, itens.length));
    }
    if (tecla.return) {
      const area = AREAS[cursor];
      const motivo = motivoIndisponivel(area);
      if (motivo) return setAviso(`${area.rotulo}: ${motivo}.`);
      abrir(area.chave);
    }
  }, { isActive: ativo });

  return h(Tela, { titulo: "SOUNDCRAFT — INÍCIO", ajuda: "Setas/Tab: mover · Enter: abrir · Esc ou q: sair" },
    h(Box, { flexDirection: "column" },
      h(Text, null, `Operador local: ${operador ? limpar(operador) : "não configurado"}`),
      h(Text, null, `Cadastros: ${situacaoCadastros(resposta)}`),
      h(Text, null, "Mesa: desconhecido"),
      h(Text, null, "Áudio e voz: desconhecido")),
    h(Menu, { itens, cursor }),
    aviso ? h(Text, null, aviso) : null);
}
