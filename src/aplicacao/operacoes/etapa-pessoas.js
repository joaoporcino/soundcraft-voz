/**
 * Quem está no evento, o perfil que vale numa etapa e o resumo do que alcança pela voz. Só dados: o texto é
 * da interface. Contrato: docs/especificacoes/dominio/eventos/etapa.md#perfil-por-etapa.
 */
import { ID_PAPEL_ADMINISTRADOR } from '../../dominio/acesso/perfis.js';
import { CONSULTAR_HISTORICO } from '../../dominio/analise/registro-operacional.js';
import { papeisEfetivos } from '../../dominio/eventos/perfil-da-etapa.js';
import { linkDoCadastro, vinculosDaEtapa } from '../../dominio/instalacao/relacoes-cadastro.js';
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

function retratoSQLite(porta) {
  const pessoas = porta.listarPessoas({ incluirInativas: true });
  return { cadastros: { pessoas, papeis: porta.listarPapeis(),
    pessoasInativas: pessoas.filter(({ ativa }) => !ativa).map(({ id }) => id) } };
}

/** Perfis efetivos e alcance de cada pessoa da escala, calculados como o acesso pela voz calcula. */
export function detalhesDaEtapa(banco, etapa, operacoesDaVoz) {
  const retrato = banco.relacoesCadastro?.ler() ?? retratoSQLite(banco.pessoas);
  const { pessoas } = retrato.cadastros;
  const links = (ids) => ids.map((id) => linkDoCadastro(retrato, 'papel', id));
  const porPessoa = new Map();
  for (const { pessoa, papeis } of banco.eventos.consultarEvento(etapa.evento).participantes) {
    porPessoa.set(pessoa, [...(porPessoa.get(pessoa) ?? []), ...papeis]);
  }
  const escala = ordenar(porPessoa.keys()).map((pessoa) => {
    const link = linkDoCadastro(retrato, 'pessoa', pessoa);
    const papeis = ordenar(new Set(porPessoa.get(pessoa)));
    const operador = link.ativo && papeis.includes(ID_PAPEL_ADMINISTRADOR);
    const perfis = papeisEfetivos(papeis, etapa, pessoa);
    let alcance = [];
    if (operador) alcance = [{ operadorDeMesa: true }];
    else if (link.ativo && perfis.length) {
      alcance = resumir(banco.acesso.listarComRevisao({ papeis: perfis, contexto: etapa.evento }).regras, operacoesDaVoz);
    }
    return { pessoa: link, nome: pessoas.find(({ id }) => id === pessoa)?.nome,
      papeis: links(papeis), perfis: links(perfis), alcance };
  });
  return { ...vinculosDaEtapa(retrato, etapa), pessoas: escala };
}
