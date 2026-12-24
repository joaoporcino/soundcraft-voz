import { ID_PAPEL_ADMINISTRADOR, PAPEL_ADMINISTRADOR } from '../../dominio/acesso/perfis.js';
import { ALVO_HISTORICO, CONSULTAR_HISTORICO } from "../../dominio/analise/registro-operacional.js";
import { GRUPOS_MUTE, permissoesDeControle } from "../../dominio/mesa/controle-mesa.js";
import { FONTES_MATRIZ } from "../../dominio/mesa/controle-mesa-saidas.js";
import { PERMISSOES_PROCESSAMENTO } from "../../dominio/mesa/processamento-canal.js";
import { RESTAURAR_ENVIO_PILOTO } from "../../dominio/mesa/restauracao-retorno.js";
import { criarCatalogoGestaoCadastros } from './catalogo-gestao-cadastros.js';

/**
 * Perfis iniciais da ACL (PU-05), oferecidos pelo instalador. As concessões da ACL casam o escopo por
 * igualdade, então cada perfil é materializado alvo a alvo. A hierarquia é por herança: cada perfil
 * recebe o que os inferiores podem, mais o que é seu.
 *
 * - músico: volume e mute somente do seu auxiliar (alvos informados por músico);
 * - dirigente: herda do músico e acrescenta volume e mute de todos os auxiliares e a gestão de
 *   eventos, pessoas e equipamentos;
 * - administrador (o operador de som): herda do dirigente e acrescenta volume, mute, processamentos e controles
 *   de canal, envio, efeito e grupo de mute, e toda a gestão.
 */
export { PAPEL_ADMINISTRADOR };
export const PAPEL_DIRIGENTE = Object.freeze({ id: 'dirigente', codigo: 'dirigente', nome: 'Dirigente' });

const OPERACOES_ENVIO = Object.freeze(['mute_envio_mesa', 'nivel_envio_mesa']);
const OPERACOES_CANAL = Object.freeze(['mute_canal_mesa', 'nivel_canal_mesa']);
const EFEITOS = Object.freeze(['fx-1', 'fx-2', 'fx-3', 'fx-4']);
const MIXAGENS = Object.freeze(['principal', ...Array.from({ length: 10 }, (_, i) => `aux-${i + 1}`)]);
const GRUPOS_DIRIGENTE = Object.freeze(['evento', 'pessoa', 'equipamento']);

function texto(valor) {
  return typeof valor === 'string' && valor.trim() !== '';
}

function lista(valor, nome) {
  if (!Array.isArray(valor)) throw new TypeError(`${nome} deve ser uma lista`);
  return valor;
}

function alvoEnvio(alvo) {
  if (!alvo || !texto(alvo.mesa) || !texto(alvo.canal) || !texto(alvo.saida)) throw new TypeError('alvo de envio inválido');
  return { mesa: alvo.mesa, canal: alvo.canal, saida: alvo.saida };
}

function alvoCanal(alvo) {
  if (!alvo || !texto(alvo.mesa) || !texto(alvo.canal)) throw new TypeError('alvo de canal inválido');
  return { mesa: alvo.mesa, canal: alvo.canal };
}

function permissoesGestao(grupos) {
  const catalogo = criarCatalogoGestaoCadastros();
  return catalogo
    .filter((operacao) => {
      const [grupo] = operacao.exposicao.cli.caminho;
      return grupo !== "acl" && (grupos === null || grupos.includes(grupo));
    })
    .map((operacao) => ({ permissao: `gestao_${operacao.id}`, escopo: { cadastro: operacao.exposicao.cli.caminho[0] } }));
}

/**
 * Concessões iniciais de um evento (contexto).
 * @param {{contexto: string, envios: object[], canais: object[], retornosDosMusicos?: {papel: string, alvos: object[]}[]}} dados
 *   `envios`: todos os alvos de envio (mesa, canal, saída); `canais`: os canais (mesa, canal);
 *   `retornosDosMusicos`: o papel de cada músico e os alvos de envio do seu auxiliar.
 *   `mesas`: mesas sem canal informado, que recebem só o que se concede por mesa.
 */
