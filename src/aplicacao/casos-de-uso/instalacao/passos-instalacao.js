import { PAPEL_ADMINISTRADOR } from "../../../dominio/acesso/perfis.js";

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
    if (item?.semMesa) {
      if (!executar) return falta("Nenhuma mesa ativa. Enter cadastra uma Soundcraft Ui24R; P pula.");
      if (mesa !== undefined || endereco !== undefined || revisao !== undefined) {
        return falhou("A conexão mudou. Confira o endereço e tente de novo.");
      }
      const criada = await porta.despachar("equipamento_cadastrar", {
        id: "mesa-ui24r", tipo: "mesa_digital", nome: "Soundcraft Ui24R", fabricante: "Soundcraft", modelo: "Ui24R",
        porta: "INPUT1", "funcao-audio": "entrada",
      });
      return criada.estado === "equipamento_cadastrado"
        ? falta("Mesa Ui24R cadastrada. Informe o endereço para testar a conexão.")
        : falhou("Não foi possível cadastrar a Ui24R. Confira os cadastros e tente novamente.");
    }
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

function passoPatch(porta) {
  let pendente;
  let confirmado;
  const mesma = (a, b) => a && b && a.mesa === b.mesa && a.endereco === b.endereco && a.revisao === b.revisao;
  const controle = passo(porta, async ({ mesa, proposta }, executar) => {
    const { conexoes } = await configuracoes(porta, executar);
    const item = conexoes.find((x) => x.mesa === mesa) ?? (mesa === undefined && conexoes.length === 1 ? conexoes[0] : undefined);
    const conexao = item?.conexao;
    if (!conexao) return falta("Configure a conexão da mesa antes de revisar o patch.");
    if (mesma(conexao, confirmado)) return pronto("Patch observado revisado.");
    if (!executar) return pendente && mesma(conexao, pendente.conexao) ? pendente.resultado
      : falta("Leia o patch da mesa para revisar as diferenças; P pula.");
    if (proposta !== undefined) {
      if (!pendente || !mesma(conexao, pendente.conexao) || proposta !== pendente.resultado.proposta) {
        await porta.encerrarObservacaoInstalador?.();
        pendente = undefined;
        return falhou("A revisão mudou. Leia o patch novamente.");
      }
      const resultado = await porta.confirmarPatchInstalador(proposta);
      await porta.encerrarObservacaoInstalador();
      pendente = undefined;
      if (resultado.estado !== "patch_salvo") return falhou("O patch mudou ou não pôde ser salvo. Leia novamente.");
      confirmado = conexao;
      return pronto("Patch observado revisado e salvo.");
    }
    await porta.encerrarObservacaoInstalador?.();
    pendente = undefined;
    const inicio = await porta.iniciarObservacaoInstalador?.(conexao);
    if (inicio?.estado !== "pronta") return falhou("Não foi possível observar o patch da mesa.");
    const revisado = await porta.revisarPatchInstalador();
    if (revisado.estado === "patch_inalterado") {
      await porta.encerrarObservacaoInstalador();
      confirmado = conexao;
      return pronto("O patch observado já está cadastrado.");
    }
    if (revisado.estado !== "patch_revisado") {
      await porta.encerrarObservacaoInstalador();
      return falhou("Não foi possível revisar o patch observado.");
    }
    const resultado = { ...falta("Revise as diferenças e confirme antes de gravar."), ...revisado, estado: "falta" };
    pendente = { conexao, resultado };
    return resultado;
  }, "Não foi possível revisar o patch da mesa.");
  return { ...controle, async cancelar() { pendente = undefined; await porta.encerrarObservacaoInstalador?.(); } };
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

/** O formulário grava os limites; o passo só confere se a master e os auxiliares já têm os seus. */
function passoLimites(porta) {
  return passo(porta, async (_dados, executar) => {
    const { servico: { limites = {} } } = await configuracoes(porta, executar);
    return ["nivelMaster", "passoMaster", "nivelAuxiliares", "passoAuxiliares"].every((campo) => limites[campo] !== undefined)
      ? pronto("Limites da voz definidos.") : falta("Defina até onde a voz pode subir a master e os auxiliares.");
  }, "Confira os limites da voz.");
}

function passoMicrofones(porta) {
  return passo(porta, async (dados, executar) => {
    const atual = await porta.despachar("entrada_administrativa_consultar", {}, { carregamentoDeTela: !executar });
    if (atual.estado !== "lido") return falhou("Não foi possível consultar as entradas administrativas.");
    if (!executar) return atual.papel && atual.entradas?.length
      ? pronto("Entrada administrativa e papel configurados.") : falta("Escolha a entrada administrativa de voz.");
    const descoberta = await porta.despachar("entrada_computador_listar");
    if (descoberta.estado !== "lido") return falhou("Confira o driver de áudio e o Python da captura.");
    const entradas = descoberta.entradas.filter(({ nome, api, ambigua, indisponivel, canais }) =>
      typeof nome === "string" && nome.trim() && typeof api === "string" && api.trim()
      && !ambigua && !indisponivel && Number.isInteger(canais) && canais > 0);
    if (!entradas.length) return falta("Conecte uma entrada de áudio identificável.");
    let resposta = await porta.despachar("papel_listar");
    if (resposta.estado !== "lido") return falhou("Não foi possível consultar os papéis.");
    let papeis = resposta.papeis.filter(({ id, nome }) => typeof id === "string" && id && typeof nome === "string");
    if (!papeis.length && dados.criarPapel === true) {
      const criado = await porta.despachar("papel_cadastrar", PAPEL_ADMINISTRADOR);
      if (criado.estado !== "papel_cadastrado") return falhou("Não foi possível cadastrar o papel administrador.");
      resposta = await porta.despachar("papel_listar");
      if (resposta.estado !== "lido") return falhou("Não foi possível consultar os papéis.");
      papeis = resposta.papeis.filter(({ id, nome }) => typeof id === "string" && id && typeof nome === "string");
    }
    if (!papeis.length) return { ...falta("Nenhum papel cadastrado. Enter cria Administrador; P pula."), criarPapel: true };
    if (dados.dispositivo === undefined) return {
      ...falta("Escolha dispositivo, via e papel; depois confirme."), entradas, papeis,
      papel: atual.papel, revisao: atual.revisao,
    };
    const entrada = entradas.find(({ nome, api }) => nome === dados.dispositivo && api === dados.api);
    if (dados.revisao !== atual.revisao || !entrada || !Number.isSafeInteger(dados.via)
      || dados.via < 1 || dados.via > Math.min(64, entrada.canais) || !papeis.some(({ id }) => id === dados.papel)) {
      return falhou("A entrada ou a configuração mudou. Descubra e escolha novamente.");
    }
    const salvo = await porta.despachar("entrada_administrativa_definir", {
      dispositivo: dados.dispositivo, api: dados.api, via: dados.via, papel: dados.papel, revisao: dados.revisao,
    });
    return ["alterada", "inalterada"].includes(salvo.estado)
      ? pronto("Entrada administrativa e papel configurados.") : falhou("Não foi possível salvar a entrada administrativa.");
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
    patch: passoPatch(porta),
    provedor: passoProvedor(portas, ficha("interpretacao")),
    limites: passoLimites(porta),
    microfones: passoMicrofones(porta),
  };
}
