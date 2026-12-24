/**
 * Quem está no evento, o perfil que vale numa etapa e o resumo do que alcança pela voz. Só dados: o texto é
 * da interface. Contrato: docs/especificacoes/dominio/eventos/etapa.md#perfil-por-etapa.
 */
import { papeisEfetivos } from '../../dominio/eventos/perfil-da-etapa.js';
import { linkDoCadastro, vinculosDaEtapa } from '../../dominio/instalacao/relacoes-cadastro.js';
import { alvosDaPessoa } from '../casos-de-uso/acesso/index.js';
import { papeisDaPessoa } from './acesso-local-persistido.js';

const ordenar = (lista) => [...lista].sort();

function resumir(regras, proprios) {
  const grupos = new Map();
  for (const { permissao, escopo } of regras) {
    const onde = escopo.alcance ?? 'fixo';
    const grupo = grupos.get(onde) ?? { onde, permissoes: new Set(), alvos: new Map() };
    grupo.permissoes.add(permissao);
    if (onde === 'fixo') grupo.alvos.set(JSON.stringify(escopo), escopo);
    grupos.set(onde, grupo);
  }
  return ordenar(grupos.keys()).map((onde) => {
    const { permissoes, alvos } = grupos.get(onde);
    const resolvidos = { proprio_retorno: proprios.saidas, proprio_canal: proprios.canais };
    return { onde, permissoes: ordenar(permissoes), alvos: resolvidos[onde] ?? [...alvos.values()] };
  });
}

function retratoSQLite(porta) {
  const pessoas = porta.listarPessoas({ incluirInativas: true });
  return { cadastros: { pessoas, papeis: porta.listarPapeis(),
    pessoasInativas: pessoas.filter(({ ativa }) => !ativa).map(({ id }) => id) } };
}

/** Perfis efetivos e alcance de cada pessoa da escala, calculados como o acesso pela voz calcula. */
export function detalhesDaEtapa(banco, etapa) {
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
    const vigentes = link.ativo ? papeisDaPessoa(banco, { evento: etapa.evento, pessoa }) : papeis;
    const perfis = papeisEfetivos(vigentes, etapa, pessoa);
    let alcance = [];
    if (link.ativo && perfis.length) {
      const { regras } = banco.acesso.listarComRevisao({ papeis: perfis, contexto: etapa.evento });
      const proprios = banco.relacoesCadastro ? alvosDaPessoa(banco, { evento: etapa.evento, pessoa }) : {};
      alcance = resumir(regras, proprios);
    }
    return { pessoa: link, nome: pessoas.find(({ id }) => id === pessoa)?.nome,
      papeis: links(papeis), perfis: links(perfis), alcance };
  });
  return { ...vinculosDaEtapa(retrato, etapa), pessoas: escala };
}
