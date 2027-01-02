import { criarPessoa } from "../pessoas/pessoa.js";
import { lerConectorGravado } from "../equipamentos/porta-embutida.js";
import { cadastrosLocaisInvalidos } from "./cadastros-locais.js";
import { SENTIDOS_SINAL } from "./conexao-portas.js";
import { canalMesaValido, entradaFisicaValida } from "./vinculo-entrada.js";
import { auxiliaresValidos } from "./vinculo-retorno.js";

const objeto = (valor) => valor !== null && typeof valor === "object" && !Array.isArray(valor);
const texto = (valor) => typeof valor === "string" && valor.trim().length > 0;
const positivo = (valor) => Number.isSafeInteger(valor) && valor > 0;

function indexarPorId(lista) {
  if (!Array.isArray(lista)) return null;
  const itens = new Map();
  for (const item of lista) {
    if (!objeto(item) || !texto(item.id) || itens.has(item.id)) return null;
    itens.set(item.id, item);
  }
  return itens;
}

function indexarEquipamentos(mesa, equipamentos) {
  const itens = indexarPorId([mesa, ...equipamentos]);
  if (!itens) return null;
  const indice = new Map();
  for (const equipamento of itens.values()) {
    if (!texto(equipamento.tipo) || (equipamento !== mesa && !texto(equipamento.nome))) return null;
    const portas = indexarPorId(equipamento.portas === undefined ? [] : equipamento.portas);
    if (!portas) return null;
    try {
      for (const porta of portas.values()) {
        if (Object.hasOwn(porta, "conector")) lerConectorGravado(porta.conector);
      }
    } catch { return null; }
    const vias = new Set();
    if (equipamento.vias !== undefined) {
      if (!Array.isArray(equipamento.vias)) return null;
      for (const via of equipamento.vias) {
        if (!objeto(via) || !positivo(via.numero) || vias.has(via.numero)) return null;
        const legado = Object.hasOwn(via, "pontoPalco") || Object.hasOwn(via, "pontoLadoMesa");
        const neutro = Object.hasOwn(via, "extremidadeA") || Object.hasOwn(via, "extremidadeB");
        if (legado === neutro) return null;
        const a = legado ? via.pontoPalco : via.extremidadeA;
        const b = legado ? via.pontoLadoMesa : via.extremidadeB;
        if (!texto(a) || !texto(b) || !portas.has(a) || !portas.has(b) || a === b) return null;
        vias.add(via.numero);
      }
    }
    indice.set(equipamento.id, { tipo: equipamento.tipo, portas, vias });
  }
  return indice;
}

function localizarPorta(extremidade, equipamentos) {
  if (!objeto(extremidade) || !equipamentos.get(extremidade.equipamento)?.portas.has(extremidade.porta)) {
    return null;
  }
  return JSON.stringify([extremidade.equipamento, extremidade.porta]);
}

function conexaoInvalida(conexoes, equipamentos) {
  if (!Array.isArray(conexoes)) return "conexoesPortas";
  const pares = new Set();
  for (const [i, conexao] of conexoes.entries()) {
    if (!objeto(conexao)) return `conexoesPortas[${i}]`;
    const a = localizarPorta(conexao.extremidadeA, equipamentos);
    if (a === null) return `conexoesPortas[${i}].extremidadeA`;
    const b = localizarPorta(conexao.extremidadeB, equipamentos);
    if (b === null || b === a) return `conexoesPortas[${i}].extremidadeB`;
    const par = JSON.stringify([a, b].sort());
    if (pares.has(par)) return `conexoesPortas[${i}]`;
    pares.add(par);
    if (conexao.sentidoSinal !== undefined
      && !SENTIDOS_SINAL.includes(conexao.sentidoSinal)) {
      return `conexoesPortas[${i}].sentidoSinal`;
    }
  }
  return null;
}

function fonteInvalida(fontes, equipamentos) {
  if (!Array.isArray(fontes)) return "fontesNoMixer";
  const portas = new Set();
  const entradas = new Set();
  for (const [i, fonte] of fontes.entries()) {
    const campo = `fontesNoMixer[${i}]`;
    if (!objeto(fonte) || !equipamentos.has(fonte.equipamento)) return campo;
    const { porta, entradaFisica, canaisMesaInformados: canais } = fonte;
    if (porta !== undefined) {
      const par = JSON.stringify([fonte.equipamento, porta]);
      if (!equipamentos.get(fonte.equipamento).portas.has(porta) || portas.has(par)) return `${campo}.porta`;
      portas.add(par);
    }
    if (entradaFisica !== undefined) {
      if (!entradaFisicaValida(entradaFisica) || entradas.has(entradaFisica)) return `${campo}.entradaFisica`;
      entradas.add(entradaFisica);
    }
    if (canais === undefined && entradaFisica !== undefined) continue;
    // Itens do levantamento, sem porta nem entrada, seguem aceitando qualquer canal positivo.
    const canalValido = porta === undefined && entradaFisica === undefined ? positivo : canalMesaValido;
    if (!Array.isArray(canais) || !canais.length || ![...canais].every(canalValido)
      || new Set(canais).size !== canais.length) return `${campo}.canaisMesaInformados`;
  }
  return null;
}

function retornoInvalido(retornos, equipamentos, portasMesa, saidasLogicas) {
  if (!Array.isArray(retornos)) return "retornosDeOuvido";
  const pares = new Set();
  for (const [i, retorno] of retornos.entries()) {
    const campo = `retornosDeOuvido[${i}]`;
    if (!objeto(retorno) || !equipamentos.get(retorno.medusa)?.vias.has(retorno.via)) return campo;
    const par = JSON.stringify([retorno.medusa, retorno.via]);
    if (pares.has(par)) return campo;
    pares.add(par);
    if (retorno.saidaLogicaMesa !== null && !saidasLogicas.has(retorno.saidaLogicaMesa)) {
      return `${campo}.saidaLogicaMesa`;
    }
    if (retorno.portaFisicaMesa !== null && !portasMesa.has(retorno.portaFisicaMesa)) {
      return `${campo}.portaFisicaMesa`;
    }
  }
  return null;
}

