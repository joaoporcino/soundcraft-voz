import { createElement as h, useEffect, useState } from "react";
import { Box, Text, useApp, useInput } from "ink";
import { Menu, mover, passoDeFoco, posicaoDigitada, Quadro, Tela, Titulo, useLayout } from "./componentes.js";
import { useConsulta, useOperacoes } from "./contexto.js";
import { situacaoConferenciaPatch } from "./conferencia-patch-texto.js";
import { situacaoEventoAtual } from "./calendario.js";
import { operacoesDaMesa } from "./mesa.js";
import { classificar, limpar } from "./desfechos.js";
import { useTema } from "./tema.js";

const CADASTROS = "CADASTROS";
const OPERACAO_DA_MESA = "MESA";
const AREAS = [
  { chave: "pessoas", rotulo: "Pessoas", operacao: "pessoa_listar", grupo: CADASTROS,
    descricao: "Quem participa: cadastrar, alterar e inativar pessoas." },
  { chave: "equipamentos", rotulo: "Equipamentos e conexões", operacao: "equipamento_listar", grupo: CADASTROS,
    descricao: "Equipamentos, suas portas e a conexão de rede da mesa." },
  { chave: "equipes", rotulo: "Equipes e eventos", operacao: "evento_listar", grupo: CADASTROS,
    descricao: "Equipes, eventos, participantes e etapas." },
  { chave: "acessos", rotulo: "Perfis e acessos", operacao: "papel_listar", grupo: CADASTROS,
    descricao: "Perfis e o que cada um pode fazer no evento atual." },
  { chave: "instalacao", rotulo: "Instalação", operacao: "instalacao_topologia_consultar", grupo: CADASTROS,
    descricao: "Mesa, conexões entre portas, fontes, retornos e pendências do levantamento." },
  { chave: "voz", rotulo: "Áudio e voz", operacao: "entrada_computador_consultar", grupo: CADASTROS,
    descricao: "De qual entrada de áudio do computador vem a voz de cada pessoa." },
  { chave: "configuracao", rotulo: "Configurações da instalação", operacao: "instalacao_configuracoes_consultar", grupo: CADASTROS },
  { chave: "mesa", rotulo: "Mesa", grupo: OPERACAO_DA_MESA,
    descricao: "Nível, mute e processamentos na mesa simulada." },
];

function situacaoCadastros(resposta) {
  if (!resposta) return { texto: "consultando…" };
  // O caminho é longo demais para a linha da situação: vai inteiro no rodapé.
  if (resposta.explicacao) return { funcao: "erro", texto: "ERRO: indisponível" };
  const { tipo, mensagem } = classificar(resposta);
  if (tipo === "dados" || tipo === "vazio") return { funcao: "sucesso", texto: "OK: disponível" };
  if (resposta.estado === "negado") return { funcao: "aviso", texto: "AVISO: desconhecido (consulta negada)" };
  if (tipo === "falha") return { funcao: "aviso", texto: "AVISO: desconhecido (a consulta falhou)" };
  return { funcao: "erro", texto: `ERRO: indisponível (${limpar(mensagem)})` };
}

const ESTADOS_VOZ = { parado: "parada", encerrado: "encerrada" };
function situacaoVoz(voz) {
  if (!voz) return { texto: "desconhecido" };
  const texto = ESTADOS_VOZ[voz.estado] ?? voz.estado;
  if (voz.gravacao) return { funcao: "aviso", texto: `${texto} · gravando` };
  return { ...(voz.estado === "escutando" && { funcao: "sucesso" }), texto };
}

