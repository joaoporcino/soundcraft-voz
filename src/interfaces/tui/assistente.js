import { createElement as h, useEffect, useRef, useState } from "react";
import { Text, useApp, useInput, useWindowSize } from "ink";
import { ContextoTela, Menu, Mensagem, mover, Quadro, Tela } from "./componentes.js";
import { ContextoOperacoes } from "./contexto.js";
import { ContextoTema, criarTema } from "./tema.js";
import { FormularioOperacao } from "./formulario.js";
import { CredencialJev } from "./instalacao.js";
import { ROTULOS_SERVICO, situacaoCredencialJev, valoresServico, valorInicial } from "./audio-voz.js";
import { limpar } from "./desfechos.js";

const ROTULOS = {
  programas: "Programas", node: "Bibliotecas do Node", python: "Bibliotecas do Python",
  modelo: "Modelo de transcrição", mesa: "Conexão da mesa", provedor: "Provedor", microfones: "Microfones",
};

function Formulario({ ficha, servico, mesa, cancelar, concluir }) {
  const valores = mesa ? { endereco: mesa.conexao?.endereco } : valoresServico(servico);
  const iniciais = Object.fromEntries(ficha.campos.map((nome) => [nome, valorInicial(valores[nome])]));
  const fixos = mesa
    ? { mesa: mesa.mesa, adapter: ficha.id, revisao: mesa.conexao?.revisao ?? 0 }
    : { revisao: servico.revisao };
  return h(FormularioOperacao, {
    ativo: true, titulo: mesa ? "CONEXÃO DA MESA" : "LIMITES DO JEV", id: ficha.operacao,
    fixos, fixosOcultos: ["adapter", "revisao"], iniciais, somente: ficha.campos, rotulos: ROTULOS_SERVICO,
    orientacao: mesa ? "Salvar também testa a leitura da mesa." : "Use ponto nas frações. Sim deve superar não.",
    cancelar, concluir,
  });
}

