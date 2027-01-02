import { createElement as h, useRef, useState } from "react";
import { Text, useInput, usePaste } from "ink";
import { Dados, DetalheAcoes, ListaCadastro, Mensagem, Quadro, Tela } from "./componentes.js";
import { dadosLimites, dadosServico, situacaoCredencialJev } from "./audio-voz.js";
import { useOperacoes } from "./contexto.js";
import { limpar } from "./desfechos.js";

const CONSULTA = "instalacao_topologia_consultar";
const SENTIDOS = { direto: "→", bidirecional: "<->", desconhecido: "—" };
const inativo = (ativo) => (ativo ? undefined : "[inativo]");

/** Seções do levantamento: coluna da resposta, textos e a forma de cada registro. */
const SECOES = [
  {
    tela: "instalacao-conexoes", colecao: "conexoes", rotulo: "Conexões entre portas",
    vazio: "Nenhuma conexão entre portas cadastrada.",
    registro: ({ origem, destino, sentido }) => ({
      colunas: [origem, SENTIDOS[sentido], destino],
      campos: [["Origem", origem], ["Destino", destino], ["Sentido", sentido === "direto" ? "da origem ao destino" : sentido]],
    }),
  },
  {
    tela: "instalacao-fontes", colecao: "fontes", rotulo: "Fontes no mixer", vazio: "Nenhuma fonte no mixer cadastrada.",
    registro: ({ equipamento, porta, canais, entrada, ativo }) => {
      const lista = canais.length ? canais.join(", ") : "não informados";
      return {
        colunas: [equipamento, `canais ${lista}`, entrada === null ? "" : `entrada ${entrada}`], marca: inativo(ativo),
        campos: [["Equipamento", equipamento], ["Porta", porta ?? "não informada"], ["Canais", lista],
          ["Entrada física", entrada === null ? "não informada" : String(entrada)]],
      };
    },
  },
  {
    tela: "instalacao-retornos", colecao: "retornos", rotulo: "Retornos de ouvido",
    vazio: "Nenhum retorno de ouvido cadastrado.",
    registro: ({ medusa, via, saida, porta, ativo }) => ({
      colunas: [medusa, `via ${via}`, `saída ${saida ?? "não informada"}`], marca: inativo(ativo),
      campos: [["Medusa", medusa], ["Via", String(via)], ["Saída da mesa", saida ?? "não informada"],
        ["Porta física da mesa", porta ?? "não informada"]],
    }),
  },
  {
    tela: "instalacao-pendencias", colecao: "pendencias", rotulo: "Pendências", vazio: "Nenhuma pendência registrada.",
    registro: ({ assunto, confirmar }) => ({
      colunas: [assunto, confirmar], campos: [["Assunto", assunto], ["Confirmar", confirmar]],
    }),
  },
];

function Resumo(props) {
  return h(DetalheAcoes, {
    ...props, titulo: "INSTALAÇÃO", consulta: CONSULTA,
    montar: (resposta) => ({
      dados: [["Marca", resposta.mesa.marca], ["Modelo", resposta.mesa.modelo],
        ["Portas da mesa", String(resposta.mesa.portas)], ["Saídas lógicas", String(resposta.mesa.saidasLogicas)]],
      itens: SECOES.map(({ tela, colecao, rotulo }) => ({
        chave: tela, tela, rotulo: `${rotulo} (${resposta[colecao].length})`,
      })),
    }),
  });
}

function lista({ colecao, rotulo, vazio, registro }) {
  return function ListaSecao(props) {
    let posicao = 0;
    return h(ListaCadastro, {
      ...props, titulo: rotulo.toUpperCase(), consulta: CONSULTA, colecao, vazio,
      item: (dados) => {
        const { colunas, marca, campos } = registro(dados);
        return {
          chave: `i:${posicao++}`, colunas, marca, descricao: limpar(campos.map(([, valor]) => valor).join(" · ")),
          tela: "instalacao-item", params: { titulo: rotulo.toUpperCase(), campos },
        };
      },
    });
  };
}

/** O registro inteiro, para a tela estreita que corta as colunas; não faz novo pedido. */
function Item({ params, ativo, voltar }) {
  useInput((_entrada, tecla) => { if (tecla.escape) voltar(); }, { isActive: ativo });
  return h(Tela, { teclas: "Esc: voltar" }, h(Quadro, { titulo: params.titulo }, h(Dados, { linhas: params.campos })));
}