/** TUI-01: diagnóstico conhecido e menu de áreas. */
export function TelaInicio({ ativo, aviso: recebido, abrir }) {
  const { exit } = useApp();
  const { porta, operacao } = useOperacoes();
  const { resposta } = useConsulta("pessoa_listar", {});
  const atual = useConsulta("evento_atual", {}).resposta;
  const tema = useTema();
  const { compacto, linhas, moldura } = useLayout();
  const [cursor, setCursor] = useState(0);
  const [aviso, setAviso] = useState("");
  const [patch, setPatch] = useState();
  const [voz, setVoz] = useState();
  useEffect(() => porta.observarVoz?.(setVoz), [porta]);
  const comVoz = Boolean(operacao("voz_escutar"));
  useEffect(() => {
    // Ao voltar de outra tela, o cadastro do patch ou da conexão pode ter mudado.
    porta.reconferirPatch?.();
    return porta.observarPatch?.((resultado) => setPatch(resultado));
  }, [porta]);
  const revisavel = ["divergente", "sem_patch_salvo"].includes(patch?.estado);

  const motivoIndisponivel = (area) => {
    const disponivel = area.chave === "mesa" ? operacoesDaMesa(porta).length > 0
      : area.operacao && operacao(area.operacao);
    return disponivel ? undefined : "ainda não está disponível neste terminal";
  };
  const itens = [
    ...AREAS.map((area, i) => {
      const motivo = motivoIndisponivel(area);
      return { ...area, numero: i + 1, motivo, rotulo: motivo ? `${area.rotulo} (indisponível)` : area.rotulo };
    }),
    { chave: "sair", rotulo: "Sair", grupo: "TERMINAL", descricao: "Encerra o terminal." },
  ];

  function acionar(posicao) {
    const area = AREAS[posicao];
    const motivo = motivoIndisponivel(area);
    if (motivo) return setAviso(`${area.rotulo}: ${motivo}.`);
    abrir(area.chave);
  }

  useInput((entrada, tecla) => {
    if (tecla.escape || entrada === "q" || (tecla.return && itens[cursor].chave === "sair")) return exit();
    const passo = passoDeFoco(tecla);
    if (passo) {
      setAviso("");
      return setCursor((atual) => mover(atual, passo, itens.length));
    }
    if (entrada === "a") return abrir("evento-atual");
    if (entrada === "v" && comVoz) {
      // Já em curso, o início é recusado pela porta e só o painel abre.
      porta.iniciarVoz({ cadastro: false });
      return abrir("servico-voz-escuta");
    }
    if (entrada === "x" && comVoz) return void porta.pararVoz();
    if (entrada === "p" && revisavel) return abrir("patch-revisao");
    const posicao = posicaoDigitada(entrada, AREAS.length);
    if (posicao >= 0) {
      setAviso("");
      setCursor(posicao);
      return acionar(posicao);
    }
    if (tecla.return) acionar(cursor);
  }, { isActive: ativo });

  const cadastros = situacaoCadastros(resposta);
  const situacao = (rotulo, { funcao, texto }) => h(Box, { key: rotulo },
    h(Box, { width: 14, flexShrink: 0 }, h(Text, null, rotulo)),
    h(Text, { color: funcao && tema[funcao], wrap: "truncate-end" }, texto));
  const desconhecido = { texto: "desconhecido" };
  return h(Tela, {
    cabecalho: h(Box, { flexDirection: compacto ? "column" : "row", columnGap: 4 },
      h(Titulo, null, "SOUNDCRAFT — INÍCIO"),
      h(Text, null, "Terminal local: acesso administrativo")),
    teclas: `Setas/Tab: mover · Enter ou número: abrir · a: evento atual${comVoz ? " · v: iniciar escuta · x: parar" : ""}${revisavel ? " · p: revisar patch" : ""} · Esc ou q: sair`,
    mensagens: [resposta?.explicacao && { tipo: "erro", texto: limpar(resposta.explicacao) },
      recebido, aviso && { tipo: "aviso", texto: aviso }],
  },
  h(Quadro, { titulo: compacto ? undefined : "SITUAÇÃO" },
    situacao("Cadastros", cadastros),
    situacao("Evento atual", situacaoEventoAtual(atual)),
    patch && situacao("Patch da mesa", situacaoConferenciaPatch(patch)),
    compacto ? h(Text, { wrap: "truncate-end" }, `Mesa: desconhecido · Áudio e voz: ${situacaoVoz(voz).texto}`)
      : [situacao("Mesa", desconhecido), situacao("Áudio e voz", situacaoVoz(voz))]),
  h(Menu, { itens, cursor, numerado: true, linhas: Math.max(3, linhas - (moldura ? 14 : 10) - (patch ? 1 : 0)) }));
}
