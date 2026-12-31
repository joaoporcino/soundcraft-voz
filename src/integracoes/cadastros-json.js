import { ID_PAPEL_ADMINISTRADOR } from "../dominio/acesso/perfis.js";
import { criarPapel } from "../dominio/pessoas/papel.js";
import { criarPessoa, adicionarOpcaoEquipamento, adicionarOpcaoPapel } from "../dominio/pessoas/pessoa.js";
import { adicionarIntegrante, criarEquipe, substituirPapeisHabituais } from "../dominio/pessoas/equipe.js";
import {
  ATRIBUTOS_DESCRITIVOS, atributosDescritivosGravados, validarAtributosDescritivos,
} from "../dominio/equipamentos/atributos-descritivos.js";
import { criarPortaEmbutida, lerConectorGravado, localizarPorta, validarConector } from "../dominio/equipamentos/porta-embutida.js";
import { validarFuncaoAudio } from "../dominio/equipamentos/funcao-audio.js";
import { validarTextoNaoVazio } from "../dominio/pessoas/validacao.js";

export function buscar(lista, id) { return lista.find((item) => item.id === id); }
export function exigir(lista, id, tipo) {
  const item = buscar(lista, id);
  if (!item) throw new ReferenceError(`${tipo} não encontrado: ${id}`);
  return item;
}
export function acrescentar(lista, item) {
  if (buscar(lista, item.id)) throw new RangeError(`ID já cadastrado: ${item.id}`);
  lista.push(item);
  return item;
}
export function incrementar(valor) {
  if (!Number.isSafeInteger(valor) || valor < 0 || valor >= Number.MAX_SAFE_INTEGER) throw new RangeError("limite_revisao");
  return valor + 1;
}
export function exigirAtivo(lista, inativos, id, tipo) {
  const item = exigir(lista, id, tipo);
  if (inativos.includes(id)) throw new RangeError(`${tipo} inativo: ${id}`);
  return item;
}
export function catalogoEquipamentos({ mesa, equipamentos }) { return [mesa, ...equipamentos]; }

function retirar(lista, id) { return lista.filter((valor) => valor !== id); }
function ordenar(lista) { return [...lista].sort((a, b) => a.id < b.id ? -1 : Number(a.id > b.id)); }

function portaPublica({ codigo, id, nome, funcaoAudio, ...atributos }) {
  const porta = { codigo: codigo ?? id, nome: nome ?? id };
  if (funcaoAudio !== undefined) porta.funcaoAudio = validarFuncaoAudio(funcaoAudio);
  if (Object.hasOwn(atributos, "conector")) porta.conector = lerConectorGravado(atributos.conector);
  return porta;
}

/** Marca e modelo da mesa pertencem ao levantamento; os atributos descritivos são dos demais equipamentos. */
export function equipamentoPublico(equipamento, mesa) {
  if (!equipamento) return undefined;
  const { id, tipo, nome, modelo, portas = [] } = equipamento;
  return { id, tipo, nome: nome ?? modelo, ...(equipamento === mesa ? {} : atributosDescritivosGravados(equipamento)),
    portas: portas.map(portaPublica) };
}

