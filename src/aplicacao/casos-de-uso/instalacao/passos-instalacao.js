const pronto = (motivo) => ({ estado: "pronto", motivo });
const falta = (motivo) => ({ estado: "falta", motivo });
const falhou = (motivo) => ({ estado: "falhou", motivo });

function passo(porta, avaliar, erro) {
  let ocupado = false;
  return {
    async consultar(dados = {}) {
      try {
        return await avaliar(dados, false);
      } catch {
        return falhou(erro);
      }
    },
    async executar(dados = {}) {
      if (ocupado) return falhou("Este passo já está em execução.");
      ocupado = true;
      try {
        if (await porta.autorizarInstalacao?.() !== true) return falhou("Acesso negado.");
        return await avaliar(dados, true);
      } catch {
        return falhou(erro);
      } finally {
        ocupado = false;
      }
    },
  };
}

function bibliotecas(porta, verificar, instalar, nome) {
  const consultar = async () => await verificar()
    ? pronto("Bibliotecas do " + nome + " instaladas.") : falta("Instale as bibliotecas do " + nome + ".");
  return passo(porta, async (_dados, executar) => {
    const antes = await consultar();
    if (!executar || antes.estado === "pronto") return antes;
    await instalar();
    const resultado = await consultar();
    return resultado.estado === "pronto" ? resultado : falhou("A instalação ficou incompleta.");
  }, "Confira a instalação do " + nome + " e tente novamente.");
}

async function configuracoes(porta, executar) {
  const resultado = await porta.despachar("instalacao_configuracoes_consultar", {}, { carregamentoDeTela: !executar });
  if (resultado.estado !== "lido") throw new Error("consulta_recusada");
  return resultado.configuracoes;
}

async function definirServico(porta, ficha, revisao, valores) {
  const resposta = await porta.despachar(ficha.operacao, { revisao, ...valores });
  if (["servico_salvo", "inalterado"].includes(resposta.estado)) return resposta.servico;
  return null;
}

function passoModelo({ porta, programas, modelo }, ficha) {
  const caminhos = { python: programas.python, modelo: modelo.pasta };
  const conferir = ({ transcricao }) => transcricao.python === caminhos.python && transcricao.modelo === caminhos.modelo
    ? pronto("Modelo e Python configurados.") : falta("Configure os caminhos do serviço de voz.");
  return passo(porta, async ({ progresso, trocarCaminhos, revisao }, executar) => {
    const { servico } = await configuracoes(porta, executar);
    const divergente = Object.keys(caminhos).some((campo) =>
      servico.transcricao[campo] && servico.transcricao[campo] !== caminhos[campo]);
    if (divergente && (!executar || trocarCaminhos !== true || revisao !== servico.revisao)) {
      return {
        ...falta("O serviço de voz usa outros caminhos. Enter troca pelos do instalador; P mantém."),
        revisao: servico.revisao,
      };
    }
    if (!await programas.verificarPython()) return falta("Instale primeiro as bibliotecas do Python.");
    if (!await modelo.verificar()) {
      if (!executar) return falta("Baixe o modelo de transcrição.");
      await modelo.instalar(progresso);
      if (!await modelo.verificar()) return falhou("O modelo está incompleto.");
    }
    const atual = conferir(servico);
    if (!executar || atual.estado === "pronto") return atual;
    const salvo = await definirServico(porta, ficha, servico.revisao, caminhos);
    return salvo ? conferir(salvo) : falhou("Confira a revisão do serviço de voz e tente novamente.");
  }, "Confira a pasta do modelo, a conexão e os arquivos antes de tentar novamente.");
}

