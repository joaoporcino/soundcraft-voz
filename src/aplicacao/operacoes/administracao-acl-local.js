import { alcancesDoAlvo, TODOS_OS_EVENTOS } from '../../dominio/acesso/alcances.js';
import { ehEquipamentoMesa } from '../../dominio/instalacao/conexao-mesa.js';
import { CONSULTAR_NIVEL, PERMISSOES_CONSULTA_NIVEL } from '../../dominio/mesa/consulta-nivel.js';
import { ALVOS_CONTROLE } from '../../dominio/mesa/controle-mesa.js';
import { ehTerminalLocal } from '../casos-de-uso/acesso/index.js';
import { criarCatalogoOperacoesMesa } from './catalogo-operacoes-mesa.js';

const texto = (valor) => typeof valor === 'string' && valor.trim() !== '' && valor === valor.trim();
const recusar = (motivo) => ({ estado: 'recusado', motivo });

/** Campos básicos cuja leitura tem concessão independente da execução da consulta. */
export const CAMPOS_CONSULTA_VOZ = Object.freeze({
  pessoa: Object.freeze(['id', 'nome', 'ativa']),
  equipe: Object.freeze(['id', 'nome', 'codigo']),
  papel: Object.freeze(['id', 'nome', 'codigo']),
  equipamento: Object.freeze(['id', 'nome', 'tipo', 'ativo']),
  evento: Object.freeze(['id', 'nome']),
  etapa: Object.freeze(['id', 'nome']),
  ocorrencia: Object.freeze(['inicio', 'fim']),
  vinculo_entrada: Object.freeze(['entrada', 'canal']),
  vinculo_retorno: Object.freeze(['auxiliares']),
});

/** Dados usados em filtros ou no nome derivado legado; não ampliam a projeção das consultas. */
const CAMPOS_IDENTIFICACAO_VOZ = Object.freeze({
  equipamento: ['modelo'], instalacao: ['mesa'], etapa: ['evento'], evento: ['padrao'],
  porta: ['codigo', 'equipamento'],
});

function permissaoDeMesa({ id, descricao, alvoAcl }) {
  const alvo = ALVOS_CONTROLE[alvoAcl];
  return { permissao: id, casoDeUso: id, descricao, alcances: alcancesDoAlvo(alvo), alvo };
}

export function permissoesDaAcl(cadastros) {
  return [
    ...criarCatalogoOperacoesMesa().filter(item => item.alvoAcl).map(permissaoDeMesa),
    ...PERMISSOES_CONSULTA_NIVEL.map(({ permissao, alvo, descricao }) => (
      { ...permissaoDeMesa({ id: permissao, descricao, alvoAcl: alvo }), casoDeUso: CONSULTAR_NIVEL })),
    ...cadastros.map(({ id, descricao }) => ({
      permissao: 'gestao_' + id, casoDeUso: id, descricao, alcances: ['qualquer'],
    })),
    ...Object.entries(CAMPOS_CONSULTA_VOZ).flatMap(([tipo, campos]) => campos.map((campo) => ({
      permissao: `ler_${tipo}_${campo}`, casoDeUso: `ler_${tipo}_${campo}`,
      descricao: `Lê o campo ${campo} de ${tipo} em consultas e identificação por voz.`, alcances: ['qualquer'],
    }))),
    ...Object.entries(CAMPOS_IDENTIFICACAO_VOZ).flatMap(([tipo, campos]) => campos.map((campo) => ({
      permissao: `ler_${tipo}_${campo}`, casoDeUso: `ler_${tipo}_${campo}`,
      descricao: `Autoriza usar ${campo} de ${tipo} na identificação por voz.`, alcances: ['qualquer'],
    }))),
    ...['conceder', 'revogar'].map((acao) => ({ permissao: `gestao_acl_${acao}`,
      casoDeUso: `acl_${acao}`, descricao: `${acao === 'conceder' ? 'Concede' : 'Revoga'} regras da ACL.`,
      alcances: ['qualquer'] })),
    { permissao: 'todas', casoDeUso: 'todas', descricao: 'Todas as operações, exceto atribuir ou retirar o perfil administrador.',
      alcances: ['qualquer'] },
    { permissao: 'atribuir_perfil_administrador', casoDeUso: 'atribuir_perfil_administrador',
      descricao: 'Atribui ou retira o perfil administrador.', alcances: ['qualquer'] },
  ];
}

function apresentar({ permissao, contexto, escopo }) {
  return { permissao, alcance: escopo.alcance ?? 'fixo', ...(escopo.alcance ? {} : escopo), ...(contexto === TODOS_OS_EVENTOS ? {} : { evento: contexto }) };
}

function resolverAlteracao(banco, acao, parametros, permissoes) {
  const { papel, permissao, alcance, revisao, evento, ...alvo } = parametros;
  const definicao = permissoes.find(item => item.permissao === permissao);
  if (!definicao?.alcances.includes(alcance)) return recusar('alcance_invalido');
  if (!Number.isSafeInteger(revisao) || revisao < 0) return recusar('revisao_invalida');
  if (evento !== undefined && (!texto(evento) || evento === TODOS_OS_EVENTOS
    || (acao === 'conceder' && evento !== 'evento-padrao' && !banco.eventos.consultarEvento(evento)))) {
    return recusar('evento_invalido');
  }
  const campos = alcance === 'fixo' ? definicao.alvo : [];
  if (Object.keys(alvo).length !== campos.length || campos.some(campo => !texto(alvo[campo]))) {
    return recusar('escopo_invalido');
  }
  if (acao === 'conceder' && alcance === 'fixo' && (!ehEquipamentoMesa(banco.equipamentos.consultarEquipamento(alvo.mesa))
    || !banco.equipamentos.estaAtivo(alvo.mesa))) return recusar('escopo_invalido');
  const escopo = alcance === 'fixo' ? alvo : { alcance };
  return { regra: { papel, permissao, contexto: evento ?? TODOS_OS_EVENTOS, escopo }, revisao };
}

/** A autorização é fornecida pelo chamador confiável e conferida dentro da transação. */
export function administrarConcessoesAutorizadas(banco, acao, parametros, permissoes, autorizar) {
  try {
    const resultado = banco.acesso.administrar(acao, () => {
      if (typeof autorizar !== 'function' || autorizar() !== true) return recusar('acesso_negado');
      const { papel } = parametros;
      if (!texto(papel) || !banco.pessoas.consultarPapel(papel)) return recusar('papel_invalido');
      if (acao === 'consultar') return { filtro: { papeis: [papel] } };
      return resolverAlteracao(banco, acao, parametros, permissoes);
    });
    if (resultado.estado === 'consultado') return { ...resultado, regras: resultado.regras.map(apresentar) };
    return resultado;
  } catch {
    return recusar('falha_persistencia');
  }
}

export function administrarConcessoesLocais(banco, terminal, acao, parametros, permissoes) {
  if (!ehTerminalLocal(terminal)) return recusar('acesso_negado');
  return administrarConcessoesAutorizadas(banco, acao, parametros, permissoes, () => ehTerminalLocal(terminal));
}