export function criarCadastrosJson(ler, alterar) {
  function atividade(colecao, inativos, id, ativa, autorizar) {
    return alterar((banco, documento) => {
      const pessoa = colecao === "pessoas";
      exigir(pessoa ? banco.pessoas : catalogoEquipamentos(documento), id, pessoa ? "pessoa" : "equipamento");
      if (autorizar && !autorizar(id)) throw new RangeError("ultimo_administrador");
      if (ativa) banco[inativos] = retirar(banco[inativos], id);
      else if (!banco[inativos].includes(id)) banco[inativos].push(id);
      return pessoa ? { id, ativa } : { id, ativo: ativa };
    });
  }

  function removerOpcao(pessoa, campo, id) {
    return alterar((banco) => {
      const item = exigir(banco.pessoas, pessoa, "pessoa");
      if (!item[campo].includes(id)) {
        throw new RangeError(campo === "papeis" ? "papel não associado à pessoa" : "equipamento não associado à pessoa");
      }
      item[campo] = retirar(item[campo], id);
      return item;
    });
  }

  function editarEquipe(id, editar) {
    return alterar((banco) => {
      const equipe = exigir(banco.equipes, id, "equipe");
      return Object.assign(equipe, editar(equipe, banco));
    });
  }

  function conferirPapeis(banco, papeis) {
    for (const id of papeis) exigir(banco.papeis, id, "papel");
  }

  const pessoas = {
    cadastrarPapel: (dados) => alterar((banco) => acrescentar(banco.papeis, criarPapel(dados))),
    consultarPapel: (id) => ler((banco) => buscar(banco.papeis, id)),
    listarPapeis: () => ler((banco) => ordenar(banco.papeis)),
    atualizarPapel: (id, dados) => alterar((banco) => {
      const item = exigir(banco.papeis, id, "papel");
      return Object.assign(item, criarPapel({ ...item, ...dados }));
    }),
    cadastrarPessoa: (dados) => alterar((banco, documento) => {
      const pessoa = criarPessoa(dados);
      conferirPapeis(banco, pessoa.papeis);
      for (const id of pessoa.equipamentos) exigirAtivo(catalogoEquipamentos(documento), banco.equipamentosInativos, id, "equipamento");
      return acrescentar(banco.pessoas, pessoa);
    }),
    consultarPessoa: (id) => ler((banco) => buscar(banco.pessoas, id)),
    listarPessoas: ({ incluirInativas = false } = {}) => ler((banco) =>
      ordenar(banco.pessoas).map(({ id, nome }) => ({ id, nome, ativa: !banco.pessoasInativas.includes(id) }))
        .filter(({ ativa }) => incluirInativas || ativa)),
    estaAtiva: (id) => ler((banco) => Boolean(buscar(banco.pessoas, id)) && !banco.pessoasInativas.includes(id)),
    atualizarPessoa: (id, dados) => alterar((banco) => {
      const pessoa = exigir(banco.pessoas, id, "pessoa");
      return Object.assign(pessoa, criarPessoa({ ...pessoa, ...dados }));
    }),
    inativarPessoa: (id, { autorizar } = {}) => atividade("pessoas", "pessoasInativas", id, false, autorizar),
    reativarPessoa: (id) => atividade("pessoas", "pessoasInativas", id, true),
    removerOpcaoPapel: (id, papel) => removerOpcao(id, "papeis", papel),
    removerOpcaoEquipamento: (id, equipamento) => removerOpcao(id, "equipamentos", equipamento),
    associarOpcaoPapel: (id, papel) => alterar((banco) => {
      exigir(banco.papeis, papel, "papel");
      const pessoa = exigirAtivo(banco.pessoas, banco.pessoasInativas, id, "pessoa");
      return Object.assign(pessoa, adicionarOpcaoPapel(pessoa, papel));
    }),
    associarOpcaoEquipamento: (id, equipamento) => alterar((banco, documento) => {
      exigirAtivo(catalogoEquipamentos(documento), banco.equipamentosInativos, equipamento, "equipamento");
      const pessoa = exigirAtivo(banco.pessoas, banco.pessoasInativas, id, "pessoa");
      return Object.assign(pessoa, adicionarOpcaoEquipamento(pessoa, equipamento));
    }),
  };

  const equipes = {
    criarEquipe: (dados) => alterar((banco) => {
      const equipe = criarEquipe(dados);
      for (const integrante of equipe.integrantes) {
        exigirAtivo(banco.pessoas, banco.pessoasInativas, integrante.pessoa, "pessoa");
        conferirPapeis(banco, integrante.papeis);
      }
      return acrescentar(banco.equipes, equipe);
    }),
    consultarEquipe: (id) => ler((banco) => buscar(banco.equipes, id)),
    listarEquipes: () => ler((banco) => ordenar(banco.equipes)),
    atualizarEquipe: (id, dados) => editarEquipe(id, (equipe) => criarEquipe({ ...equipe, ...dados })),
    excluirEquipe: (id) => alterar((banco) => {
      if (!buscar(banco.equipes, id)) return false;
      banco.equipes = banco.equipes.filter((equipe) => equipe.id !== id);
      return true;
    }),
    adicionarIntegrante: (id, pessoa, papeis) => editarEquipe(id, (equipe, banco) => {
      exigirAtivo(banco.pessoas, banco.pessoasInativas, pessoa, "pessoa");
      conferirPapeis(banco, papeis);
      return adicionarIntegrante(equipe, pessoa, papeis);
    }),
    removerIntegrante: (id, pessoa) => editarEquipe(id, (equipe) => {
      if (!equipe.integrantes.some((item) => item.pessoa === pessoa)) throw new ReferenceError("integrante não encontrado");
      return { integrantes: equipe.integrantes.filter((item) => item.pessoa !== pessoa) };
    }),
    substituirPapeisHabituais: (id, pessoa, papeis) => editarEquipe(id, (equipe, banco) => {
      conferirPapeis(banco, papeis);
      return substituirPapeisHabituais(equipe, pessoa, papeis);
    }),
  };

  const equipamentos = {
    cadastrarEquipamento: ({ id, tipo, nome, portas, ...atributos }) => alterar((_banco, documento) => {
      const item = { id: validarTextoNaoVazio(id, "id"), tipo: validarTextoNaoVazio(tipo, "tipo"),
        nome: validarTextoNaoVazio(nome, "nome"), ...validarAtributosDescritivos(atributos),
        portas: portas.map(criarPortaEmbutida) };
      localizarPorta(item, item.portas[0]?.codigo);
      if (buscar(catalogoEquipamentos(documento), item.id)) throw new RangeError(`ID já cadastrado: ${item.id}`);
      documento.equipamentos.push({ ...item, portas: item.portas.map((porta) => ({ id: porta.codigo, ...porta })) });
      return item;
    }),
    consultarEquipamento: (id) => ler((_banco, documento) =>
      equipamentoPublico(buscar(catalogoEquipamentos(documento), id), documento.mesa)),
    listarEquipamentos: ({ incluirInativos = false } = {}) => ler((banco, documento) =>
      ordenar(catalogoEquipamentos(documento)).map(({ id, nome, modelo, tipo }) => ({
        id, tipo, nome: nome ?? modelo, ativo: !banco.equipamentosInativos.includes(id),
      })).filter(({ ativo }) => incluirInativos || ativo)),
    estaAtivo: (id) => ler((banco, documento) => Boolean(buscar(catalogoEquipamentos(documento), id)) && !banco.equipamentosInativos.includes(id)),
    inativarEquipamento: (id) => atividade("equipamentos", "equipamentosInativos", id, false),
    reativarEquipamento: (id) => atividade("equipamentos", "equipamentosInativos", id, true),
    atualizarEquipamento: (id, dados) => alterar((_banco, documento) => {
      const item = exigir(catalogoEquipamentos(documento), id, "equipamento");
      const atributos = validarAtributosDescritivos(dados);
      if (item === documento.mesa && Object.keys(atributos).length) throw new RangeError("atributo_da_instalacao");
      for (const [campo, valor] of Object.entries(dados)) {
        if (!ATRIBUTOS_DESCRITIVOS.includes(campo)) item[campo] = validarTextoNaoVazio(valor, campo);
      }
      Object.assign(item, atributos);
      return equipamentoPublico(item, documento.mesa);
    }),
    atualizarPorta: (id, codigo, alteracoes) => alterar((_banco, documento) => {
      const { nome, funcaoAudio } = alteracoes;
      const conector = Object.hasOwn(alteracoes, "conector") ? validarConector(alteracoes.conector) : undefined;
      const item = exigir(catalogoEquipamentos(documento), id, "equipamento");
      const porta = item.portas?.find((porta) => (porta.codigo ?? porta.id) === codigo);
      if (!porta) throw new ReferenceError("porta não encontrada");
      if (nome !== undefined) porta.nome = validarTextoNaoVazio(nome, "nome");
      if (funcaoAudio !== undefined) porta.funcaoAudio = validarFuncaoAudio(funcaoAudio);
      if (conector !== undefined) porta.conector = conector;
      return equipamentoPublico(item, documento.mesa);
    }),
  };

  const exclusoes = {
    excluirPapel: (id) => alterar((banco) => {
      if (!buscar(banco.papeis, id)) return false;
      if (banco.acl.politicaEntradaPadrao === id && banco.acl.entradasAdministrativas?.length) {
        return { estado: "recusado", motivo: "papel_em_uso_na_entrada" };
      }
      const etapas = banco.eventos.flatMap((evento) => evento.etapas
        .filter((etapa) => etapa.perfis?.some(({ papel, perfil }) => papel === id || perfil === id))
        .map((etapa) => ({ evento: evento.id, etapa: etapa.id })));
      if (etapas.length) return { estado: "recusado", motivo: "papel_em_uso_na_etapa", etapas };
      // Excluir o papel reservado retiraria de uma vez o último administrador de cada evento.
      if (id === ID_PAPEL_ADMINISTRADOR
        && banco.eventos.some(({ participantes }) => participantes.some(({ papeis }) => papeis.includes(id)))) {
        return { estado: "recusado", motivo: "ultimo_administrador" };
      }
      banco.papeis = banco.papeis.filter((papel) => papel.id !== id);
      for (const pessoa of banco.pessoas) pessoa.papeis = retirar(pessoa.papeis, id);
      for (const equipe of banco.equipes) {
        for (const pessoa of equipe.integrantes) pessoa.papeis = retirar(pessoa.papeis, id);
      }
      for (const evento of banco.eventos) {
        if (!evento.participantes.some((pessoa) => pessoa.papeis.includes(id))) continue;
        for (const pessoa of evento.participantes) pessoa.papeis = retirar(pessoa.papeis, id);
        evento.revisao.contador = incrementar(evento.revisao.contador);
      }
      return true;
    }),
  };
  return { pessoas, equipes, equipamentos, exclusoes };
}
