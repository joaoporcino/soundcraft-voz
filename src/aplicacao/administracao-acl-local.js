import { idEventoAtual } from './casos-de-uso/eventos/consultar-evento-atual.js';
import { ID_PAPEL_ADMINISTRADOR } from '../dominio/acesso/perfis.js';
import { ehEquipamentoMesa } from '../dominio/instalacao/conexao-mesa.js';
import { PERMISSOES_PROCESSAMENTO } from '../dominio/mesa/processamento-canal.js';

const ENVIOS = ['mute_envio_mesa', 'nivel_envio_mesa'];
export const PERMISSOES_OPERACIONAIS_ACL = Object.freeze([
  ...ENVIOS, ...PERMISSOES_PROCESSAMENTO, 'mute_canal_mesa', 'nivel_canal_mesa',
]);

const texto = (valor) => typeof valor === 'string' && valor.trim() !== '' && valor === valor.trim();
const recusar = (motivo) => ({ estado: 'recusado', motivo });

export function operadorAdministraEvento(banco, operador, evento) {
  return texto(operador) && texto(evento) && banco.pessoas.estaAtiva(operador)
    && banco.eventos.papeisDaPessoaNoEvento(evento, operador).includes(ID_PAPEL_ADMINISTRADOR);
}

export function administrarConcessoesLocais(banco, operador, acao, parametros) {
  try {
    return banco.acesso.administrar(acao, () => {
      const contexto = idEventoAtual(banco);
      if (!operadorAdministraEvento(banco, operador, contexto)) return recusar('acesso_negado');
      const { papel, permissao, mesa, canal, saida, revisao, evento } = parametros;
      if (!texto(papel) || !banco.pessoas.consultarPapel(papel)) return recusar('papel_invalido');
      if (acao === 'consultar') return { filtro: { papeis: [papel], contexto } };
      if (evento !== contexto) return recusar('evento_divergente');
      if (papel === ID_PAPEL_ADMINISTRADOR || !PERMISSOES_OPERACIONAIS_ACL.includes(permissao)) {
        return recusar('privilegio_protegido');
      }
      if (!Number.isSafeInteger(revisao) || revisao < 0) return recusar('revisao_invalida');
      if (!texto(mesa) || !texto(canal) || (ENVIOS.includes(permissao) ? !texto(saida) : saida !== undefined)) {
        return recusar('escopo_invalido');
      }
      if (acao === 'conceder' && (!ehEquipamentoMesa(banco.equipamentos.consultarEquipamento(mesa))
        || !banco.equipamentos.estaAtivo(mesa) || !banco.eventos.usaEquipamento(contexto, mesa))) {
        return recusar('escopo_invalido');
      }
      const escopo = saida === undefined ? { mesa, canal } : { mesa, canal, saida };
      return { regra: { papel, permissao, contexto, escopo }, revisao };
    });
  } catch {
    return recusar('falha_persistencia');
  }
}
