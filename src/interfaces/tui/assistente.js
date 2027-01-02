import { createElement as h, useEffect, useRef, useState } from "react";
import { Text, useApp, useInput, useWindowSize } from "ink";
import { ContextoTela, Menu, Mensagem, mover, Quadro, Tela, useLayout } from "./componentes.js";
import { ContextoOperacoes } from "./contexto.js";
import { ContextoTema, criarTema, useTema } from "./tema.js";
import { FormularioOperacao } from "./formulario.js";
import { CredencialJev } from "./instalacao.js";
import { iniciaisLimites, ORIENTACAO_LIMITES, situacaoCredencialJev, valoresServico, valorInicial } from "./audio-voz.js";
import { ROTULOS_SERVICO } from "./escuta-texto.js";
import { limpar } from "./desfechos.js";

const ROTULOS = {
  programas: "Programas", node: "Bibliotecas do Node", python: "Bibliotecas do Python",
  cadastro: "Cadastro da instalação", modelo: "Modelo de transcrição", mesa: "Conexão da mesa", patch: "Patch da mesa", provedor: "Provedor", limites: "Limites da voz", microfones: "Microfones",
};

const ESPERAS = { node: "Instalando as bibliotecas do Node", python: "Instalando as bibliotecas do Python" };

/** Quem instala precisa ver que o passo continua vivo. No modo linear, o leitor de tela não recebe o contador. */
function Espera({ texto }) {
  const { linear } = useTema();
  const [segundos, setSegundos] = useState(0);
  useEffect(() => {
    if (linear) return undefined;
    const relogio = setInterval(() => setSegundos((valor) => valor + 1), 1000);
    return () => clearInterval(relogio);
  }, [linear]);
  return h(Text, null, `${texto}. Costuma levar alguns minutos.${linear ? "" : ` ${segundos} s`}`);
}

function descreverDownload({ arquivo, bytes, total }) {
  const emMega = total >= 1024 * 1024;
  const valor = (numero) => emMega ? Math.floor(numero / (1024 * 1024)) : numero;
  return `${arquivo} · ${Math.floor(bytes / total * 100)}% · ${valor(bytes)} / ${valor(total)} ${emMega ? "MB" : "bytes"}`;
}

export function RevisarPatch({ proposta, cancelar, concluir }) {
  const { linhas, compacto } = useLayout();
  const [pagina, setPagina] = useState(0);
  const tamanho = Math.max(1, linhas - 12);
  const paginas = Math.max(1, Math.ceil(proposta.mudancas.length / tamanho));
  const visiveis = proposta.mudancas.slice(pagina * tamanho, (pagina + 1) * tamanho);
  useInput((entrada, tecla) => {
    if (tecla.escape) return cancelar();
    if (entrada.toLowerCase() === "n" && pagina + 1 < paginas) return setPagina(pagina + 1);
    if (entrada.toLowerCase() === "a" && pagina > 0) return setPagina(pagina - 1);
    if (tecla.return && !compacto && pagina === paginas - 1) concluir();
  });
  return h(Tela, { teclas: "N/A: páginas · Enter: salvar após revisar · Esc: cancelar" },
    h(Quadro, { titulo: "REVISÃO DO PATCH" },
      h(Text, null, `Página ${pagina + 1}/${paginas} · ${proposta.destinosIndisponiveis} destinos desconhecidos preservados`),
      ...(compacto ? [h(Text, { key: "pequeno" }, "Amplie o terminal para confirmar.")] : []),
      ...visiveis.map(({ anterior, nova }, i) => h(Text, { key: i },
        `${nova.tipo} ${nova.destino}: ${anterior ? anterior.origem ?? "desconectado" : "sem cadastro"} → ${nova.origem ?? "desconectado"}`))));
}

