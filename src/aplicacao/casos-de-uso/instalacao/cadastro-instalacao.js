import { campoInvalidoCadastroInstalacao, criarDocumentoInicial, localizarRetornoCadastrado } from "../../../dominio/instalacao/cadastro-instalacao.js";
import { proximaRevisaoVinculos } from "../../../dominio/instalacao/vinculo-entrada.js";

export function situacaoRetorno({ saidaLogicaMesa, portaFisicaMesa }) {
  return saidaLogicaMesa !== null && portaFisicaMesa !== null ? "mapeado" : "mapeamento_pendente";
}

export async function consultarCadastroInstalacao(repositorio) {
  const leitura = await repositorio.ler();
  if (leitura.estado !== "lido") return leitura;
  const campo = campoInvalidoCadastroInstalacao(leitura.cadastro);
  return campo === null ? leitura : { estado: "cadastro_invalido", campo };
}

export async function registrarCadastroInstalacao({ origem, repositorio }) {
  const leitura = await consultarCadastroInstalacao(origem);
  if (leitura.estado !== "lido") return leitura;
  const { cadastro } = leitura;
  const resultado = await repositorio.registrar(cadastro);
  return resultado.estado === "registrado" ? { ...resultado, mesa: cadastro.mesa.id } : resultado;
}

/** Cria o cadastro de uma instalação nova, com a pasta dele. Um arquivo existente nunca é substituído. */
export function criarCadastroInicial(repositorio) {
  return repositorio.registrar(criarDocumentoInicial(), { criarPasta: true });
}

export async function consultarOpcoesRetorno(repositorio) {
  const leitura = await consultarCadastroInstalacao(repositorio);
  if (leitura.estado !== "lido") return leitura;
  const { mesa, equipamentos, fontesNoMixer, retornosDeOuvido, cadastros } = leitura.cadastro;
  const inativos = new Set(cadastros?.equipamentosInativos);
  const nomes = new Map([[mesa.id, mesa.modelo], ...equipamentos.map(({ id, nome }) => [id, nome])]);

  return {
    estado: "lido",
    mesa: mesa.id,
    equipamentos: equipamentos.filter(({ id }) => !inativos.has(id)).map(({ id, nome, tipo }) => ({ id, nome, tipo })),
    fontes: fontesNoMixer.filter(({ equipamento }) => !inativos.has(equipamento)).map(({ equipamento, canaisMesaInformados = [] }) => ({
      equipamento, nome: nomes.get(equipamento), canaisMesaInformados,
    })),
    retornos: retornosDeOuvido.filter(({ medusa }) => !inativos.has(medusa)).map(({ medusa, via, saidaLogicaMesa, portaFisicaMesa }) => ({
      medusa, via, saidaLogicaMesa, portaFisicaMesa,
      situacao: situacaoRetorno({ saidaLogicaMesa, portaFisicaMesa }),
    })),
  };
}

const ENDERECO_IP = /\b(?:\d{1,3}\.){3}\d{1,3}\b(?::\d+)?/g;
const semEndereco = (valor) => String(valor).replace(ENDERECO_IP, "[endereço de rede]");

/** Porta ou saída pelo nome; sem nome, pelo identificador e tipo. */
const rotuloPonto = ({ id, nome, tipo }) => nome ?? (tipo ? `${id} (${tipo})` : id);

/** Leitura da topologia cadastrada com nomes legíveis, sem a configuração de rede. */
export async function consultarTopologiaInstalacao(repositorio) {
  const leitura = await consultarCadastroInstalacao(repositorio);
  if (leitura.estado !== "lido") return leitura;
  const { mesa, equipamentos, conexoesPortas, fontesNoMixer, retornosDeOuvido, pendencias = [], cadastros } = leitura.cadastro;
  const inativos = new Set(cadastros?.equipamentosInativos);
  const porId = new Map([[mesa.id, { ...mesa, nome: `Mesa ${mesa.modelo}` }],
    ...equipamentos.map((item) => [item.id, item])]);
  const nome = (id) => porId.get(id).nome;
  const porta = (equipamento, id) => rotuloPonto(porId.get(equipamento).portas.find((item) => item.id === id));
  const ponta = ({ equipamento, porta: id }) => semEndereco(`${nome(equipamento)} · ${porta(equipamento, id)}`);
  const daMesa = (lista, id) => (id === null ? null : semEndereco(rotuloPonto(lista.find((item) => item.id === id))));

  return {
    estado: "lido",
    mesa: {
      marca: semEndereco(mesa.marca), modelo: semEndereco(mesa.modelo),
      portas: mesa.portas.length, saidasLogicas: mesa.saidasLogicas.length,
    },
    conexoes: conexoesPortas.map(({ extremidadeA, extremidadeB, sentidoSinal }) => {
      const invertida = sentidoSinal === "B_para_A";
      return {
        origem: ponta(invertida ? extremidadeB : extremidadeA),
        destino: ponta(invertida ? extremidadeA : extremidadeB),
        sentido: ["A_para_B", "B_para_A", "bidirecional"].includes(sentidoSinal)
          ? (sentidoSinal === "bidirecional" ? "bidirecional" : "direto") : "desconhecido",
      };
    }),
    fontes: fontesNoMixer.map(({ equipamento, porta: id, canaisMesaInformados = [], entradaFisica }) => ({
      equipamento: semEndereco(nome(equipamento)), porta: id === undefined ? null : semEndereco(porta(equipamento, id)),
      canais: [...canaisMesaInformados], entrada: entradaFisica ?? null, ativo: !inativos.has(equipamento),
    })),
    retornos: retornosDeOuvido.map(({ medusa, via, saidaLogicaMesa, portaFisicaMesa }) => ({
      medusa: semEndereco(nome(medusa)), via, saida: daMesa(mesa.saidasLogicas, saidaLogicaMesa),
      porta: daMesa(mesa.portas, portaFisicaMesa), ativo: !inativos.has(medusa),
    })),
    pendencias: pendencias.map(({ assunto, confirmar }) => ({
      assunto: semEndereco(assunto), confirmar: semEndereco(confirmar),
    })),
  };
}

