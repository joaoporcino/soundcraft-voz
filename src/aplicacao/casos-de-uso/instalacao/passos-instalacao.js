import { PAPEL_ADMINISTRADOR } from "../../../dominio/acesso/perfis.js";
import { orientarFalha, SEM_PYTHON } from "./apoio/falhas-instalacao.js";

const pronto = (motivo) => ({ estado: "pronto", motivo });
const falta = (motivo) => ({ estado: "falta", motivo });
const falhou = (motivo) => ({ estado: "falhou", motivo });

const SEM_CADASTRO = "Crie primeiro o cadastro da instalação.";

/** `registrar` guarda o detalhe da falha de uma execução e devolve o arquivo; a tela recebe só a orientação. */
function passo(porta, avaliar, erro, registrar) {
  let ocupado = false;
  return {
    async consultar(dados = {}) {
      try {
        return await avaliar(dados, false);
      } catch (falha) {
        return falha.causa === "sem_cadastro" ? falta(SEM_CADASTRO) : falhou(erro);
      }
    },
    async executar(dados = {}) {
      if (ocupado) return falhou("Este passo já está em execução.");
      ocupado = true;
      try {
        if (await porta.autorizarInstalacao?.() !== true) return falhou("Acesso negado.");
        return await avaliar(dados, true);
      } catch (falha) {
        return falhou(orientarFalha(falha, erro, registrar?.(falha)));
      } finally {
        ocupado = false;
      }
    },
  };
}

function bibliotecasNode({ porta, programas }, registrar) {
  const consultar = async () => await programas.verificarNode()
    ? pronto("Bibliotecas do Node instaladas.") : falta("Instale as bibliotecas do Node.");
  return passo(porta, async (_dados, executar) => {
    const antes = await consultar();
    if (!executar || antes.estado === "pronto") return antes;
    await programas.instalarNode();
    const resultado = await consultar();
    return resultado.estado === "pronto" ? resultado : falhou("A instalação ficou incompleta.");
  }, "Confira a instalação do Node e tente novamente.", registrar);
}

const descreverDiferencas = (diferencas) => diferencas.map(({ nome, exigida, instalada }) =>
  `${nome}${exigida ? ` ${exigida}` : ""}${instalada ? ` (instalada: ${instalada})` : ""}`).join(", ");

function bibliotecasPython({ porta, programas }, registrar) {
  const consultar = async () => {
    const { estado, diferencas } = await programas.conferirPython();
    if (estado === "pronto") return pronto("Bibliotecas do Python instaladas.");
    if (estado === "outra_versao") {
      return falhou("A pasta .venv do projeto usa outra versão do Python. Renomeie ou apague essa pasta e tente de novo.");
    }
    if (estado === "quebrado") {
      return { ...falta("O ambiente do Python ficou incompleto. Enter apaga o conteúdo da pasta .venv e cria outro; P pula."), recriar: true };
    }
    return falta(estado === "divergente" ? `Instale as bibliotecas do Python: ${descreverDiferencas(diferencas)}.`
      : "Instale as bibliotecas do Python.");
  };
  return passo(porta, async ({ recriar }, executar) => {
    const antes = await consultar();
    // A pasta quebrada só é esvaziada depois que a tela mostrou o aviso.
    if (!executar || antes.estado !== "falta" || (antes.recriar && recriar !== true)) return antes;
    await programas.instalarPython({ recriar: antes.recriar === true });
    const resultado = await consultar();
    return resultado.estado === "pronto" ? resultado : falhou("A instalação ficou incompleta.");
  }, "Confira a instalação do Python e tente novamente.", registrar);
}

function exigirLeitura({ estado, motivo }) {
  if (estado === "lido") return;
  throw Object.assign(new Error("consulta_recusada"), motivo === "cadastro_ausente" && { causa: "sem_cadastro" });
}

