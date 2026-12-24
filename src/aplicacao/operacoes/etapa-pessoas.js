/**
 * Quem está no evento, o perfil que vale numa etapa e o resumo do que alcança pela voz. Só dados: o texto é
 * da interface. Contrato: docs/especificacoes/dominio/eventos/etapa.md#perfil-por-etapa.
 */
import { ID_PAPEL_ADMINISTRADOR } from '../../dominio/acesso/perfis.js';
import { CONSULTAR_HISTORICO } from '../../dominio/analise/registro-operacional.js';
import { papeisEfetivos } from '../../dominio/eventos/etapa.js';
import { RESTAURAR_ENVIO_PILOTO } from '../../dominio/mesa/restauracao-retorno.js';

const SO_DO_TERMINAL = new Set([CONSULTAR_HISTORICO, RESTAURAR_ENVIO_PILOTO]);
const ordenar = (lista) => [...lista].sort();

/** Concessões agrupadas pelo alvo sem o canal: as permissões e quantos canais cada alvo cobre. */
function resumir(regras, operacoesDaVoz) {
  const grupos = new Map();
  for (const { permissao, escopo } of regras) {
    if (SO_DO_TERMINAL.has(permissao)) continue;
    if (permissao.startsWith('gestao_') && !operacoesDaVoz.has(permissao.slice('gestao_'.length))) continue;
    const { canal, ...alvo } = escopo;
    const chave = JSON.stringify(ordenar(Object.keys(alvo)).map((campo) => [campo, alvo[campo]]));
    const grupo = grupos.get(chave) ?? { alvo, permissoes: new Set(), canais: new Set() };
    grupo.permissoes.add(permissao);
    if (canal !== undefined) grupo.canais.add(canal);
    grupos.set(chave, grupo);
  }
  return ordenar(grupos.keys()).map((chave) => {
    const { alvo, permissoes, canais } = grupos.get(chave);
    return { ...alvo, permissoes: ordenar(permissoes), ...(canais.size ? { canais: canais.size } : {}) };
  });
}

/** Perfis efetivos e alcance de cada pessoa da escala, calculados como o acesso pela voz calcula. */
export function pessoasDaEtapa(banco, etapa, operacoesDaVoz) {
  const porPessoa = new Map();
  for (const { pessoa, papeis } of banco.eventos.consultarEvento(etapa.evento).participantes) {
    porPessoa.set(pessoa, [...(porPessoa.get(pessoa) ?? []), ...papeis]);
  }
  const ativas = new Set(banco.pessoas.listarPessoas().map(({ id }) => id));
  return ordenar(porPessoa.keys()).map((pessoa) => {
    const papeis = ordenar(new Set(porPessoa.get(pessoa)));
    const operador = ativas.has(pessoa) && papeis.includes(ID_PAPEL_ADMINISTRADOR);
    const perfis = papeisEfetivos(papeis, etapa, operador);
    let alcance = [];
    if (operador) alcance = [{ operadorDeMesa: true }];
    else if (perfis.length) {
      alcance = resumir(banco.acesso.listarComRevisao({ papeis: perfis, contexto: etapa.evento }).regras, operacoesDaVoz);
    }
    return { pessoa, nome: banco.pessoas.consultarPessoa(pessoa)?.nome, papeis, perfis, alcance };
  });
}