const FALHAS_ARQUIVO = {
  cadastro_ausente: ["Arquivo de cadastro não encontrado", "Confira SOUNDCRAFT_BANCO ou abra instalar.cmd para criar o primeiro cadastro."],
  arquivo_ilegivel: ["O arquivo de cadastro não pôde ser lido", "Confira SOUNDCRAFT_BANCO e a permissão do arquivo."],
  json_invalido: ["O arquivo de cadastro não contém JSON válido", "Confira SOUNDCRAFT_BANCO e o conteúdo do arquivo."],
};

/**
 * Texto para a pessoa quando a falha vem do arquivo de cadastro. O código do resultado precisa conferir com o
 * repositório, porque outros arquivos usam os mesmos códigos. Com `diagnosticar`, para quem só consulta o
 * cadastro, uma falha genérica de leitura também é explicada.
 */
export function explicarFalhaCadastro(resultado, repositorio, local, { diagnosticar = false } = {}) {
  const { estado, motivo } = resultado ?? {};
  const codigo = estado === "recusado" ? motivo : estado;
  if (typeof codigo !== "string") return undefined;
  const direto = Object.hasOwn(FALHAS_ARQUIVO, codigo);
  if (!direto && !(diagnosticar && codigo.startsWith("falha"))) return undefined;
  const falha = repositorio.lerSincrono().estado;
  if (!Object.hasOwn(FALHAS_ARQUIVO, falha) || (direto && falha !== codigo)) return undefined;
  const [problema, orientacao] = FALHAS_ARQUIVO[falha];
  return `${problema}: ${local}. ${orientacao}`;
}

function editarCadastro(repositorio, editar) {
  return repositorio.atualizar((cadastro) => {
    const campoInicial = campoInvalidoCadastroInstalacao(cadastro);
    if (campoInicial !== null) return { resultado: { estado: "cadastro_invalido", campo: campoInicial } };
    const resultado = editar(cadastro);
    if (resultado.estado !== "atualizado") return { resultado };
    const campo = campoInvalidoCadastroInstalacao(cadastro);
    if (campo !== null) return { resultado: { estado: "cadastro_invalido", campo } };
    return { cadastro, resultado };
  });
}

export function atualizarPortaInstalacao(repositorio, { equipamento, porta, nome, tipo }) {
  const campos = Object.fromEntries(Object.entries({ nome, tipo }).filter(([, valor]) => valor !== undefined));
  const valores = Object.values(campos);
  if (!valores.length || valores.some((valor) => typeof valor !== "string" || !valor.trim())) {
    return { estado: "alteracao_invalida" };
  }
  return editarCadastro(repositorio, (cadastro) => {
    const dono = equipamento === cadastro.mesa.id ? cadastro.mesa
      : cadastro.equipamentos.find(({ id }) => id === equipamento);
    const item = dono?.portas?.find(({ id }) => id === porta);
    if (!item) return { estado: "nao_encontrado" };
    Object.assign(item, campos);
    return { estado: "atualizado", porta: item };
  });
}

export function atualizarCanaisFonteInstalacao(repositorio, { equipamento, canais }) {
  if (!Array.isArray(canais)) return { estado: "alteracao_invalida" };
  const canaisMesaInformados = Array.from(canais, (canal) =>
    typeof canal === "string" && /^[1-9]\d*(?![\s\S])/u.test(canal) ? Number(canal) : NaN);
  return editarCadastro(repositorio, (cadastro) => {
    const fontes = cadastro.fontesNoMixer.filter((fonte) => fonte.equipamento === equipamento);
    if (!fontes.length) return { estado: "nao_encontrado" };
    if (fontes.length > 1) return { estado: "fonte_ambigua" };
    const [fonte] = fontes;
    if (JSON.stringify(fonte.canaisMesaInformados) !== JSON.stringify(canaisMesaInformados)) {
      cadastro.revisaoVinculos = proximaRevisaoVinculos(cadastro.revisaoVinculos);
    }
    fonte.canaisMesaInformados = canaisMesaInformados;
    return { estado: "atualizado", fonte };
  });
}

export function atualizarMapeamentoRetornoInstalacao(repositorio, {
  medusa, via, "saida-logica": saida, "porta-fisica": porta,
  "limpar-saida-logica": limparSaida, "limpar-porta-fisica": limparPorta,
}) {
  const ids = [saida, porta].filter((id) => id !== undefined);
  const flags = [limparSaida, limparPorta].filter((flag) => flag !== undefined);
  if (ids.some((id) => typeof id !== "string" || !id.trim()) || flags.some((flag) => typeof flag !== "boolean")
    || (limparSaida && saida !== undefined) || (limparPorta && porta !== undefined)
    || (!limparSaida && !limparPorta && saida === undefined && porta === undefined)) {
    return { estado: "alteracao_invalida" };
  }
  return editarCadastro(repositorio, (cadastro) => {
    const retorno = localizarRetornoCadastrado(cadastro, { medusa, via });
    if (!retorno) return { estado: "nao_encontrado" };
    if (limparSaida || saida !== undefined) retorno.saidaLogicaMesa = limparSaida ? null : saida;
    if (limparPorta || porta !== undefined) retorno.portaFisicaMesa = limparPorta ? null : porta;
    return { estado: "atualizado", retorno };
  });
}