export function CredencialJev({ ativo, voltar, params }) {
  const { porta } = useOperacoes();
  const chave = useRef("");
  const [mascara, setMascara] = useState("");
  const [erro, setErro] = useState();

  function digitar(entrada) {
    chave.current += entrada;
    setErro(undefined);
    setMascara("*".repeat(chave.current.length));
  }

  usePaste(digitar, { isActive: ativo });
  useInput((entrada, tecla) => {
    if (tecla.escape) return voltar();
    if (tecla.return) {
      const estado = params.migrar && !chave.current
        ? porta.migrarCredencialJev() : porta.guardarCredencialJev(chave.current);
      chave.current = "";
      setMascara("");
      if (estado === "salvo") {
        const aviso = params.migrar
          ? "Chave guardada. Você pode retirar a variável TYPESAFE_API_KEY do Windows."
          : "Chave guardada no cofre do Windows.";
        return voltar({ aviso });
      }
      if (estado === "confirmacao_incerta") {
        return voltar({ aviso: "Não foi possível confirmar a gravação. Confira a situação da chave antes de repetir." });
      }
      if (estado === "origem_alterada") return voltar({ aviso: "A origem da chave mudou. Confira a situação atual." });
      setErro(estado === "chave_invalida" ? "Digite uma chave válida."
        : estado === "acesso_negado" ? "Acesso negado."
          : "Cofre indisponível. Confira o acesso ao cofre do Windows.");
      return;
    }
    if (tecla.ctrl || tecla.meta) return;
    if (tecla.backspace || tecla.delete) chave.current = chave.current.slice(0, -1);
    digitar(tecla.backspace || tecla.delete ? "" : entrada);
  }, { isActive: ativo });

  return h(Tela, { teclas: "Enter: guardar · Esc: descartar" },
    h(Quadro, { titulo: "CHAVE DO JEV" },
      h(Text, null, params.migrar
        ? "Enter copia a chave do ambiente. Para usar outra chave, digite-a antes de confirmar."
        : "Digite a chave para guardar no cofre do Windows."),
      h(Text, null, `Chave: ${mascara}_`),
      erro ? h(Mensagem, { tipo: "erro", texto: erro }) : null));
}

function Configuracoes(props) {
  const { porta } = useOperacoes();
  return h(DetalheAcoes, {
    ...props, titulo: "CONFIGURAÇÕES DA INSTALAÇÃO", consulta: "instalacao_configuracoes_consultar",
    montar: ({ configuracoes: { conexoes, aviso, limite, servico } }) => {
      const resumo = dadosServico(servico).map(([rotulo, valor]) => `${rotulo} ${valor}`).join(" · ");
      return {
        dados: [
          ...conexoes.map(({ rotulo, conexao }) => [`Rede de ${rotulo}`, conexao?.endereco ?? "não cadastrada"]),
          ...(!conexoes.length ? [["Rede", "nenhuma mesa ativa"]] : []),
          ["Palavra de aviso", aviso.palavra], ["Limite sem pedido", `${limite.horas} h`],
          ["Serviço de voz", resumo], ["Limites da voz", dadosLimites(servico).map(([rotulo, valor]) => `${rotulo} ${valor}`).join(" · ")], ["Chave do Jev", situacaoCredencialJev(servico)],
        ],
        itens: [
          ...conexoes.map(({ mesa, nome, rotulo }) => ({ chave: `rede:${mesa}`, rotulo: `Conexão de rede da mesa · ${rotulo}`,
            operacao: "conexao_mesa_salvar", tela: "equipamento-conexao-alteracao", params: { equipamento: { id: mesa, nome } } })),
          { chave: "aviso", rotulo: "Palavra de aviso", operacao: "instalacao_palavra_aviso_definir",
            tela: "palavra-aviso-alteracao", params: aviso },
          { chave: "limite", rotulo: "Limite sem pedido", operacao: "instalacao_limite_evento_definir",
            tela: "evento-limite-alteracao", params: limite },
          { chave: "servico", rotulo: "Serviço de voz", operacao: "instalacao_servico_voz_definir",
            tela: "servico-voz-alteracao", params: { servico } },
          { chave: "limites", rotulo: "Limites da voz", operacao: "instalacao_servico_voz_definir",
            tela: "servico-voz-limites", params: { servico } },
          ...(porta.guardarCredencialJev ? [{
            chave: "credencial", tela: "credencial-jev",
            rotulo: servico.origemCredencialJev === "cofre" ? "Substituir chave do Jev" : "Guardar chave do Jev",
            params: { migrar: servico.origemCredencialJev === "ambiente" },
          }] : []),
        ],
      };
    },
  });
}

/** Levantamento da instalação e edição das configurações comuns. */
export const TELAS_INSTALACAO = Object.freeze({
  configuracao: Configuracoes, "credencial-jev": CredencialJev,
  instalacao: Resumo, "instalacao-item": Item,
  ...Object.fromEntries(SECOES.map((secao) => [secao.tela, lista(secao)])),
});
