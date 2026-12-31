/** O que falta para escutar, conferido antes de iniciar. Só lê cadastros e a lista de dispositivos. */
import { useConsulta, useOperacoes } from "./contexto.js";
import { limpar } from "./desfechos.js";
import { emPalavras, nomeDoCampo, VIAS } from "./escuta-texto.js";

const MESA_SIMULADA = "A mesa cadastrada é a simulada, neste computador; a escuta só aceita a mesa real.";

/** A linha da mesa na tela inicial: só o cadastro, sem afirmar conexão. */
export function situacaoDaMesa(conexoes) {
  if (!Array.isArray(conexoes)) return { texto: "desconhecido" };
  const aviso = (texto) => ({ funcao: "aviso", texto: `AVISO: ${texto}` });
  if (!conexoes.length) return aviso("nenhuma mesa cadastrada");
  const comEndereco = conexoes.filter(({ conexao }) => conexao);
  if (!comEndereco.length) return aviso("falta o endereço");
  if (comEndereco.length > 1) return aviso(`${comEndereco.length} mesas com endereço`);
  const [{ simulada, conexao }] = comEndereco;
  const endereco = limpar(conexao.endereco);
  return simulada ? aviso(`simulada, neste computador (${endereco})`) : { texto: `endereço ${endereco} (não testado)` };
}

function faltasDaMesa(conexoes) {
  const comEndereco = conexoes.filter(({ conexao }) => conexao);
  if (!conexoes.length) return ["Nenhuma mesa cadastrada."];
  if (!comEndereco.length) return ["Falta o endereço da mesa."];
  if (comEndereco.length > 1) return ["Há mais de uma mesa com endereço; deixe só a que será usada."];
  return comEndereco[0].simulada ? [MESA_SIMULADA] : [];
}

function faltasDoServico({ faltam, invalidos = [], credencialJev }, cadastro) {
  const semCofre = credencialJev === "indisponivel";
  const campos = [...new Set([...faltam.escutar, ...(cadastro ? faltam.cadastrar : [])])]
    .filter((campo) => !(semCofre && campo === "credencialJev"));
  return [...(semCofre ? ["O cofre do Windows não respondeu."] : []),
    ...campos.map((campo) => (campo === "credencialJev" ? "Falta guardar a chave do Jev." : `Falta preencher no serviço de voz: ${nomeDoCampo(campo)}.`)),
    ...invalidos.map((campo) => `Valor inválido no serviço de voz: ${nomeDoCampo(campo)}.`)];
}

function faltasDosMicrofones({ vinculos, entradaUsbMesa }, administrativas, nomes) {
  if (entradaUsbMesa || administrativas?.entradas?.length || vinculos.some(({ situacao }) => situacao === "disponivel")) return [];
  // Sem saber das entradas administrativas, a falta de vínculo não prova que não há microfone.
  if (!vinculos.length) return administrativas ? ["Nenhum microfone definido."] : [];
  return vinculos.map(({ pessoa, situacao }) =>
    `Microfone de ${nomes.get(pessoa) ?? pessoa}: ${emPalavras(VIAS, `entrada_computador_${situacao}`)}.`);
}

/** `lidas` são as respostas que chegaram; a que falta ou falhou não vira impedimento. */
export function conferirEscuta({ configuracoes, entradas, administrativas, cadastro = false, nomes = new Map() }) {
  const nasConfiguracoes = configuracoes
    ? [...faltasDaMesa(configuracoes.conexoes), ...faltasDoServico(configuracoes.servico, cadastro)] : [];
  const nosMicrofones = entradas ? faltasDosMicrofones(entradas, administrativas, nomes) : [];
  return { nasConfiguracoes, nosMicrofones, completa: Boolean(configuracoes && entradas) };
}

const lida = (resposta) => (resposta?.estado === "lido" ? resposta : undefined);

/** Confere só com a escuta parada. Devolve as linhas para o painel e onde corrigir. */
export function useConferencia({ parada, cadastro, nomes }) {
  const { operacao } = useOperacoes();
  const id = (nome) => (parada && operacao(nome) ? nome : undefined);
  const configuracoes = useConsulta(id("instalacao_configuracoes_consultar"), {}).resposta;
  const entradas = useConsulta(id("entrada_computador_consultar"), {}).resposta;
  const administrativas = useConsulta(id("entrada_administrativa_consultar"), {}).resposta;
  const { nasConfiguracoes, nosMicrofones, completa } = conferirEscuta({
    configuracoes: lida(configuracoes)?.configuracoes, entradas: lida(entradas), administrativas: lida(administrativas), cadastro, nomes,
  });
  const faltas = [...nasConfiguracoes, ...nosMicrofones];
  const procurando = parada && Boolean(operacao("entrada_computador_consultar")) && !entradas;
  const linhas = [...(faltas.length ? ["Antes de escutar, resolva:", ...faltas.map((falta) => `  ${falta}`)] : []),
    ...(procurando ? ["Conferindo os microfones…"] : completa && !faltas.length
      ? ["Tudo pronto para escutar. A mesa só é testada ao iniciar."] : [])];
  return { linhas: parada ? linhas : [], impede: faltas.length > 0,
    nasConfiguracoes: nasConfiguracoes.length > 0, nosMicrofones: nosMicrofones.length > 0 };
}
