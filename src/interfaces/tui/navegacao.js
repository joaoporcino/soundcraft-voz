/** Pilha de telas, pura. Cada entrada tem chave própria, parâmetros, o que lembrar e um aviso. */

export const inicial = Object.freeze({
  pilha: [{ chave: 1, tela: "inicio", params: {}, visao: {} }],
  proxima: 2,
});

/** Nome de cada tela no caminho do cabeçalho; função usa os parâmetros da entrada. */
const NOMES = {
  inicio: "Início", "primeiro-uso": "Primeiro uso", "patch-revisao": "Patch da mesa", pessoas: "Pessoas", pessoa: ({ pessoa }) => pessoa.nome, "pessoa-cadastro": "Cadastrar",
  "pessoa-alteracao": "Alterar", equipamentos: "Equipamentos e conexões",
  equipamento: ({ equipamento }) => equipamento.nome, "equipamento-cadastro": "Cadastrar",
  "equipamento-alteracao": "Alterar", "equipamento-porta": ({ porta }) => `Porta ${porta.codigo}`,
  "equipamento-conexao-alteracao": "Conexão da mesa",
  "equipamento-vinculos": "Entrada na mesa", "equipamento-vinculo": ({ porta }) => `Porta ${porta.codigo}`,
  "equipamento-retornos": "Retorno na mesa", "equipamento-retorno": "Vínculo de retorno",
  "equipamento-portas": "Conexões entre portas", "equipamento-ligar": ({ porta }) => `Conectar ${porta.codigo}`,
  equipes: "Equipes e eventos", "equipes-lista": "Equipes", equipe: ({ id, nome }) => nome ?? id, "equipe-cadastro": "Cadastrar",
  "equipe-alteracao": "Alterar", "equipe-integrante": ({ nome }) => nome,
  "equipe-integrante-inclusao": "Adicionar", eventos: "Eventos", evento: ({ id, nome }) => nome ?? id,
  "evento-atual": "Evento atual", "evento-limite": "Limite sem pedido", "evento-limite-alteracao": "Alterar",
  ocorrencias: "Ocorrências", ocorrencia: ({ id }) => id, "ocorrencia-cadastro": "Cadastrar", "ocorrencia-alteracao": "Alterar",
  "evento-cadastro": "Cadastrar", "evento-participante-inclusao": "Adicionar", seletor: "Escolher",
  "evento-participante": ({ nome }) => nome,
  "evento-uso": "Atribuição", "evento-uso-inclusao": "Atribuir", etapas: "Etapas", "etapa-atual": "Etapa atual",
  etapa: ({ id }) => id, "etapa-cadastro": "Cadastrar", "etapa-alteracao": "Renomear",
  "etapa-perfil": "Definir perfil", "etapa-configuracao": "Vincular configuração", acessos: "Perfis e acessos",
  "papeis-lista": "Perfis", papel: ({ id, nome }) => nome ?? id, "papel-cadastro": "Cadastrar", "papel-alteracao": "Alterar",
  "concessoes-papeis": "Concessões", concessoes: ({ papel }) => papel, concessao: "Retirar",
  "concessao-inclusao": "Acrescentar", "perfis-pessoas": "Perfis das pessoas", "pessoa-perfis": ({ id }) => id,
  "pessoa-perfil": ({ papel }) => papel, "pessoa-perfil-inclusao": "Associar", "pessoa-perfil-retirada": "Retirar do evento",
  mesa: "Mesa", "mesa-assunto": ({ assunto }) => assunto.charAt(0) + assunto.slice(1).toLowerCase(), "mesa-operacao": ({ titulo }) => titulo, voz: "Áudio e voz", "voz-usb": "USB da mesa", "voz-usb-definir": "Definir USB", "palavra-aviso": "Palavra de aviso", "palavra-aviso-alteracao": "Alterar", "voz-pessoa": ({ pessoa }) => pessoa.nome, "voz-definir": "Definir entrada",
  pedidos: "Pedidos de voz", "pedidos-detalhe": "Pedido", "pedidos-evento": "Escolher evento", "pedidos-resumo": "Resumo",
  "dados-voz": "Dados da voz", "dados-voz-consentimentos": "Consentimentos", "dados-voz-consentimento": ({ pessoa }) => pessoa.nome,
  "dados-voz-gravacoes": "Gravações", "dados-voz-gravacao": "Gravação", "dados-voz-revisao": "Revisar", "dados-voz-limpar": "Limpar",
  "servico-voz-escuta": "Painel de escuta", "credencial-jev": "Chave do Jev",
  configuracao: "Configurações da instalação", "servico-voz": "Serviço de voz", "servico-voz-alteracao": "Alterar",
  instalacao: "Instalação", "instalacao-conexoes": "Conexões entre portas", "instalacao-fontes": "Fontes no mixer",
  "instalacao-retornos": "Retornos de ouvido", "instalacao-pendencias": "Pendências", "instalacao-item": "Item",
};

/** Caminho desde o início, derivado da pilha. */
export const caminho = (pilha) => pilha.map(({ tela, params }) => {
  const nome = NOMES[tela] ?? tela;
  return String(typeof nome === "function" ? nome(params) : nome).replace(/\p{Cc}/gu, "");
});

const topoCom = (pilha, mudar) => [...pilha.slice(0, -1), mudar(pilha.at(-1))];

export function navegar(estado, acao) {
  const { pilha, proxima } = estado;
  switch (acao.tipo) {
    case "abrir":
      return {
        pilha: [...topoCom(pilha, (topo) => ({ ...topo, aviso: undefined })),
          { chave: proxima, tela: acao.tela, params: acao.params ?? {}, visao: {} }],
        proxima: proxima + 1,
      };
    case "substituir":
      // O cadastro dá lugar à ficha do que foi criado: Esc nela volta à tela de onde o cadastro partiu.
      return { pilha: topoCom(pilha, () => ({ chave: proxima, tela: acao.tela, params: acao.params ?? {}, visao: {},
        aviso: acao.aviso })), proxima: proxima + 1 };
    case "voltar":
      if (pilha.length === 1) return estado;
      return {
        pilha: topoCom(pilha.slice(0, -1), (topo) => ({
          ...topo, aviso: acao.aviso, params: { ...topo.params, ...acao.params },
        })),
        proxima,
      };
    case "lembrar":
      // A mudança pode ser função do que já foi lembrado, para teclas seguidas não se perderem.
      return { pilha: topoCom(pilha, (topo) => ({ ...topo, visao: { ...topo.visao,
        ...(typeof acao.visao === "function" ? acao.visao(topo.visao) : acao.visao) } })), proxima };
    default:
      return estado;
  }
}
