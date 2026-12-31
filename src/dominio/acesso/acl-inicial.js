import { ID_PAPEL_ADMINISTRADOR } from './perfis.js';
import { TODOS_OS_EVENTOS } from './alcances.js';
import { PERMISSOES_CONSULTA_NIVEL } from '../mesa/consulta-nivel.js';

export const PERMISSOES_ENVIO = Object.freeze(['mute_envio_mesa', 'nivel_envio_mesa']);

const GESTAO_DIRIGENTE = [
  'evento_vinculos_consultar',
  'evento_vincular_pessoas',
  'evento_definir_papeis',
  'evento_etapa_listar',
  'evento_etapa_consultar',
  'evento_etapa_atual',
  'evento_etapa_criar',
  'evento_etapa_renomear',
  'evento_etapa_excluir',
  'evento_etapa_definir_perfil',
  'evento_etapa_remover_perfil',
  'evento_etapa_vincular_configuracao',
  'evento_etapa_desvincular_configuracao',
  'evento_etapa_trocar',
  'evento_criar',
  'evento_consultar',
  'evento_listar',
  'evento_atualizar',
  'evento_adicionar_participante',
  'evento_adicionar_equipamento',
  'evento_remover_participante',
  'evento_remover_equipamento',
  'evento_selecionar',
  'evento_atual',
  'evento_encerrar',
  'evento_ocorrencia_criar',
  'evento_ocorrencia_alterar',
  'evento_ocorrencia_remover',
  'evento_ocorrencia_listar',
  'evento_excluir',
  'pessoa_cadastrar',
  'pessoa_consultar',
  'pessoa_atualizar',
  'pessoa_listar',
  'pessoa_inativar',
  'pessoa_reativar',
  'pessoa_remover_papel',
  'pessoa_remover_equipamento',
  'pessoa_associar_papel',
  'pessoa_associar_equipamento',
  'pessoa_vinculos_consultar',
  'pessoa_vincular_eventos',
  'pessoa_vincular_equipamentos',
  'pessoa_vincular_papeis',
  'pessoa_vincular_equipes',
  'equipamento_cadastrar',
  'equipamento_consultar',
  'equipamento_atualizar',
  'equipamento_atualizar_porta',
  'equipamento_listar',
  'equipamento_inativar',
  'equipamento_reativar',
  'equipamento_vinculos_consultar',
  'equipamento_vincular_pessoas',
];

export function regrasGeraisIniciais() {
  const regra = (papel, permissao, alcance) => ({ papel, permissao, contexto: TODOS_OS_EVENTOS, escopo: { alcance } });
  return [
    ...PERMISSOES_ENVIO.map(permissao => regra('musico', permissao, 'proprio_retorno')),
    ...PERMISSOES_ENVIO.map(permissao => regra('dirigente', permissao, 'qualquer')),
    ...PERMISSOES_CONSULTA_NIVEL.map(({ permissao }) => regra('dirigente', permissao, 'qualquer')),
    ...GESTAO_DIRIGENTE.map(id => regra('dirigente', 'gestao_' + id, 'qualquer')),
    regra(ID_PAPEL_ADMINISTRADOR, 'todas', 'qualquer'),
  ];
}

export function iniciaisPendentes(regras, inicializada) {
  if (inicializada || regras.some(regra => regra.contexto === TODOS_OS_EVENTOS)) return [];
  return regrasGeraisIniciais();
}
