/** O que falta para escutar, conferido antes de iniciar. Só lê cadastros e a lista de dispositivos. */
import { useConsulta, useOperacoes } from "./contexto.js";
import { limpar } from "./desfechos.js";
import { emPalavras, nomeDoCampo, VIAS } from "./escuta-texto.js";

const PORTA_DO_SIMULADOR = "8080";

/** A mesa que a escuta usaria, quando é a deste computador: só serve ao ensaio. */
function mesaDoEnsaio(conexoes = []) {
  const comEndereco = conexoes.filter(({ conexao }) => conexao);
  return comEndereco.length === 1 && comEndereco[0].simulada ? comEndereco[0] : undefined;
}
const portaDoEnsaio = ({ conexao }) => /^127\.0\.0\.1:(\d+)$/.exec(conexao.endereco)?.[1];

function linhasDoEnsaio(porta) {
  return ["Mesa simulada, neste computador: é um ensaio, e nenhum som real muda.",
    ...(porta ? [`  Ligue o simulador em outro terminal: npm run mesa-simulada${porta === PORTA_DO_SIMULADOR ? "" : ` -- --porta ${porta}`}`] : []),
    "  Para a mesa real, troque o endereço em Configurações da instalação."];
}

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

export function faltasDaMesa(conexoes) {
  const comEndereco = conexoes.filter(({ conexao }) => conexao);
  if (!conexoes.length) return ["Nenhuma mesa cadastrada."];
  if (!comEndereco.length) return ["Falta o endereço da mesa."];
  if (comEndereco.length > 1) return ["Há mais de uma mesa com endereço; deixe só a que será usada."];
  return comEndereco[0].simulada && !portaDoEnsaio(comEndereco[0])
    ? ["O ensaio pede o endereço 127.0.0.1 com a porta do simulador, como 127.0.0.1:8080."] : [];
}

function faltasDoServico({ faltam, invalidos = [], credencialJev }, cadastro) {
  const semCofre = credencialJev === "indisponivel";
  const campos = [...new Set([...faltam.escutar, ...(cadastro ? faltam.cadastrar : [])])]
    .filter((campo) => !(semCofre && campo === "credencialJev"));
  return [...(semCofre ? ["O cofre do Windows não respondeu."] : []),
    ...campos.map((campo) => (campo === "credencialJev" ? "Falta guardar a chave do Jev." : `Falta preencher no serviço de voz: ${nomeDoCampo(campo)}.`)),
    ...invalidos.map((campo) => `Valor inválido no serviço de voz: ${nomeDoCampo(campo)}.`)];
}

/** `verificado` é falso quando não dá para afirmar nem que há microfone, nem que falta. */
function conferirMicrofones({ vinculos, entradaUsbMesa }, administrativas, nomes) {
  // A escuta pula o vínculo de pessoa inativa.
  const ativos = vinculos.filter(({ pessoaAtiva }) => pessoaAtiva !== false);
  if (entradaUsbMesa || administrativas?.entradas?.length || ativos.some(({ situacao }) => situacao === "disponivel")) {
    return { faltas: [], verificado: true };
  }
  if (!administrativas || ativos.some(({ situacao }) => situacao === "nao_verificado")) return { faltas: [], verificado: false };
  if (!ativos.length) return { faltas: ["Nenhum microfone definido."], verificado: true };
  return { verificado: true, faltas: ativos.map(({ pessoa, situacao }) =>
    `Microfone de ${nomes.get(pessoa) ?? pessoa}: ${emPalavras(VIAS, Object.hasOwn(VIAS, situacao) ? situacao : `entrada_computador_${situacao}`)}.`) };
}

/** `lidas` são as respostas que chegaram; a que falta ou falhou não vira impedimento. */
export function conferirEscuta({ configuracoes, entradas, administrativas, cadastro = false, nomes = new Map() }) {
  const ensaio = mesaDoEnsaio(configuracoes?.conexoes);
  const nasConfiguracoes = configuracoes
    ? [...faltasDaMesa(configuracoes.conexoes), ...faltasDoServico(configuracoes.servico, cadastro && !ensaio)] : [];
  const { faltas: nosMicrofones, verificado } = entradas ? conferirMicrofones(entradas, administrativas, nomes) : { faltas: [], verificado: false };
  return { nasConfiguracoes, nosMicrofones, verificado, completa: Boolean(configuracoes) && verificado,
    ...(ensaio && { ensaio: linhasDoEnsaio(portaDoEnsaio(ensaio)) }) };
}

const lida = (resposta) => (resposta?.estado === "lido" ? resposta : undefined);

/** Confere só com a escuta parada. Devolve as linhas para o painel e onde corrigir. */
export function useConferencia({ parada, cadastro, nomes }) {
  const { operacao } = useOperacoes();
  const id = (nome) => (parada && operacao(nome) ? nome : undefined);
  const configuracoes = useConsulta(id("instalacao_configuracoes_consultar"), {}).resposta;
  const entradas = useConsulta(id("entrada_computador_consultar"), {}).resposta;
  const administrativas = useConsulta(id("entrada_administrativa_consultar"), {}).resposta;
  const { nasConfiguracoes, nosMicrofones, verificado, completa, ensaio } = conferirEscuta({
    configuracoes: lida(configuracoes)?.configuracoes, entradas: lida(entradas), administrativas: lida(administrativas), cadastro, nomes,
  });
  const faltas = [...nasConfiguracoes, ...nosMicrofones];
  const pendente = (nome, resposta) => parada && Boolean(operacao(nome)) && !resposta;
  const procurando = pendente("entrada_computador_consultar", entradas) || pendente("entrada_administrativa_consultar", administrativas);
  const pendencias = parada && faltas.length ? [ensaio ? "Antes de ensaiar, resolva:" : "Antes de escutar, resolva:", ...faltas.map((falta) => `  ${falta}`)] : [];
  const linhas = [...(ensaio ?? []), ...pendencias,
    ...(procurando ? ["Conferindo os microfones…"]
      : lida(entradas) && !verificado ? ["Os microfones não foram verificados; a escuta confere ao iniciar."]
        : completa && !faltas.length ? [`Tudo pronto para ${ensaio ? "ensaiar" : "escutar"}. A mesa só é testada ao iniciar.`] : [])];
  return { linhas: parada ? linhas : [], pendencias, ensaio: Boolean(parada && ensaio),
    nasConfiguracoes: nasConfiguracoes.length > 0 || Boolean(ensaio), nosMicrofones: nosMicrofones.length > 0 };
}