function Passos({ porta, instalador: { fichas, passos }, comando }) {
  const { exit } = useApp();
  const [lista, setLista] = useState([]);
  const [configuracoes, setConfiguracoes] = useState();
  const [inicio, setInicio] = useState(0);
  const [selecao, setSelecao] = useState(0);
  const [formulario, setFormulario] = useState(false);
  const [aviso, setAviso] = useState();
  const [progresso, setProgresso] = useState();
  const [ocupado, setOcupado] = useState(true);
  const sair = useRef(false);
  const { conexoes = [], servico } = configuracoes ?? {};
  const mesa = conexoes[selecao];
  const migrar = servico?.origemCredencialJev === "ambiente";
  const cursor = lista.findIndex(({ chave, estado }, i) =>
    i >= inicio && (estado !== "pronto" || (chave === "provedor" && migrar)));
  const atual = lista[cursor];
  const ficha = fichas.find(({ teste }) => teste === atual?.chave);
  const provedor = atual?.chave === "provedor";
  const credencial = provedor && (migrar || servico?.credencialJev === "ausente");
  const escolherMesa = atual?.chave === "mesa" && conexoes.length > 1;
  const oferecer = lista.length > 0 && !atual && !comando.existe();

  async function atualizar(chave, dados, mensagem) {
    setOcupado(true);
    setFormulario(false);
    setAviso(mensagem);
    let resultado;
    try {
      if (chave) resultado = await passos[chave].executar({ ...dados, progresso: setProgresso });
      const resposta = await porta.despachar("instalacao_configuracoes_consultar", {}, { carregamentoDeTela: true });
      setConfiguracoes(resposta.configuracoes);
      const situacoes = await Promise.all(Object.entries(passos).map(async ([nome, passo]) => {
        const situacao = nome === chave ? resultado : await passo.consultar(nome === "mesa" ? { mesa: mesa?.mesa } : {});
        return { chave: nome, ...situacao };
      }));
      setLista(situacoes);
    } catch {
      setAviso({ tipo: "erro", texto: "Confira a instalação e tente novamente." });
    } finally {
      setProgresso(undefined);
      setOcupado(false);
      if (sair.current) exit();
    }
  }

  useEffect(() => { atualizar(); }, [porta, passos]);

  function continuar() {
    if (!atual) {
      if (!oferecer) return exit();
      try {
        comando.criar();
        setAviso("Comando soundcraft criado nesta pasta.");
      } catch {
        setAviso({ tipo: "erro", texto: "Confira a permissão para criar soundcraft.cmd e tente novamente." });
      }
      return;
    }
    if (credencial || (provedor && servico && atual.estado === "falta")
      || (atual.chave === "mesa" && mesa && !mesa.conexao)) return setFormulario(true);
    if (atual.chave === "mesa") return atualizar("mesa", mesa?.conexao);
    if (atual.chave === "modelo" && atual.revisao !== undefined) {
      return atualizar("modelo", { trocarCaminhos: true, revisao: atual.revisao });
    }
    return atualizar(atual.chave);
  }

  useInput((entrada, tecla) => {
    if (tecla.escape || tecla.ctrl && entrada === "c") {
      if (ocupado) sair.current = true;
      else exit();
      return;
    }
    if (ocupado) return;
    if (entrada.toLowerCase() === "p") {
      if (!atual) return exit();
      setInicio(cursor + 1);
      setAviso(undefined);
    } else if (escolherMesa && (tecla.upArrow || tecla.downArrow)) {
      setSelecao(mover(selecao, tecla.upArrow ? -1 : 1, conexoes.length));
    } else if (atual?.chave === "mesa" && mesa && entrada.toLowerCase() === "e") {
      setFormulario(true);
    } else if (tecla.return) {
      if (lista.length) continuar();
      else atualizar();
    }
  }, { isActive: !formulario });

  if (formulario && credencial) {
    return h(CredencialJev, { ativo: true, params: { migrar }, voltar: (dados) => {
      setFormulario(false);
      if (dados) atualizar(undefined, undefined, dados.aviso);
    } });
  }
  if (formulario) {
    return h(Formulario, {
      ficha, servico, mesa: provedor ? undefined : mesa, cancelar: () => setFormulario(false),
      concluir: (resposta) => atualizar(atual.chave, resposta.conexao),
    });
  }

  const teclas = ocupado ? "Esc: sair ao terminar" : !lista.length ? "Enter: tentar de novo · Esc: sair"
    : atual ? `Enter: ${atual.estado === "falhou" ? "tentar de novo" : "continuar"} · P: pular · Esc: sair`
    : oferecer ? "Enter: criar comando · P: pular · Esc: sair" : "Enter ou Esc: sair";
  const motivo = credencial ? (migrar ? "Guardar no cofre" : "Informe a chave do Jev.") : atual?.motivo;
  return h(Tela, { teclas, mensagens: [aviso] },
    h(Quadro, { titulo: "SOUNDCRAFT · INSTALAÇÃO" },
      h(Menu, { cursor, itens: lista.map(({ chave, estado }, i) => ({
        chave, colunas: [ROTULOS[chave], i < inicio && estado !== "pronto" ? "pulado" : estado],
      })) }),
      ocupado ? h(Text, null, progresso
        ? `${progresso.arquivo} · ${progresso.bytes} / ${progresso.total} bytes` : "Verificando…") : null,
      !ocupado && atual ? h(Mensagem, { tipo: atual.estado === "falhou" ? "erro" : "info", texto: motivo }) : null,
      provedor && servico ? h(Text, null, `Jev · ${situacaoCredencialJev(servico)}`) : null,
      escolherMesa ? h(Menu, { cursor: selecao, itens: conexoes.map(({ mesa, rotulo }) => ({
        chave: mesa, rotulo: limpar(rotulo),
      })) }) : null,
      atual?.chave === "mesa" && mesa ? h(Text, null, `${limpar(mesa.conexao?.endereco ?? "Sem endereço")} · E: editar`) : null,
      !ocupado && !atual && lista.length ? h(Text, null, oferecer
        ? "Criar o comando soundcraft nesta pasta?" : "Fim da verificação.") : null));
}

export function Assistente({ porta, instalador, comando, cor, linear }) {
  const { columns: colunas, rows: linhas } = useWindowSize();
  return h(ContextoOperacoes.Provider, { value: porta },
    h(ContextoTema.Provider, { value: criarTema({ cor, linear }) },
      h(ContextoTela.Provider, { value: { caminho: ["Instalação"], colunas, linhas } },
        h(Passos, { porta, instalador, comando }))));
}