export function concessoesIniciais({ contexto, envios, canais, mesas = [], retornosDosMusicos = [] }) {
  if (!texto(contexto)) throw new TypeError('contexto deve ser informado');
  const todosEnvios = lista(envios, 'envios').map(alvoEnvio);
  const todosCanais = lista(canais, 'canais').map(alvoCanal);
  // Efeitos não têm canal nem saída: o alvo é materializado por mesa citada.
  const todasMesas = [...new Set([...lista(mesas, 'mesas'), ...[...todosCanais, ...todosEnvios].map(({ mesa }) => mesa)])];
  const porEfeito = (alvo) => EFEITOS.map((efeito) => ({ ...alvo, efeito }));
  const regras = [];
  const conceder = (papel, permissao, escopo) => regras.push({ papel, permissao, contexto, escopo });

  const doDirigente = [
    ...todosEnvios.flatMap((alvo) => OPERACOES_ENVIO.map((permissao) => ({ permissao, escopo: alvo }))),
    ...permissoesGestao(GRUPOS_DIRIGENTE),
  ];
  const doAdministrador = [
    ...doDirigente,
    ...todosCanais.flatMap((alvo) => [...OPERACOES_CANAL, ...PERMISSOES_PROCESSAMENTO, ...permissoesDeControle('canal')]
      .map((permissao) => ({ permissao, escopo: alvo }))),
    ...todosEnvios.flatMap((alvo) => permissoesDeControle('envio').map((permissao) => ({ permissao, escopo: alvo }))),
    ...todosCanais.flatMap(porEfeito)
      .flatMap((alvo) => permissoesDeControle('envio_fx').map((permissao) => ({ permissao, escopo: alvo }))),
    ...todasMesas.flatMap((mesa) => porEfeito({ mesa }))
      .flatMap((alvo) => permissoesDeControle('efeito').map((permissao) => ({ permissao, escopo: alvo }))),
    ...todasMesas.flatMap((mesa) => GRUPOS_MUTE.map((grupo) => ({ mesa, grupo })))
      .flatMap((alvo) => permissoesDeControle('grupo').map((permissao) => ({ permissao, escopo: alvo }))),
    ...todasMesas.flatMap((mesa) => MIXAGENS.map((destino) => ({ mesa, destino })))
      .flatMap((alvo) => permissoesDeControle('mixagem').map((permissao) => ({ permissao, escopo: alvo }))),
    ...todasMesas.flatMap((mesa) => MIXAGENS.slice(1).map((saida) => ({ mesa, saida })))
      .flatMap((alvo) => [
        ...permissoesDeControle('saida_matriz').map((permissao) => ({ permissao, escopo: alvo })),
        ...FONTES_MATRIZ.flatMap((fonte) => permissoesDeControle('envio_matriz')
          .map((permissao) => ({ permissao, escopo: { ...alvo, fonte } }))),
      ]),
    ...todasMesas.flatMap((mesa) => permissoesDeControle('mesa').map((permissao) => ({ permissao, escopo: { mesa } }))),
    ...permissoesGestao(null),
    { permissao: CONSULTAR_HISTORICO, escopo: ALVO_HISTORICO },
    ...todosEnvios.map((alvo) => ({ permissao: RESTAURAR_ENVIO_PILOTO, escopo: alvo })),
  ];
  for (const { permissao, escopo } of doDirigente) conceder(PAPEL_DIRIGENTE.id, permissao, escopo);
  for (const { permissao, escopo } of doAdministrador) conceder(PAPEL_ADMINISTRADOR.id, permissao, escopo);

  for (const musico of lista(retornosDosMusicos, 'retornosDosMusicos')) {
    if (!musico || !texto(musico.papel)) throw new TypeError('papel do músico deve ser informado');
    for (const alvo of lista(musico.alvos, 'alvos do músico').map(alvoEnvio)) {
      for (const permissao of OPERACOES_ENVIO) conceder(musico.papel, permissao, alvo);
    }
  }
  return regras;
}

/**
 * Semeia os papéis administrador e dirigente (se ausentes) e as concessões iniciais no banco local.
 * Os papéis dos músicos precisam existir. `somente` restringe a semeadura aos papéis informados.
 * Devolve quantas concessões novas foram gravadas.
 */
export function semearPerfisIniciais({ banco, somente, ...dados }) {
  if (!banco?.acesso || !banco?.pessoas) throw new TypeError('banco local deve ser fornecido');
  const escolhido = (id) => somente === undefined || somente.includes(id);
  const regras = concessoesIniciais(dados).filter(({ papel }) => escolhido(papel));
  for (const papel of [PAPEL_ADMINISTRADOR, PAPEL_DIRIGENTE].filter(({ id }) => escolhido(id))) {
    if (banco.pessoas.consultarPapel(papel.id) === undefined) banco.pessoas.cadastrarPapel({ ...papel });
  }
  // Uma consulta por papel: cada uma abre o documento, e há milhares de regras.
  for (const papel of new Set(regras.map((regra) => regra.papel))) {
    if (banco.pessoas.consultarPapel(papel) === undefined) throw new ReferenceError(`papel não cadastrado: ${papel}`);
  }
  return banco.acesso.concederLote(regras);
}

/** Só as concessões do administrador: os alvos de mesa não são conhecidos aqui e saem do perfil em memória. */
export function semearPerfilAdministrador(banco, evento) {
  return semearPerfisIniciais({
    banco, contexto: evento, envios: [], canais: [], somente: [ID_PAPEL_ADMINISTRADOR],
  });
}

/** Chamado apenas pela composição local do instalador após validar a identidade de recuperação. */
export function recuperarAdministradorDoEvento({ banco, evento, pessoa }) {
  if (!texto(evento) || !texto(pessoa)) throw new TypeError("evento e pessoa devem ser informados");
  if (!banco.pessoas.consultarPapel(ID_PAPEL_ADMINISTRADOR)) {
    banco.pessoas.cadastrarPapel({ ...PAPEL_ADMINISTRADOR });
  }
  return banco.eventos.restaurarPapelOperador(evento, pessoa, ID_PAPEL_ADMINISTRADOR);
}