function Formulario({ ficha, servico, mesa, cancelar, concluir }) {
  const limites = ficha.tipo === "limites";
  const valores = mesa ? { endereco: mesa.conexao?.endereco } : valoresServico(servico);
  const iniciais = limites ? iniciaisLimites(servico) : Object.fromEntries(ficha.campos.map((nome) => [nome, valorInicial(valores[nome])]));
  const fixos = mesa
    ? { mesa: mesa.mesa, adapter: ficha.id, revisao: mesa.conexao?.revisao ?? 0 }
    : { revisao: servico.revisao };
  return h(FormularioOperacao, {
    ativo: true, titulo: mesa ? "CONEXÃO DA MESA" : limites ? "LIMITES DA VOZ" : "LIMITES DO JEV", id: ficha.operacao,
    fixos, fixosOcultos: ["adapter", "revisao"], iniciais, somente: ficha.campos, rotulos: ROTULOS_SERVICO,
    orientacao: mesa ? "Salvar também testa a leitura da mesa." : limites ? ORIENTACAO_LIMITES : "Use ponto nas frações. Sim deve superar não.",
    cancelar, concluir,
  });
}

/** Descoberta e escolha ficam na tela; o passo revalida antes de gravar. */
function EscolherEntradaAdministrativa({ proposta, cancelar, concluir }) {
  const [fase, setFase] = useState("dispositivo");
  const [cursor, setCursor] = useState(0);
  const [escolha, setEscolha] = useState({});
  const entradas = proposta.entradas;
  const papeis = proposta.papeis;
  const opcoes = fase === "dispositivo" ? entradas.map(({ nome, api, canais }, i) => ({
    chave: String(i), rotulo: `${limpar(nome)} · ${limpar(api)} · ${canais} vias`,
  })) : fase === "via" ? Array.from({ length: Math.min(escolha.entrada.canais, 64) }, (_, i) => ({
    chave: String(i + 1), rotulo: `Via ${i + 1}`,
  })) : fase === "papel" ? papeis.map(({ id, nome }) => ({ chave: id, rotulo: limpar(nome) })) : [];
  useInput((_entrada, tecla) => {
    if (tecla.escape) return cancelar();
    if (fase !== "confirmar" && (tecla.upArrow || tecla.downArrow)) {
      return setCursor(mover(cursor, tecla.upArrow ? -1 : 1, opcoes.length));
    }
    if (!tecla.return) return;
    if (fase === "confirmar") return concluir({ dispositivo: escolha.entrada.nome, api: escolha.entrada.api,
      via: escolha.via, papel: escolha.papel.id, revisao: proposta.revisao });
    if (!opcoes[cursor]) return;
    if (fase === "dispositivo") { setEscolha({ entrada: entradas[cursor] }); setFase("via"); }
    else if (fase === "via") { setEscolha({ ...escolha, via: cursor + 1 }); setFase("papel"); }
    else { setEscolha({ ...escolha, papel: papeis[cursor] }); setFase("confirmar"); }
    setCursor(0);
  });
  return h(Tela, { teclas: fase === "confirmar" ? "Enter: confirmar · Esc: cancelar" : "↑/↓: escolher · Enter: continuar · Esc: cancelar" },
    h(Quadro, { titulo: "ENTRADA ADMINISTRATIVA" },
      fase === "confirmar" ? h(Text, null, `${limpar(escolha.entrada.nome)} · ${limpar(escolha.entrada.api)} · via ${escolha.via} · ${limpar(escolha.papel.nome)}`)
        : h(Text, null, fase === "dispositivo" ? "Escolha o dispositivo:" : fase === "via" ? "Escolha a via:" : "Escolha o papel da ACL:"),
      fase === "confirmar" ? h(Text, null, "Qualquer pessoa que use esta entrada poderá receber as permissões do papel.")
        : h(Menu, { cursor, itens: opcoes })));
}