export function localizarRetornoCadastrado(cadastro, { medusa, via }) {
  return cadastro.retornosDeOuvido.find((retorno) => retorno.medusa === medusa && retorno.via === via);
}

export function retornoEmUso(cadastro, escolha, outrasEscolhas) {
  const retorno = localizarRetornoCadastrado(cadastro, escolha);
  return outrasEscolhas.some((outra) => {
    if (outra.musico === escolha.musico) return false;
    if (outra.medusa === escolha.medusa && outra.via === escolha.via) return true;
    return retorno.saidaLogicaMesa !== null
      && localizarRetornoCadastrado(cadastro, outra)?.saidaLogicaMesa === retorno.saidaLogicaMesa;
  });
}

function escolhaInvalida(cadastro) {
  const musicos = indexarPorId(cadastro.musicos === undefined ? [] : cadastro.musicos);
  if (!musicos) return "musicos";
  try {
    for (const musico of musicos.values()) criarPessoa(musico);
  } catch {
    return "musicos";
  }
  const escolhas = cadastro.escolhasRetorno === undefined ? [] : cadastro.escolhasRetorno;
  if (!Array.isArray(escolhas)) return "escolhasRetorno";
  const fontes = new Set(cadastro.fontesNoMixer.map(({ equipamento }) => equipamento));
  const pessoas = new Set();
  for (const [i, escolha] of escolhas.entries()) {
    if (!objeto(escolha) || !musicos.has(escolha.musico) || pessoas.has(escolha.musico)
      || !fontes.has(escolha.equipamento) || !localizarRetornoCadastrado(cadastro, escolha)) {
      return `escolhasRetorno[${i}]`;
    }
    pessoas.add(escolha.musico);
  }
  const conflito = escolhas.findIndex((escolha) => retornoEmUso(cadastro, escolha, escolhas));
  return conflito < 0 ? null : `escolhasRetorno[${conflito}]`;
}

/** Coleção ausente em arquivo anterior. */
function retornoNoMixerInvalido(retornos = [], equipamentos) {
  if (!Array.isArray(retornos)) return "retornosNoMixer";
  const vinculados = new Set();
  for (const [i, retorno] of retornos.entries()) {
    const campo = `retornosNoMixer[${i}]`;
    if (!objeto(retorno) || !equipamentos.has(retorno.equipamento) || vinculados.has(retorno.equipamento)) return campo;
    vinculados.add(retorno.equipamento);
    if (!auxiliaresValidos(retorno.auxiliares)) return `${campo}.auxiliares`;
  }
  return null;
}

export function campoInvalidoCadastroInstalacao(cadastro) {
  if (!objeto(cadastro)) return "$";
  if (cadastro.formato !== "soundcraft.cadastro_instalacao.v1") return "formato";
  if (cadastro.estado !== "levantamento") return "estado";
  const { mesa, equipamentos } = cadastro;
  if (!objeto(mesa) || ![mesa.id, mesa.tipo, mesa.marca, mesa.modelo].every(texto)) return "mesa";
  const portasMesa = indexarPorId(mesa.portas);
  if (!portasMesa || [...portasMesa.values()].some((porta) => !texto(porta.tipo))) return "mesa.portas";
  const saidasLogicas = indexarPorId(mesa.saidasLogicas);
  if (!saidasLogicas || [...saidasLogicas.values()].some((saida) => !texto(saida.tipo))) return "mesa.saidasLogicas";
  if (!Array.isArray(equipamentos)) return "equipamentos";
  const indice = indexarEquipamentos(mesa, equipamentos);
  if (!indice) return "equipamentos";
  if (cadastro.referencias !== undefined && !objeto(cadastro.referencias)) return "referencias";
  if (cadastro.pendencias !== undefined && (!Array.isArray(cadastro.pendencias)
    || ![...cadastro.pendencias].every((p) => objeto(p) && texto(p.assunto) && texto(p.confirmar)))) return "pendencias";

  if (cadastro.revisaoVinculos !== undefined
    && (!Number.isSafeInteger(cadastro.revisaoVinculos) || cadastro.revisaoVinculos < 0)) return "revisaoVinculos";

  return conexaoInvalida(cadastro.conexoesPortas, indice)
    ?? fonteInvalida(cadastro.fontesNoMixer, indice)
    ?? retornoInvalido(cadastro.retornosDeOuvido, indice, portasMesa, saidasLogicas)
    ?? escolhaInvalida(cadastro)
    ?? retornoNoMixerInvalido(cadastro.retornosNoMixer, indice)
    ?? (cadastrosLocaisInvalidos(cadastro.cadastros, indice) ? "cadastros" : null);
}

/**
 * Documento de uma instalação nova: só a mesa do piloto e a primeira entrada, sem endereço, equipamento, pessoa ou
 * ligação presumidos. É a mesma mesa que o passo de conexão cadastra quando não há mesa ativa.
 */
export const criarDocumentoInicial = () => ({
  formato: "soundcraft.cadastro_instalacao.v1", estado: "levantamento",
  mesa: {
    id: "mesa-ui24r", tipo: "mesa_digital", marca: "Soundcraft", modelo: "Ui24R",
    portas: [{ id: "INPUT1", tipo: "entrada" }], saidasLogicas: [],
  },
  equipamentos: [], conexoesPortas: [], fontesNoMixer: [], retornosDeOuvido: [],
});