async function configuracoes(porta, executar) {
  const resultado = await porta.despachar("instalacao_configuracoes_consultar", {}, { carregamentoDeTela: !executar });
  exigirLeitura(resultado);
  return resultado.configuracoes;
}

/** Instalação nova: só existe um documento com a mesa do piloto depois do Enter. Arquivo existente, mesmo ilegível, fica como está. */
function passoCadastro(porta) {
  const consultar = async () => {
    const { estado } = await porta.consultarCadastroInstalador();
    if (estado === "lido") return pronto("Cadastro da instalação encontrado.");
    return estado === "cadastro_ausente"
      ? falta("Nenhum cadastro nesta instalação. Enter cria um com a mesa Soundcraft Ui24R. Se você já tem um em outro computador, saia e copie o arquivo antes.")
      : falhou("O arquivo de cadastro existe, mas não pode ser usado. Confira o arquivo ou recupere uma cópia.");
  };
  return passo(porta, async (_dados, executar) => {
    const antes = await consultar();
    if (!executar || antes.estado !== "falta") return antes;
    const { estado } = await porta.criarCadastroInstalador();
    return ["registrado", "cadastro_ja_existe"].includes(estado) ? consultar() : falhou("Não foi possível criar o cadastro. Confira a permissão da pasta.");
  }, "Confira o arquivo de cadastro da instalação.");
}

async function definirServico(porta, ficha, revisao, valores) {
  const resposta = await porta.despachar(ficha.operacao, { revisao, ...valores });
  if (["servico_salvo", "inalterado"].includes(resposta.estado)) return resposta.servico;
  return null;
}

function passoModelo({ porta, programas, modelo }, ficha, registrar) {
  const caminhos = { python: programas.python, modelo: modelo.pasta };
  const conferir = ({ transcricao }) => transcricao.python === caminhos.python && transcricao.modelo === caminhos.modelo
    ? pronto("Modelo e Python configurados.") : falta("Configure os caminhos do serviço de voz.");
  return passo(porta, async ({ progresso, sinal, trocarCaminhos, revisao }, executar) => {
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
      try {
        await modelo.instalar(progresso, sinal);
      } catch (falha) {
        if (falha.causa !== "interrompido") throw falha;
        return falta("Download interrompido. Enter continua de onde parou.");
      }
      if (!await modelo.verificar()) return falhou("O modelo está incompleto.");
    }
    const atual = conferir(servico);
    if (!executar || atual.estado === "pronto") return atual;
    const salvo = await definirServico(porta, ficha, servico.revisao, caminhos);
    return salvo ? conferir(salvo) : falhou("Confira a revisão do serviço de voz e tente novamente.");
  }, "Confira a pasta do modelo, a conexão e os arquivos antes de tentar novamente.", registrar);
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
    if (atual.motivo === "cadastro_ausente") exigirLeitura(atual);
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
  const { programas, fichas, porta, registrarFalha } = portas;
  const registrar = (etapa) => registrarFalha && ((falha) => registrarFalha(etapa, falha));
  const ficha = (tipo) => fichas.find((item) => item.tipo === tipo);
  const verificar = async () => {
    const ausente = await programas.verificarProgramas();
    if (!ausente) return pronto("Node e Python disponíveis.");
    return falta(ausente === "python" ? SEM_PYTHON : "Instale o Node.js 22.13 ou posterior em https://nodejs.org/");
  };
  return {
    programas: passo(porta, verificar, "Confira as versões do Node e do Python.", registrar("programas")),
    node: bibliotecasNode(portas, registrar("node")),
    python: bibliotecasPython(portas, registrar("python")),
    cadastro: passoCadastro(porta),
    modelo: passoModelo(portas, ficha("transcricao"), registrar("modelo")),
    mesa: passoMesa(portas),
    patch: passoPatch(porta),
    provedor: passoProvedor(portas, ficha("interpretacao")),
    limites: passoLimites(porta),
    microfones: passoMicrofones(porta),
  };
}