function Passos({ porta, instalador: { fichas, passos }, comando, abrirTerminal }) {
  const { exit } = useApp();
  const [lista, setLista] = useState([]);
  const [configuracoes, setConfiguracoes] = useState();
  const [inicio, setInicio] = useState(0);
  const [selecao, setSelecao] = useState(0);
  const [formulario, setFormulario] = useState(false);
  const [selecaoAudio, setSelecaoAudio] = useState(false);
  const [revisaoPatch, setRevisaoPatch] = useState(false);
  const [aviso, setAviso] = useState();
  const [progresso, setProgresso] = useState();
  const [ocupado, setOcupado] = useState(true);
  const [executando, setExecutando] = useState();
  const [semComando, setSemComando] = useState(false);
  const sair = useRef(false);
  const download = useRef();
  const { conexoes = [], servico } = configuracoes ?? {};
  const mesa = conexoes[selecao];
  const migrar = servico?.origemCredencialJev === "ambiente";
  const cursor = lista.findIndex(({ chave, estado }, i) =>
    i >= inicio && (estado !== "pronto" || (chave === "provedor" && migrar)));
  const atual = lista[cursor];
  const ficha = fichas.find(({ teste }) => teste === atual?.chave);
  const provedor = atual?.chave === "provedor";
  const credencial = provedor && (migrar || servico?.credencialJev === "ausente");
  const escolherMesa = ["mesa", "patch"].includes(atual?.chave) && conexoes.length > 1;
  const oferecer = lista.length > 0 && !atual && !semComando && !comando.existe();
  const pulados = lista.slice(0, inicio).filter(({ estado }) => estado !== "pronto").map(({ chave }) => ROTULOS[chave]);

  async function atualizar(chave, dados, mensagem) {
    setOcupado(true);
    setFormulario(false);
    setAviso(mensagem);
    setExecutando(chave);
    if (chave === "modelo") download.current = new AbortController();
    let resultado;
    try {
      if (chave) resultado = await passos[chave].executar({ ...dados, progresso: setProgresso, sinal: download.current?.signal });
      const resposta = await porta.despachar("instalacao_configuracoes_consultar", {}, { carregamentoDeTela: true });
      setConfiguracoes(resposta.configuracoes);
      setExecutando(undefined);
      setProgresso(undefined);
      download.current = undefined;
      const situacoes = await Promise.all(Object.entries(passos).map(async ([nome, passo]) => {
        const situacao = nome === chave ? resultado : await passo.consultar(nome === "mesa" ? { mesa: mesa?.mesa } : {});
        return { chave: nome, ...situacao };
      }));
      setLista(situacoes);
    } catch {
      setAviso({ tipo: "erro", texto: "Confira a instalação e tente novamente." });
    } finally {
      setProgresso(undefined);
      setExecutando(undefined);
      download.current = undefined;
      setOcupado(false);
      if (sair.current) exit();
    }
  }

  useEffect(() => { atualizar(); }, [porta, passos]);

  function continuar() {
    if (!atual) {
      if (!oferecer) {
        abrirTerminal?.();
        return exit();
      }
      try {
        comando.criar();
        setAviso("Comando soundcraft criado nesta pasta.");
      } catch {
        setAviso({ tipo: "erro", texto: "Confira a permissão para criar soundcraft.cmd e tente novamente." });
      }
      return;
    }
    if (credencial || (["provedor", "limites"].includes(atual.chave) && servico && atual.estado === "falta")
      || (atual.chave === "mesa" && mesa && !mesa.conexao)) return setFormulario(true);
    if (atual.chave === "mesa") return atualizar("mesa", mesa?.conexao);
    if (atual.chave === "patch" && atual.proposta) return setRevisaoPatch(true);
    if (atual.chave === "patch") return atualizar("patch", { mesa: mesa?.mesa });
    if (atual.chave === "microfones" && atual.entradas?.length && atual.papeis?.length) return setSelecaoAudio(true);
    if (atual.chave === "microfones" && atual.criarPapel) return atualizar("microfones", { criarPapel: true });
    if (atual.chave === "python" && atual.recriar) return atualizar("python", { recriar: true });
    if (atual.chave === "modelo" && atual.revisao !== undefined) {
      return atualizar("modelo", { trocarCaminhos: true, revisao: atual.revisao });
    }
    return atualizar(atual.chave);
  }

  useInput((entrada, tecla) => {
    if (tecla.escape || tecla.ctrl && entrada === "c") {
      if (!ocupado) return exit();
      download.current?.abort();
      // Esc com bytes chegando só interrompe o download; nos outros casos, e com Ctrl+C, o instalador fecha ao terminar.
      if (!progresso || tecla.ctrl) sair.current = true;
      return;
    }
    if (ocupado) return;
    if (entrada.toLowerCase() === "p") {
      if (!atual) return oferecer ? setSemComando(true) : undefined;
      if (atual.chave === "patch") void passos.patch.cancelar?.();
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
  }, { isActive: !formulario && !selecaoAudio && !revisaoPatch });

  if (revisaoPatch) return h(RevisarPatch, {
    proposta: atual,
    cancelar: () => { setRevisaoPatch(false); void passos.patch.cancelar?.().then(() => atualizar()); },
    concluir: () => { setRevisaoPatch(false); atualizar("patch", { mesa: mesa?.mesa, proposta: atual.proposta }); },
  });

  if (selecaoAudio) return h(EscolherEntradaAdministrativa, {
    proposta: atual, cancelar: () => setSelecaoAudio(false),
    concluir: (dados) => { setSelecaoAudio(false); atualizar("microfones", dados); },
  });

  if (formulario && credencial) {
    return h(CredencialJev, { ativo: true, params: { migrar }, voltar: (dados) => {
      setFormulario(false);
      if (dados) atualizar(undefined, undefined, dados.aviso);
    } });
  }
  if (formulario) {
    return h(Formulario, {
      ficha, servico, mesa: atual.chave === "mesa" ? mesa : undefined, cancelar: () => setFormulario(false),
      concluir: (resposta) => atualizar(atual.chave, resposta.conexao),
    });
  }

  const teclas = ocupado ? (progresso ? "Esc: interromper o download" : "Esc: sair ao terminar") : !lista.length ? "Enter: tentar de novo · Esc: sair"
    : atual ? `Enter: ${atual.estado === "falhou" ? "tentar de novo" : "continuar"} · P: pular · Esc: sair`
    : oferecer ? "Enter: criar comando · P: pular · Esc: sair" : abrirTerminal ? "Enter: abrir o terminal administrativo · Esc: sair" : "Enter ou Esc: sair";
  const motivo = credencial ? (migrar ? "Guardar no cofre" : "Informe a chave do Jev.") : atual?.motivo;
  return h(Tela, { teclas, mensagens: [aviso] },
    h(Quadro, { titulo: "SOUNDCRAFT · INSTALAÇÃO" },
      h(Menu, { cursor, itens: lista.map(({ chave, estado }, i) => ({
        chave, colunas: [ROTULOS[chave], i < inicio && estado !== "pronto" ? "pulado" : estado],
      })) }),
      ocupado ? progresso ? h(Text, null, descreverDownload(progresso))
        : ESPERAS[executando] ? h(Espera, { texto: ESPERAS[executando] }) : h(Text, null, "Verificando…") : null,
      !ocupado && atual ? h(Mensagem, { tipo: atual.estado === "falhou" ? "erro" : "info", texto: motivo }) : null,
      provedor && servico ? h(Text, null, `Jev · ${situacaoCredencialJev(servico)}`) : null,
      escolherMesa ? h(Menu, { cursor: selecao, itens: conexoes.map(({ mesa, rotulo }) => ({
        chave: mesa, rotulo: limpar(rotulo),
      })) }) : null,
      atual?.chave === "mesa" && mesa ? h(Text, null, `${limpar(mesa.conexao?.endereco ?? "Sem endereço")} · E: editar`) : null,
      !ocupado && !atual && lista.length ? h(Text, null, oferecer
        ? "Criar o comando soundcraft nesta pasta?" : pulados.length
          ? `Ficou para depois: ${pulados.join(", ")}. Abra instalar.cmd de novo quando quiser continuar.`
          : "Instalação conferida. O próximo passo é cadastrar as pessoas, em Primeiro uso.") : null));
}

export function Assistente({ porta, instalador, comando, abrirTerminal, cor, linear }) {
  const { columns: colunas, rows: linhas } = useWindowSize();
  return h(ContextoOperacoes.Provider, { value: porta },
    h(ContextoTema.Provider, { value: criarTema({ cor, linear }) },
      h(ContextoTela.Provider, { value: { caminho: ["Instalação"], colunas, linhas } },
        h(Passos, { porta, instalador, comando, abrirTerminal }))));
}