function passoMesa({ porta, lerMesa }) {
  let confirmada;
  const atual = async (mesa, executar) => {
    const { conexoes } = await configuracoes(porta, executar);
    if (!conexoes.length) return { semMesa: true };
    if (mesa === undefined && conexoes.length === 1) return conexoes[0];
    return conexoes.find((item) => item.mesa === mesa);
  };
  const mesmaConexao = (a, b) => a && b && a.mesa === b.mesa
    && a.revisao === b.revisao && a.endereco === b.endereco;
  return passo(porta, async ({ mesa, endereco, revisao }, executar) => {
    const item = await atual(mesa, executar);
    if (item?.semMesa) return falta("Nenhuma mesa ativa. Cadastre a mesa em Equipamentos e volte, ou use P para pular.");
    const conexao = item?.conexao;
    if (executar && !mesmaConexao(conexao, { mesa, endereco, revisao })) {
      return falhou("A conexão mudou. Confira o endereço e tente de novo.");
    }
    if (!item) return falta("Escolha uma mesa ativa cadastrada.");
    if (mesmaConexao(conexao, confirmada)) return pronto("Conexão confirmada.");
    if (!conexao) return falta("Informe o endereço da mesa.");
    if (!executar) return falta("Teste a conexão da mesa.");
    const leitura = await lerMesa({ mesa: item.mesa, endereco: conexao.endereco });
    if (leitura.conexao !== "OPEN" || leitura.encerramento !== "confirmado" || leitura.motivo !== null) {
      return falhou("A conexão da mesa falhou. Confira a rede e o endereço.");
    }
    confirmada = conexao;
    const depois = await atual(item.mesa, true);
    return mesmaConexao(depois?.conexao, confirmada) ? pronto("Conexão confirmada.") : falhou("A conexão mudou durante a leitura.");
  }, "Confira a conexão e o cadastro da mesa.");
}

function passoProvedor({ porta }, ficha) {
  const conferir = ({ credencialJev, faltam }) => {
    if (credencialJev === "indisponivel") return falhou("O cofre do Windows está indisponível.");
    if (credencialJev !== "presente") return falta("Guarde a chave do Jev no cofre.");
    const campos = [...faltam.escutar, ...faltam.cadastrar];
    return campos.some((nome) => nome !== "python" && nome !== "modelo")
      ? falta("Informe os limites do serviço de voz.") : pronto("Credencial e limites do Jev conferidos.");
  };
  return passo(porta, async (dados, executar) => {
    const { servico } = await configuracoes(porta, executar);
    const atual = conferir(servico);
    if (!executar || atual.estado !== "falta") return atual;
    const valores = Object.fromEntries(ficha.campos.filter((campo) => Object.hasOwn(dados, campo))
      .map((campo) => [campo, dados[campo]]));
    if (!Object.keys(valores).length) return conferir(servico);
    const salvo = await definirServico(porta, ficha, servico.revisao, valores);
    return salvo ? conferir(salvo) : falhou("Confira os limites e a revisão do serviço de voz.");
  }, "Confira a configuração do provedor.");
}

function passoMicrofones(porta) {
  let confirmado = false;
  const consultar = () => confirmado ? pronto("Entrada de áudio encontrada.") : falta("Liste as entradas de áudio.");
  return passo(porta, async (_dados, executar) => {
    if (!executar || confirmado) return consultar();
    const resposta = await porta.despachar("entrada_computador_listar");
    if (resposta.estado !== "lido") return falhou("Confira o driver de áudio e o Python da captura.");
    confirmado = resposta.entradas.some(({ ambigua, canais }) => !ambigua && canais > 0);
    return confirmado ? consultar() : falta("Conecte uma entrada de áudio identificável.");
  }, "Falha ao listar as entradas de áudio.");
}

export function criarPassosInstalacao(portas) {
  const { programas, fichas, porta } = portas;
  const ficha = (tipo) => fichas.find((item) => item.tipo === tipo);
  const verificar = async () => {
    const motivo = await programas.verificarProgramas();
    return motivo ? falta(motivo) : pronto("Node e Python disponíveis.");
  };
  return {
    programas: passo(porta, verificar, "Confira as versões do Node e do Python."),
    node: bibliotecas(porta, programas.verificarNode, programas.instalarNode, "Node"),
    python: bibliotecas(porta, programas.verificarPython, programas.instalarPython, "Python"),
    modelo: passoModelo(portas, ficha("transcricao")),
    mesa: passoMesa(portas),
    provedor: passoProvedor(portas, ficha("interpretacao")),
    microfones: passoMicrofones(porta),
  };
}
