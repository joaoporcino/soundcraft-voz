import { ID_PAPEL_ADMINISTRADOR, PAPEL_ADMINISTRADOR } from '../../dominio/acesso/perfis.js';
import { PERMISSOES_ENVIO, regrasGeraisIniciais } from '../../dominio/acesso/acl-inicial.js';
import { TODOS_OS_EVENTOS } from '../../dominio/acesso/alcances.js';

export { PAPEL_ADMINISTRADOR };
export const PAPEL_DIRIGENTE = Object.freeze({ id: 'dirigente', codigo: 'dirigente', nome: 'Dirigente' });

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

export function concessoesIniciais({ contexto, envios, canais, mesas = [], retornosDosMusicos = [] }) {
  if (!texto(contexto)) throw new TypeError('contexto deve ser informado');
  lista(envios, 'envios').forEach(alvoEnvio);
  lista(canais, 'canais').forEach(alvoCanal);
  lista(mesas, 'mesas');
  const regras = regrasGeraisIniciais();
  for (const musico of lista(retornosDosMusicos, 'retornosDosMusicos')) {
    if (!musico || !texto(musico.papel)) throw new TypeError('papel do músico deve ser informado');
    for (const alvo of lista(musico.alvos, 'alvos do músico').map(alvoEnvio)) {
      for (const permissao of PERMISSOES_ENVIO) regras.push({ papel: musico.papel, permissao, contexto, escopo: alvo });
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
  const regras = concessoesIniciais(dados).filter(({ papel, contexto }) => contexto !== TODOS_OS_EVENTOS && escolhido(papel));
  for (const papel of [PAPEL_ADMINISTRADOR, PAPEL_DIRIGENTE].filter(({ id }) => escolhido(id))) {
    if (banco.pessoas.consultarPapel(papel.id) === undefined) banco.pessoas.cadastrarPapel({ ...papel });
  }
  for (const papel of new Set(regras.map((regra) => regra.papel))) {
    if (banco.pessoas.consultarPapel(papel) === undefined) throw new ReferenceError(`papel não cadastrado: ${papel}`);
  }
  return banco.acesso.concederLote(regras);
}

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
