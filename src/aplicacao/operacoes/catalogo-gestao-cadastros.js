import { administrarConcessoesAutorizadas, administrarConcessoesLocais, permissoesDaAcl } from './administracao-acl-local.js';
import {
  consultarEventoAtual, definirPapeisNoEvento, eventoEmUso, trocarEtapaComConfiguracoes, vincularEventosAPessoa,
  vincularPessoasAoEvento,
} from '../casos-de-uso/eventos/index.js';
import {
  vincularEquipamentosAPessoa, vincularEquipesAPessoa, vincularPapeisAPessoa, vincularPessoasAEquipe,
  vincularPessoasAoEquipamento, vincularPessoasAoPapel,
} from '../casos-de-uso/pessoas/index.js';
import { consultarVinculos } from '../casos-de-uso/instalacao/index.js';
import { conectarPortas, consultarConexoesPortas, desconectarPortas } from '../casos-de-uso/equipamentos/index.js';
import { CONFIGURACOES_INSTALACAO } from '../../dominio/instalacao/configuracoes-instalacao.js';
import { ehEnderecoDesteComputador, ehEquipamentoMesa } from '../../dominio/instalacao/conexao-mesa.js';
import { descreverServicoVoz } from '../../dominio/voz/configuracao-servico-voz.js';
import { LIMITES_SUGERIDOS } from '../../dominio/voz/limites-do-pedido.js';
import { idDoCadastro } from '../../dominio/instalacao/identificador-cadastro.js';
import { linkDoCadastro } from '../../dominio/instalacao/relacoes-cadastro.js';
import { usoARemover } from '../../dominio/eventos/uso-equipamento-evento.js';
import { SENTIDOS_SINAL } from '../../dominio/instalacao/conexao-portas.js';
import { portasDeCarregamento } from './etapa-carregamento.js';
import { ATRIBUTOS_DESCRITIVOS, CONEXOES_EQUIPAMENTO } from '../../dominio/equipamentos/atributos-descritivos.js';
import { exigirPermissaoDoPerfil, ID_PAPEL_ADMINISTRADOR } from '../../dominio/acesso/perfis.js';
import { TIPOS_CONFIGURACAO } from '../../dominio/eventos/etapa.js';
import { detalhesDaEtapa } from './etapa-pessoas.js';
import {
  CONTEXTO_EVENTO_PADRAO, darPerfil, ehTerminalLocal, prepararPerfilAdministrador, retirarPerfil,
} from '../casos-de-uso/acesso/index.js';

function parametro(nome, tipo, descricao, extras = {}) {
  return { nome, tipo, descricao, obrigatorio: true, ...extras };
}

const opcional = (definicao) => ({ ...definicao, obrigatorio: false });
const ID = (descricao) => parametro('id', 'texto', descricao);
const NOME = (descricao) => parametro('nome', 'texto', descricao);
/** Sem `--id`, o ID sai do nome. */
const ID_DERIVAVEL = (descricao) => opcional(ID(descricao + ' Sem ele, sai do nome.'));
const eventoDoPerfil = opcional(parametro('evento', 'texto', 'Evento cuja participação recebe ou perde o papel; sem ele, o perfil habitual.'));
/** Canais que a voz pode informar num uso de equipamento; a CLI aceita qualquer inteiro positivo. */
const CANAIS_DE_USO = Array.from({ length: 24 }, (_, indice) => indice + 1);
const canalUso = opcional(parametro('canal', 'inteiro', 'Canal informado para este uso.', { minimo: 1 }));

const ATRIBUTOS_EQUIPAMENTO = [
  opcional(parametro('cor', 'texto', 'Cor do equipamento.')),
  opcional(parametro('conexao', 'enum', 'Com ou sem fio.', { valores: [...CONEXOES_EQUIPAMENTO] })),
  opcional(parametro('modelo', 'texto', 'Modelo do equipamento.')),
  opcional(parametro('fabricante', 'texto', 'Fabricante do equipamento.')),
];

function atributosInformados(valores) {
  return Object.fromEntries(ATRIBUTOS_DESCRITIVOS.filter((campo) => valores[campo] !== undefined)
    .map((campo) => [campo, valores[campo]]));
}

function idParticipante(banco, { id, pessoa }, terminal) {
  if (ehTerminalLocal(terminal)) return id + '-' + pessoa;
  const participantes = banco.eventos.consultarEvento(id).participantes.filter((item) => item.pessoa === pessoa);
  if (participantes.length !== 1) throw new RangeError('participacao_ambigua');
  return participantes[0].id;
}

function idUso({ id, equipamento, canal }) {
  return canal === undefined ? `${id}-${equipamento}` : `${id}-${equipamento}-${canal}`;
}

const recusasConexao = new Set([
  'mesa_invalida', 'endereco_invalido', 'adapter_invalido', 'revisao_invalida',
  'mesa_nao_encontrada_ou_inativa', 'conflito_revisao',
]);

function salvarConexao(banco, valores) {
  try {
    return { conexao: banco.conexaoMesa.salvar(valores) };
  } catch (erro) {
    return { estado: 'recusado', motivo: recusasConexao.has(erro.message) ? erro.message : 'falha_gravacao' };
  }
}

function recusa(erro) {
  return { estado: 'recusado', motivo: erro instanceof Error ? erro.message : 'falha',
    ...(erro.message === 'acesso_negado' && { permissao: erro.cause }) };
}

/**
 * Operação administrativa: a gestão pela CLI e pelo terminal é o canal administrativo (PU-16) e não passa pela
 * ACL de perfis; basta a identidade do terminal criada pela composição. A voz não tem essa identidade: nas
 * operações expostas a ela, a composição entrega em `permitirCadastro` a concessão já conferida da pessoa.
 * O resultado `nao_encontrado` e as recusas do domínio concluem com 1; sucesso conclui com 0.
 */
function autorizarGestao({ operacao }, contexto) {
  return ehTerminalLocal(contexto?.terminal) || contexto?.permitirCadastro?.(operacao) === true;
}

function operacao(id, caminho, descricao, parametros, estadoSucesso, executar) {
  const estados = [].concat(estadoSucesso);
  return {
    id,
    descricao,
    parametros,
    exposicao: { cli: { caminho } },
    autorizar: autorizarGestao,
    async executar(valores, contexto) {
      const banco = contexto.cadastros;
      if (!banco) {
        contexto.publicar({ estado: 'cadastros_indisponiveis' });
        return 1;
      }
      let resultado;
      const podeAtribuirAdministrador = contexto.podeAtribuirAdministrador ?? (() => ehTerminalLocal(contexto.terminal));
      try {
        // Nenhuma operação grava o perfil de administrador sem a permissão, por qualquer caminho.
        const vista = banco.guardado?.(podeAtribuirAdministrador) ?? banco;
        const dados = await executar(vista, valores, { ...contexto, podeAtribuirAdministrador });
        resultado = dados === undefined ? { estado: 'nao_encontrado' } : { estado: estados[0], ...dados };
      } catch (erro) {
        resultado = recusa(erro);
      }
      contexto.publicar(resultado);
      return estados.includes(resultado.estado) ? 0 : 1;
    },
  };
}

/** Publica a operação também no terminal administrativo, com o mesmo ID, contrato e execução. */
const naTui = (registro) => ({ ...registro, exposicao: { ...registro.exposicao, tui: { validarParametros: true } } });

/**
 * Publica a operação também para a voz. `origens` diz quem produz cada parâmetro; o parâmetro `local` é
 * preenchido pela aplicação e não vai ao provedor. Contrato: harness-interpretacao.md#cadastros-por-voz.
 */
const naVoz = (registro, { revisao = false, ...declaracao }) => ({ ...registro, exposicao: { ...registro.exposicao, harness: {
  escopo: 'cadastro', efeito: 'cadastro', capacidade: registro.id, confirmacao: 'politica_local',
  revisao_exigida: revisao, ...declaracao,
} } });

/** Tipos que a voz cadastra: os dois cuja porta e função de áudio o contrato preenche localmente. */
export const TIPOS_EQUIPAMENTO_VOZ = Object.freeze(['microfone', 'instrumento']);

/**
 * Consulta do levantamento para o terminal, com a mesma autorização de `instalacao ler` (execução local).
 * Lê pela composição da instalação e não grava. Fica fora do catálogo de gestão, que dá origem a permissões.
 * O modo da execução local vem da composição: importá-lo do piloto alcançaria adapters de escrita.
 */
export const criarConsultaTopologiaInstalacao = ({ modoLocal }) => ({
  id: 'instalacao_topologia_consultar',
  descricao: 'Consulta a topologia cadastrada da instalação.',
  parametros: [],
  exposicao: { tui: { validarParametros: true } },
  autorizar: ({ ator }) => ator.modo === modoLocal,
  async executar(_valores, { instalacao, publicar }) {
    const resultado = instalacao ? await instalacao.topologia() : { estado: 'cadastros_indisponiveis' };
    publicar(resultado);
    return resultado.estado === 'lido' ? 0 : 1;
  },
});

/** Casos de uso de gestão de papéis, pessoas, equipes, equipamentos e eventos expostos na CLI. */
function listarEquipamentos(banco, incluirInativos = false) {
  // O mesmo rótulo de identidade das fichas, comparado entre todos, inclusive os inativos.
  const retrato = banco.relacoesCadastro.ler();
  return banco.equipamentos.listarEquipamentos({ incluirInativos })
    .map((item) => ({ ...item, rotulo: linkDoCadastro(retrato, 'equipamento', item.id).rotulo }));
}

export function criarCatalogoGestaoCadastros() {
  const mesa = parametro('mesa', 'texto', 'Identificador da mesa cadastrada.');
  const papel = parametro('papel', 'texto', 'Identificador do papel alvo.');
  const registros = [
    operacao('patch_mesa_consultar', ['instalacao', 'patch', 'consultar'], 'Consulta o patch persistido da mesa.',
      [mesa], 'lido', (b, v) => {
        try {
          const patch = b.patchMesa.consultar(v.mesa);
          return patch && { patch };
        } catch { return { estado: 'recusado', motivo: 'falha_consulta' }; }
      }),
    naTui(operacao('conexao_mesa_consultar', ['instalacao', 'conexao', 'consultar'], 'Consulta a conexão de rede cadastrada para a mesa.',
      [mesa], 'lido', (b, v) => {
        let conexao;
        try { conexao = b.conexaoMesa.consultar(v.mesa); }
        catch { return { estado: 'recusado', motivo: 'falha_consulta' }; }
        return conexao && { conexao };
      })),
    naVoz(naTui(operacao('conexao_mesa_salvar', ['instalacao', 'conexao', 'salvar'], 'Salva a configuração de rede da mesa.',
      [mesa, parametro('endereco', 'texto', 'IP ou nome de rede da mesa, com porta opcional, como 127.0.0.1:8080.'),
        parametro('adapter', 'enum', 'Adapter de leitura da mesa.', { valores: ['fork-fixado'] }),
        parametro('revisao', 'inteiro', 'Revisão atual ou zero para criar.', { minimo: 0 })],
      'conexao_salva', salvarConexao)), {
      origens: { mesa: 'referencia', endereco: 'trecho', adapter: 'local', revisao: 'local' },
      referencias: { mesa: 'modelo.equipamento_mesa' }, revisao: true,
    }),

    naVoz(naTui(operacao('papel_cadastrar', ['papel', 'cadastrar'], 'Cadastra um papel.',
      [ID_DERIVAVEL('Identificador do papel.'), opcional(parametro('codigo', 'texto', 'Código curto do papel; sem ele, o ID.')),
        NOME('Nome do papel.')],
      'papel_cadastrado', (b, v, { podeAtribuirAdministrador }) => {
        const id = idDoCadastro(v, (candidato) => b.pessoas.consultarPapel(candidato));
        const codigo = v.codigo ?? id;
        exigirPermissaoDoPerfil(id, podeAtribuirAdministrador);
        exigirPermissaoDoPerfil(codigo, podeAtribuirAdministrador);
        return { papel: b.pessoas.cadastrarPapel({ id, codigo, nome: v.nome }) };
      })), {
      origens: { id: 'local', codigo: 'trecho', nome: 'trecho' }, cria: 'modelo.papel',
    }),

    naVoz(naTui(operacao('papel_consultar', ['papel', 'consultar'], 'Consulta um papel.',
      [ID('Identificador do papel.')],
      'lido', (b, v) => { const papel = b.pessoas.consultarPapel(v.id); return papel && { papel }; })),
    { origens: { id: 'referencia' }, referencias: { id: 'modelo.papel' } }),
    naVoz(naTui(operacao('papel_listar', ['papel', 'listar'], 'Lista os papéis cadastrados.', [],
      'lido', (b) => ({ papeis: b.pessoas.listarPapeis() }))), { origens: {} }),
    naVoz(naTui(operacao('papel_atualizar', ['papel', 'atualizar'], 'Altera o código e/ou o nome de um papel.',
      [ID('Identificador do papel.'), opcional(parametro('codigo', 'texto', 'Novo código.')), opcional(NOME('Novo nome.'))],
      'papel_atualizado', (b, v, { podeAtribuirAdministrador }) => {
        exigirPermissaoDoPerfil(v.id, podeAtribuirAdministrador);
        exigirPermissaoDoPerfil(v.codigo, podeAtribuirAdministrador);
        return { papel: b.pessoas.atualizarPapel(v.id, {
          ...(v.codigo === undefined ? {} : { codigo: v.codigo }), ...(v.nome === undefined ? {} : { nome: v.nome }),
        }) };
      })), {
      origens: { id: 'referencia', codigo: 'trecho', nome: 'trecho' }, referencias: { id: 'modelo.papel' },
    }),
    naVoz(naTui(operacao('papel_excluir', ['papel', 'excluir'], 'Exclui o papel e o remove de opções, equipes e eventos, sem excluir pessoas.',
      [ID('Identificador do papel.')],
      'papel_excluido', (b, v, { podeAtribuirAdministrador }) => {
        exigirPermissaoDoPerfil(v.id, podeAtribuirAdministrador);
        const resultado = b.exclusoes.excluirPapel(v.id);
        if (resultado?.estado === 'recusado') return resultado;
        return resultado ? { id: v.id } : undefined;
      })), {
      origens: { id: 'referencia' }, referencias: { id: 'modelo.papel' },
    }),

    naVoz(naTui(operacao('pessoa_cadastrar', ['pessoa', 'cadastrar'], 'Cadastra uma pessoa.',
      [ID_DERIVAVEL('Identificador da pessoa.'), NOME('Nome da pessoa.')],
      'pessoa_cadastrada', (b, v) => ({ pessoa: b.pessoas.cadastrarPessoa({
        id: idDoCadastro(v, (id) => b.pessoas.consultarPessoa(id)), nome: v.nome,
      }) }))),
    { origens: { id: 'local', nome: 'trecho' }, cria: 'modelo.pessoa' }),
    naVoz(naTui(operacao('pessoa_consultar', ['pessoa', 'consultar'], 'Consulta uma pessoa, seus papéis e equipamentos.',
      [ID('Identificador da pessoa.')],
      'lido', (b, v) => { const pessoa = b.pessoas.consultarPessoa(v.id); return pessoa && { pessoa }; })),
    { origens: { id: 'referencia' }, referencias: { id: 'modelo.pessoa' } }),
    naVoz(naTui(operacao('pessoa_atualizar', ['pessoa', 'atualizar'], 'Altera o nome de uma pessoa.',
      [ID('Identificador da pessoa.'), NOME('Novo nome.')],
      'pessoa_atualizada', (b, v) => ({ pessoa: b.pessoas.atualizarPessoa(v.id, { nome: v.nome }) }))),
    { origens: { id: 'referencia', nome: 'trecho' }, referencias: { id: 'modelo.pessoa' } }),
    naVoz(naTui(operacao('pessoa_listar', ['pessoa', 'listar'], 'Lista as pessoas ativas; com --inativas inclui as inativas.',
      [opcional(parametro('inativas', 'booleano', 'true para incluir as pessoas inativas.'))],
      'lido', (b, v) => ({ pessoas: b.pessoas.listarPessoas({ incluirInativas: v.inativas === true }) }))),
    { origens: { inativas: 'local' } }),
    naVoz(naTui(operacao('pessoa_inativar', ['pessoa', 'inativar'], 'Inativa a pessoa: deixa de ser oferecida em novos eventos, equipes e cadastros; eventos existentes não mudam.',
      [ID('Identificador da pessoa.')],
      'pessoa_inativada', (b, v) => b.pessoas.inativarPessoa(v.id, {
        autorizar: (id) => !b.eventos.pessoaEhUltimaComPapel(id, ID_PAPEL_ADMINISTRADOR),
      }))), { origens: { id: 'referencia' }, referencias: { id: 'modelo.pessoa' } }),
    naVoz(naTui(operacao('pessoa_reativar', ['pessoa', 'reativar'], 'Reativa uma pessoa inativa.',
      [ID('Identificador da pessoa.')],
      'pessoa_reativada', (b, v) => b.pessoas.reativarPessoa(v.id))),
    { origens: { id: 'referencia' }, referencias: { id: 'modelo.pessoa_inativa' } }),
    naVoz(naTui(operacao('pessoa_remover_papel', ['pessoa', 'remover-papel'], 'Remove um papel das opções da pessoa.',
      [ID('Identificador da pessoa.'), parametro('papel', 'texto', 'Identificador do papel associado.'), eventoDoPerfil],
      'papel_removido', (b, v, { podeAtribuirAdministrador }) => retirarPerfil(
        { pessoa: v.id, papel: v.papel, evento: v.evento }, { ...b, podeAtribuirAdministrador }))), {
      origens: { id: 'referencia', papel: 'referencia', evento: 'local' },
      referencias: { id: 'modelo.pessoa', papel: 'modelo.papel' },
    }),
    naVoz(operacao('pessoa_remover_equipamento', ['pessoa', 'remover-equipamento'], 'Remove um equipamento das opções da pessoa.',
      [ID('Identificador da pessoa.'), parametro('equipamento', 'texto', 'Identificador do equipamento associado.')],
      'equipamento_removido', (b, v) => ({ pessoa: b.pessoas.removerOpcaoEquipamento(v.id, v.equipamento) })), {
      origens: { id: 'referencia', equipamento: 'referencia' },
      referencias: { id: 'modelo.pessoa', equipamento: 'modelo.equipamento' },
    }),
    naVoz(naTui(operacao('pessoa_associar_papel', ['pessoa', 'associar-papel'], 'Acrescenta um papel às opções da pessoa.',
      [ID('Identificador da pessoa.'), parametro('papel', 'texto', 'Identificador do papel cadastrado.'), eventoDoPerfil],
      'papel_associado', (b, v, { podeAtribuirAdministrador }) => darPerfil(
        { pessoa: v.id, papel: v.papel, evento: v.evento }, { ...b, podeAtribuirAdministrador }))), {
      origens: { id: 'referencia', papel: 'referencia', evento: 'local' },
      referencias: { id: 'modelo.pessoa', papel: 'modelo.papel' },
    }),
    naVoz(operacao('pessoa_associar_equipamento', ['pessoa', 'associar-equipamento'], 'Acrescenta um equipamento às opções da pessoa.',
      [ID('Identificador da pessoa.'), parametro('equipamento', 'texto', 'Identificador do equipamento cadastrado.')],
      'equipamento_associado', (b, v) => ({ pessoa: b.pessoas.associarOpcaoEquipamento(v.id, v.equipamento) })), {
      origens: { id: 'referencia', equipamento: 'referencia' },
      referencias: { id: 'modelo.pessoa', equipamento: 'modelo.equipamento' },
    }),

    naVoz(naTui(operacao('equipe_criar', ['equipe', 'criar'], 'Cria uma equipe sem integrantes.',
      [ID_DERIVAVEL('Identificador da equipe.'), opcional(parametro('codigo', 'texto', 'Código curto da equipe; sem ele, o ID.')),
        NOME('Nome da equipe.')],
      'equipe_criada', (b, v) => {
        const id = idDoCadastro(v, (candidato) => b.equipes.consultarEquipe(candidato));
        return { equipe: b.equipes.criarEquipe({ id, codigo: v.codigo ?? id, nome: v.nome, integrantes: [] }) };
      })), {
      origens: { id: 'local', codigo: 'trecho', nome: 'trecho' }, cria: 'modelo.equipe',
    }),
    naVoz(naTui(operacao('equipe_consultar', ['equipe', 'consultar'], 'Consulta uma equipe e seus integrantes.',
      [ID('Identificador da equipe.')],
      'lido', (b, v) => { const equipe = b.equipes.consultarEquipe(v.id); return equipe && { equipe }; })),
    { origens: { id: 'referencia' }, referencias: { id: 'modelo.equipe' } }),
    naVoz(naTui(operacao('equipe_adicionar_integrante', ['equipe', 'adicionar-integrante'], 'Adiciona uma pessoa à equipe, com um papel habitual opcional.',
      [ID('Identificador da equipe.'), parametro('pessoa', 'texto', 'Identificador da pessoa cadastrada.'),
        opcional(parametro('papel', 'texto', 'Papel habitual do integrante na equipe.'))],
      'integrante_adicionado', (b, v, { podeAtribuirAdministrador }) => {
        exigirPermissaoDoPerfil(v.papel, podeAtribuirAdministrador);
        return { equipe: b.equipes.adicionarIntegrante(v.id, v.pessoa, v.papel ? [v.papel] : []) };
      })), {
      origens: { id: 'referencia', pessoa: 'referencia', papel: 'referencia' },
      referencias: { id: 'modelo.equipe', pessoa: 'modelo.pessoa', papel: 'modelo.papel' },
    }),
    naVoz(naTui(operacao('equipe_listar', ['equipe', 'listar'], 'Lista as equipes cadastradas.', [],
      'lido', (b) => ({ equipes: b.equipes.listarEquipes() }))), { origens: {} }),
    naVoz(naTui(operacao('equipe_atualizar', ['equipe', 'atualizar'], 'Altera o código e/ou o nome de uma equipe.',
      [ID('Identificador da equipe.'), opcional(parametro('codigo', 'texto', 'Novo código.')), opcional(NOME('Novo nome.'))],
      'equipe_atualizada', (b, v) => ({
        equipe: b.equipes.atualizarEquipe(v.id, {
          ...(v.codigo === undefined ? {} : { codigo: v.codigo }), ...(v.nome === undefined ? {} : { nome: v.nome }),
        }),
      }))), {
      origens: { id: 'referencia', codigo: 'trecho', nome: 'trecho' }, referencias: { id: 'modelo.equipe' },
    }),
    naVoz(naTui(operacao('equipe_remover_integrante', ['equipe', 'remover-integrante'], 'Remove um integrante da equipe, sem excluir a pessoa.',
      [ID('Identificador da equipe.'), parametro('pessoa', 'texto', 'Identificador do integrante.')],
      'integrante_removido', (b, v, { podeAtribuirAdministrador }) => {
        const integrante = b.equipes.consultarEquipe(v.id).integrantes.find(({ pessoa }) => pessoa === v.pessoa);
        for (const papel of integrante?.papeis ?? []) exigirPermissaoDoPerfil(papel, podeAtribuirAdministrador);
        return { equipe: b.equipes.removerIntegrante(v.id, v.pessoa) };
      })), {
      origens: { id: 'referencia', pessoa: 'referencia' },
      referencias: { id: 'modelo.equipe', pessoa: 'modelo.pessoa' },
    }),
    naVoz(naTui(operacao('equipe_excluir', ['equipe', 'excluir'], 'Exclui a equipe e seus vínculos de integrantes, sem excluir pessoas.',
      [ID('Identificador da equipe.')],
      'equipe_excluida', (b, v, { podeAtribuirAdministrador }) => {
        const equipe = b.equipes.consultarEquipe(v.id);
        for (const integrante of equipe?.integrantes ?? []) {
          for (const papel of integrante.papeis ?? []) exigirPermissaoDoPerfil(papel, podeAtribuirAdministrador);
        }
        return b.equipes.excluirEquipe(v.id) ? { id: v.id } : undefined;
      })), {
      origens: { id: 'referencia' }, referencias: { id: 'modelo.equipe' },
    }),

    naVoz(naTui(operacao('equipamento_cadastrar', ['equipamento', 'cadastrar'], 'Cadastra um equipamento com uma porta embutida.',
      [ID_DERIVAVEL('Identificador do equipamento.'), parametro('tipo', 'texto', 'Tipo do equipamento.'), NOME('Nome do equipamento.'),
        parametro('porta', 'texto', 'Código da porta embutida.'),
        parametro('funcao-audio', 'enum', 'Função de áudio da porta.', { valores: ['entrada', 'saida', 'ambas'] }),
        ...ATRIBUTOS_EQUIPAMENTO],
      'equipamento_cadastrado', (b, v) => ({
        equipamento: b.equipamentos.cadastrarEquipamento({
          id: idDoCadastro(v, (id) => b.equipamentos.consultarEquipamento(id)), tipo: v.tipo, nome: v.nome, portas: [{ codigo: v.porta, nome: v.porta, funcaoAudio: v['funcao-audio'] }],
          ...atributosInformados(v),
        }),
      }))), {
      origens: { id: 'local', tipo: 'fechado', nome: 'trecho', porta: 'local', 'funcao-audio': 'local',
        cor: 'trecho', conexao: 'fechado', modelo: 'trecho', fabricante: 'trecho' },
      valores: { tipo: [...TIPOS_EQUIPAMENTO_VOZ] }, cria: 'modelo.equipamento',
    }),
    naVoz(naTui(operacao('equipamento_consultar', ['equipamento', 'consultar'], 'Consulta um equipamento e suas portas.',
      [ID('Identificador do equipamento.')],
      'lido', (b, v) => { const equipamento = b.equipamentos.consultarEquipamento(v.id); return equipamento && { equipamento }; })),
    { origens: { id: 'referencia' }, referencias: { id: 'modelo.equipamento_consultavel' } }),
    naVoz(naTui(operacao('equipamento_atualizar', ['equipamento', 'atualizar'], 'Altera o nome, o tipo e os atributos descritivos de um equipamento.',
      [ID('Identificador do equipamento.'), opcional(NOME('Novo nome.')), opcional(parametro('tipo', 'texto', 'Novo tipo.')),
        ...ATRIBUTOS_EQUIPAMENTO],
      'equipamento_atualizado', (b, v) => ({
        equipamento: b.equipamentos.atualizarEquipamento(v.id, {
          ...(v.nome === undefined ? {} : { nome: v.nome }), ...(v.tipo === undefined ? {} : { tipo: v.tipo }),
          ...atributosInformados(v),
        }),
      }))), {
      // O tipo não muda por voz: a porta e a função de áudio dele não teriam regra.
      origens: { id: 'referencia', nome: 'trecho', tipo: 'local', cor: 'trecho', conexao: 'fechado',
        modelo: 'trecho', fabricante: 'trecho' },
      referencias: { id: 'modelo.equipamento' },
    }),
    naTui(operacao('equipamento_atualizar_porta', ['equipamento', 'atualizar-porta'], 'Altera o nome e/ou a função de áudio de uma porta.',
      [ID('Identificador do equipamento.'), parametro('porta', 'texto', 'Código da porta.'), opcional(NOME('Novo nome da porta.')),
        opcional(parametro('funcao-audio', 'enum', 'Nova função de áudio.', { valores: ['entrada', 'saida', 'ambas'] }))],
      'porta_atualizada', (b, v) => ({
        equipamento: b.equipamentos.atualizarPorta(v.id, v.porta, {
          ...(v.nome === undefined ? {} : { nome: v.nome }),
          ...(v['funcao-audio'] === undefined ? {} : { funcaoAudio: v['funcao-audio'] }),
        }),
      }))),
    naVoz(naTui(operacao('equipamento_listar', ['equipamento', 'listar'], 'Lista os equipamentos ativos; com --inativos inclui os inativos.',
      [opcional(parametro('inativos', 'booleano', 'true para incluir os equipamentos inativos.'))],
      'lido', (b, v) => ({ equipamentos: listarEquipamentos(b, v.inativos === true) }))),
    { origens: { inativos: 'local' } }),
    naVoz(naTui(operacao('equipamento_inativar', ['equipamento', 'inativar'], 'Inativa o equipamento: deixa de ser oferecido em novos eventos e associações; eventos existentes não mudam.',
      [ID('Identificador do equipamento.')],
      'equipamento_inativado', (b, v) => b.equipamentos.inativarEquipamento(v.id))),
    { origens: { id: 'referencia' }, referencias: { id: 'modelo.equipamento' } }),
    naVoz(naTui(operacao('equipamento_reativar', ['equipamento', 'reativar'], 'Reativa um equipamento inativo.',
      [ID('Identificador do equipamento.')],
      'equipamento_reativado', (b, v) => b.equipamentos.reativarEquipamento(v.id))),
    { origens: { id: 'referencia' }, referencias: { id: 'modelo.equipamento_inativo' } }),

    ...catalogoVinculosEntrada(mesa),
    ...catalogoVinculosRetorno(mesa),
    ...catalogoConexoesPortas(),
    ...catalogoFichas(),
    ...catalogoVinculosEmLote(),

    ...catalogoEtapasEvento(),
    naVoz(naTui(operacao('evento_criar', ['evento', 'criar'], 'Cria um evento, com um participante opcional.',
      [ID_DERIVAVEL('Identificador do evento.'), NOME('Nome do evento, único.'),
        opcional(parametro('pessoa', 'texto', 'Pessoa participante cadastrada.')),
        opcional(parametro('papel', 'texto', 'Papel do participante no evento.'))],
      'evento_criado', (b, informado, { podeAtribuirAdministrador }) => {
        const v = { ...informado, id: idDoCadastro(informado,
          (id) => id !== CONTEXTO_EVENTO_PADRAO && b.eventos.consultarEvento(id)) };
        if (v.id === CONTEXTO_EVENTO_PADRAO) throw new RangeError('id_reservado');
        if (v.papel === ID_PAPEL_ADMINISTRADOR) {
          prepararPerfilAdministrador({ pessoa: v.pessoa }, { ...b, podeAtribuirAdministrador });
        }
        const evento = b.eventos.criarEvento({
          id: v.id,
          nome: v.nome,
          participantes: v.pessoa
            ? [{ id: `${v.id}-${v.pessoa}`, evento: v.id, pessoa: v.pessoa, papeis: v.papel ? [v.papel] : [] }]
            : [],
        });
        return { evento };
      })), {
      origens: { id: 'local', nome: 'trecho', pessoa: 'local', papel: 'local' }, cria: 'modelo.evento',
    }),
    naVoz(naTui(operacao('evento_consultar', ['evento', 'consultar'], 'Consulta um evento, participantes e usos de equipamento.',
      [ID('Identificador do evento.')],
      'lido', (b, v) => {
        if (v.id === CONTEXTO_EVENTO_PADRAO) return b.eventos.consultarEventoComRevisao(v.id);
        const evento = b.eventos.consultarEvento(v.id);
        return evento && { evento };
      })), { origens: { id: 'referencia' }, referencias: { id: 'modelo.evento' } }),
    naVoz(naTui(operacao('evento_listar', ['evento', 'listar'], 'Lista os eventos, com identificador e nome.', [],
      'lido', (b) => ({ eventos: b.eventos.listarEventos() }))), { origens: {} }),
    naVoz(naTui(operacao('evento_atualizar', ['evento', 'atualizar'], 'Define ou altera o nome de um evento.',
      [ID('Identificador do evento.'), NOME('Novo nome, único.')],
      'evento_atualizado', (b, v) => ({ evento: b.eventos.atualizarEvento(v.id, { nome: v.nome }) }))), {
      origens: { id: 'referencia', nome: 'trecho' }, referencias: { id: 'modelo.evento' },
    }),
    naVoz(naTui(operacao('evento_adicionar_participante', ['evento', 'adicionar-participante'], 'Adiciona um participante à escala do evento.',
      [ID('Identificador do evento.'), parametro('pessoa', 'texto', 'Pessoa cadastrada.'),
        opcional(parametro('papel', 'texto', 'Papel do participante no evento.')),
        opcional(parametro('retorno-digital', 'inteiro', 'Número informado do retorno digital.', { minimo: 1 }))],
      'participante_adicionado', (b, v, { podeAtribuirAdministrador }) => {
        if (v.papel === ID_PAPEL_ADMINISTRADOR) {
          prepararPerfilAdministrador({ pessoa: v.pessoa }, { ...b, podeAtribuirAdministrador });
        }
        const evento = b.eventos.adicionarParticipante(v.id, {
          id: v.id + '-' + v.pessoa, pessoa: v.pessoa, papeis: v.papel ? [v.papel] : [],
          ...(v['retorno-digital'] === undefined ? {} : { retornoDigital: v['retorno-digital'] }),
        });
        return { evento };
      })), {
      referenciaOpcional: 'id',
      origens: { id: 'referencia', pessoa: 'referencia', papel: 'referencia', 'retorno-digital': 'local' },
      referencias: { id: 'modelo.evento', pessoa: 'modelo.pessoa', papel: 'modelo.papel' },
    }),
    naVoz(naTui(operacao('evento_adicionar_equipamento', ['evento', 'adicionar-equipamento'], 'Registra o uso de um equipamento no evento.',
      [ID('Identificador do evento.'), parametro('equipamento', 'texto', 'Equipamento cadastrado.'),
        opcional(parametro('pessoa', 'texto', 'Pessoa da escala que usa o equipamento.')), canalUso],
      'equipamento_adicionado', (b, v, { terminal }) => ({
        evento: b.eventos.adicionarUsoEquipamento(v.id, {
          id: idUso(v), equipamento: v.equipamento, ...(v.pessoa ? { participante: idParticipante(b, v, terminal) } : {}),
          ...(v.canal === undefined ? {} : { canal: v.canal }),
        }),
      }))), {
      referenciaOpcional: 'id',
      origens: { id: 'referencia', equipamento: 'referencia', pessoa: 'referencia', canal: 'fechado' },
      referencias: { id: 'modelo.evento', equipamento: 'modelo.equipamento', pessoa: 'modelo.pessoa' },
      valores: { canal: CANAIS_DE_USO },
    }),
    naVoz(naTui(operacao('evento_remover_participante', ['evento', 'remover-participante'], 'Remove um participante da escala; os usos que o citavam ficam sem participante.',
      [ID('Identificador do evento.'), parametro('pessoa', 'texto', 'Pessoa participante.')],
      'participante_removido', (b, v, { terminal, podeAtribuirAdministrador }) => ({
        evento: b.eventos.removerParticipante(v.id, idParticipante(b, v, terminal), { podeAtribuirAdministrador }),
      }))), {
      referenciaOpcional: 'id',
      origens: { id: 'referencia', pessoa: 'referencia' },
      referencias: { id: 'modelo.evento', pessoa: 'modelo.pessoa' },
    }),
    naVoz(naTui(operacao('evento_remover_equipamento', ['evento', 'remover-equipamento'], 'Remove o uso de um equipamento do evento.',
      [ID('Identificador do evento.'), parametro('equipamento', 'texto', 'Equipamento em uso.'), canalUso,
        opcional(parametro('uso', 'texto', 'Identificador gravado do uso; sem ele, valem o equipamento e o canal.'))],
      // O alvo é procurado entre os usos gravados e removido na mesma transação.
      'equipamento_removido', (b, v) => b.relacoesCadastro.emLote(({ eventos }) => {
        const evento = eventos.consultarEvento(v.id);
        return evento && { evento: eventos.removerUsoEquipamento(v.id, usoARemover(evento.usosEquipamento, v)) };
      }))), {
      referenciaOpcional: 'id',
      origens: { id: 'referencia', equipamento: 'referencia', canal: 'fechado', uso: 'local' },
      referencias: { id: 'modelo.evento', equipamento: 'modelo.equipamento' },
      valores: { canal: CANAIS_DE_USO },
    }),
    naVoz(naTui(operacao('evento_selecionar', ['evento', 'selecionar'], 'Define o evento atual, usado como contexto da ACL.',
      [ID('Identificador do evento.')],
      ['evento_selecionado', 'inalterado'], (b, v) => b.calendario.selecionar(v.id))),
    { origens: { id: 'referencia' }, referencias: { id: 'modelo.evento' } }),
    naVoz(naTui(operacao('evento_atual', ['evento', 'atual'], 'Consulta o evento atual e sua origem, com participantes e usos.', [],
      'recuperado', (b, _v, { pedidoEm }) => consultarEventoAtual(b, { pedidoEm }))), { origens: {} }),
    naVoz(naTui(operacao('evento_encerrar', ['evento', 'encerrar'], 'Encerra o evento atual e a ocorrência em andamento.',
      [opcional(parametro('evento', 'texto', 'Evento que se espera encerrar.'))],
      ['evento_encerrado', 'inalterado'], (b, v) => b.calendario.encerrar(v))),
    { origens: { evento: 'referencia' }, referencias: { evento: 'modelo.evento' } }),
    ...catalogoOcorrenciasEvento().map(naTui).map((registro) => (registro.id === 'evento_ocorrencia_listar'
      ? naVoz(registro, { origens: { de: 'local', ate: 'local', evento: 'referencia' },
        referencias: { evento: 'modelo.evento' } }) : registro)),
    ...catalogoLimiteEvento().map(naTui),
    ...catalogoPalavraAviso().map(naTui),
    ...catalogoConfiguracoes().map(naTui),
    naVoz(naTui(operacao('evento_excluir', ['evento', 'excluir'], 'Exclui o evento com seus participantes e usos.',
      [ID('Identificador do evento.')],
      'evento_excluido', (b, v, { podeAtribuirAdministrador }) => {
        const evento = b.eventos.consultarEvento(v.id);
        for (const participante of evento?.participantes ?? []) {
          for (const papel of participante.papeis ?? []) exigirPermissaoDoPerfil(papel, podeAtribuirAdministrador);
        }
        return b.eventos.excluirEvento(v.id) ? { id: v.id } : undefined;
      })), {
      origens: { id: 'referencia' }, referencias: { id: 'modelo.evento' },
    }),
  ];
  const permissoes = permissoesDaAcl(registros.filter(({ autorizar }) => autorizar === autorizarGestao));
  const alvoAcl = [
    papel, parametro('permissao', 'enum', 'Permissão da ACL.', { valores: permissoes.map(item => item.permissao) }),
    parametro('alcance', 'texto', 'proprio_retorno, proprio_canal, qualquer ou fixo.'),
    opcional(parametro('evento', 'texto', 'Evento da regra. Sem evento, vale em todos.')),
    opcional(mesa),
    ...['canal', 'saida', 'destino', 'efeito', 'grupo', 'fonte'].map(nome =>
      opcional(parametro(nome, 'texto', 'Identificador do alvo fixo.'))),
    parametro('revisao', 'inteiro', 'Revisão retornada pela consulta da ACL.', { minimo: 0 }),
  ];
  const administrar = (acao) => (b, v, { terminal, autorizarAclVoz }) => ehTerminalLocal(terminal)
    ? administrarConcessoesLocais(b, terminal, acao, v, permissoes)
    : administrarConcessoesAutorizadas(b, acao, v, permissoes, () => autorizarAclVoz?.(acao, v) === true);
  const exposicaoAcl = {
    origens: { papel: 'referencia', permissao: 'fechado', alcance: 'fechado', evento: 'referencia', mesa: 'local',
      canal: 'local', saida: 'local', destino: 'local', efeito: 'local', grupo: 'local', fonte: 'local', revisao: 'local' },
    referencias: { papel: 'modelo.papel', evento: 'modelo.evento' }, valores: { alcance: ['qualquer'] }, revisao: true,
  };
  return [
    naTui(operacao('acl_permissoes', ['acl', 'permissoes'], 'Lista as permissões e seus alcances.', [], 'consultado',
      () => ({ permissoes }))),
    naTui(operacao('acl_consultar', ['acl', 'consultar'], 'Consulta as concessões do papel em todos os eventos.',
      [papel], 'consultado', administrar('consultar'))),
    naVoz(naTui(operacao('acl_conceder', ['acl', 'conceder'], 'Concede uma permissão ao perfil.',
      alvoAcl, ['alterada', 'inalterada'], administrar('conceder'))), exposicaoAcl),
    naVoz(naTui(operacao('acl_revogar', ['acl', 'revogar'], 'Revoga uma concessão exata do perfil.',
      alvoAcl, ['alterada', 'inalterada'], administrar('revogar'))), exposicaoAcl),
    ...registros,
  ];
}

/** Vínculo equipamento e entrada da mesa, na CLI e no terminal; não comanda a mesa. */
function catalogoVinculosEntrada(mesa) {
  const revisao = parametro('revisao', 'inteiro', 'Revisão dos vínculos retornada pela consulta.', { minimo: 0 });
  const item = [mesa, parametro('equipamento', 'texto', 'Equipamento cadastrado.'),
    parametro('porta', 'texto', 'Código da porta de saída do equipamento.')];
  return [
    naVoz(naTui(operacao('vinculo_entrada_consultar', ['instalacao', 'vinculo', 'consultar'],
      'Consulta os vínculos com a entrada da mesa e a relação com o patch observado.',
      [mesa], 'lido', (b, v) => b.vinculosEntrada.consultar(v.mesa))), { origens: { mesa: 'local' } }),
    naVoz(naTui(operacao('vinculo_entrada_definir', ['instalacao', 'vinculo', 'definir'],
      'Declara a entrada física e/ou o canal da porta de um equipamento; substitui o vínculo anterior.',
      [...item,
        opcional(parametro('entrada', 'inteiro', 'Entrada física da mesa.', { minimo: 1, maximo: 20 })),
        opcional(parametro('canal', 'inteiro', 'Canal da mesa informado.', { minimo: 1, maximo: 24 })),
        revisao],
      ['vinculo_salvo', 'inalterado'], (b, v) => b.vinculosEntrada.definir(v))), {
      origens: { mesa: 'local', equipamento: 'referencia', porta: 'local', entrada: 'fechado', canal: 'fechado',
        revisao: 'local' },
      referencias: { equipamento: 'modelo.equipamento' }, revisao: true,
    }),
    naVoz(naTui(operacao('vinculo_entrada_remover', ['instalacao', 'vinculo', 'remover'], 'Remove o vínculo da porta de um equipamento.',
      [...item, revisao], 'vinculo_removido', (b, v) => b.vinculosEntrada.remover(v))), {
      origens: { mesa: 'local', equipamento: 'referencia', porta: 'local', revisao: 'local' },
      referencias: { equipamento: 'modelo.equipamento' }, revisao: true,
    }),
  ];
}

/** Vínculo equipamento e auxiliar da mesa; não comanda a mesa. */
function catalogoVinculosRetorno(mesa) {
  const revisao = parametro('revisao', 'inteiro', 'Revisão dos vínculos retornada pela consulta.', { minimo: 0 });
  const equipamento = parametro('equipamento', 'texto', 'Equipamento de retorno cadastrado, como fone ou caixa.');
  const auxiliar = (nome, descricao) => parametro(nome, 'inteiro', descricao, { minimo: 1, maximo: 10 });
  const referencias = { equipamento: 'modelo.equipamento' };
  return [
    naVoz(naTui(operacao('vinculo_retorno_consultar', ['instalacao', 'retorno', 'consultar'],
      'Consulta os auxiliares da mesa que alimentam cada equipamento de retorno.',
      [mesa], 'consultado', (b, v) => {
        const lido = b.vinculosRetorno.consultar(v.mesa);
        return lido.estado ? lido : { estado: 'consultado', ...lido };
      })), { origens: { mesa: 'local' } }),
    naVoz(naTui(operacao('vinculo_retorno_definir', ['instalacao', 'retorno', 'definir'],
      'Declara o auxiliar da mesa que alimenta o fone, transmissor ou caixa de retorno; substitui o anterior.',
      [mesa, equipamento, auxiliar('auxiliar', 'Auxiliar da mesa; no estéreo, o primeiro.'),
        opcional(auxiliar('auxiliar-direito', 'Segundo auxiliar, somente no retorno estéreo.')), revisao],
      ['vinculo_salvo', 'inalterado'], (b, { auxiliar: primeiro, 'auxiliar-direito': segundo, ...v }) =>
        b.vinculosRetorno.definir({ ...v, auxiliares: segundo === undefined ? [primeiro] : [primeiro, segundo] }))), {
      origens: { mesa: 'local', equipamento: 'referencia', auxiliar: 'fechado', 'auxiliar-direito': 'fechado',
        revisao: 'local' },
      referencias, revisao: true,
    }),
    naVoz(naTui(operacao('vinculo_retorno_remover', ['instalacao', 'retorno', 'remover'],
      'Remove o vínculo de retorno de um equipamento.', [mesa, equipamento, revisao],
      'vinculo_removido', (b, v) => b.vinculosRetorno.remover(v))), {
      origens: { mesa: 'local', equipamento: 'referencia', revisao: 'local' }, referencias, revisao: true,
    }),
  ];
}

/** Fichas com os vínculos nos dois sentidos, lidas da tabela de relações. */
function catalogoFichas() {
  return ['pessoa', 'equipamento', 'evento', 'papel', 'equipe'].map((tipo) => naVoz(naTui(operacao(tipo + '_vinculos_consultar',
    [tipo, 'vinculos'], `Consulta a ficha de ${tipo} com os vínculos nos dois sentidos.`, [ID(`Identificador de ${tipo}.`)],
    'lido', (b, v) => consultarVinculos({
      retrato: b.relacoesCadastro, eventoAtual: () => eventoEmUso(b),
      etapas: (evento) => b.etapas.executar('listar', { evento }, () => true),
    }, { tipo, id: v.id }))), { origens: { id: 'referencia' },
    referencias: { id: tipo === 'equipamento' ? 'modelo.equipamento_consultavel' : 'modelo.' + tipo } }));
}

/** Vínculos em lote, um par de sentidos por relação; fora da voz. */
function catalogoVinculosEmLote() {
  const lista = (nome, descricao) => opcional(parametro(nome, 'lista', descricao));
  const habitual = opcional(parametro('papel-habitual', 'booleano', 'Entrar com o único papel habitual da pessoa.'));
  const vinculo = (tipo, outro, plural, caso, extras = []) => naTui(operacao(
    `${tipo}_vincular_${plural}`, [tipo, `vincular-${plural}`], `Vincula e desvincula ${plural} no cadastro de ${tipo}.`,
    [ID(`Identificador de ${tipo}.`), lista('adicionar', `IDs de ${outro} a vincular.`),
      lista('remover', `IDs de ${outro} a desvincular.`), ...extras],
    ['vinculado', 'inalterado'], (b, v, { podeAtribuirAdministrador }) => caso({ ...b.relacoesCadastro, podeAtribuirAdministrador },
      { id: v.id, adicionar: v.adicionar, remover: v.remover, papelHabitual: v['papel-habitual'] })));
  return [
    vinculo('evento', 'pessoa', 'pessoas', vincularPessoasAoEvento, [habitual]),
    vinculo('pessoa', 'evento', 'eventos', vincularEventosAPessoa, [habitual]),
    vinculo('pessoa', 'equipamento', 'equipamentos', vincularEquipamentosAPessoa),
    vinculo('equipamento', 'pessoa', 'pessoas', vincularPessoasAoEquipamento),
    vinculo('pessoa', 'papel', 'papeis', vincularPapeisAPessoa),
    vinculo('papel', 'pessoa', 'pessoas', vincularPessoasAoPapel),
    vinculo('equipe', 'pessoa', 'pessoas', vincularPessoasAEquipe),
    vinculo('pessoa', 'equipe', 'equipes', vincularEquipesAPessoa),
    naTui(operacao('evento_definir_papeis', ['evento', 'definir-papeis'], 'Substitui os papéis de um participante.',
      [parametro('evento', 'texto', 'Identificador do evento.'), parametro('pessoa', 'texto', 'Pessoa participante.'),
        lista('papeis', 'IDs dos papéis; sem eles, a lista fica vazia.')],
      ['vinculado', 'inalterado'], (b, v, { podeAtribuirAdministrador }) =>
        definirPapeisNoEvento({ ...b.relacoesCadastro, podeAtribuirAdministrador }, v))),
  ];
}

/** Conexões externas entre portas; o registro não comanda a mesa. */
function catalogoConexoesPortas() {
  const texto = (nome, descricao) => parametro(nome, 'texto', descricao);
  const extremidades = [texto('equipamento-a', 'Equipamento da primeira extremidade.'),
    texto('porta-a', 'Código da porta da primeira extremidade.'),
    texto('equipamento-b', 'Equipamento da segunda extremidade.'),
    texto('porta-b', 'Código da porta da segunda extremidade.')];
  const par = (v) => ({ extremidadeA: { equipamento: v['equipamento-a'], porta: v['porta-a'] },
    extremidadeB: { equipamento: v['equipamento-b'], porta: v['porta-b'] } });
  const acao = (nome, descricao, parametros, sucesso, executar) => naTui(operacao('conexao_portas_' + nome,
    ['instalacao', 'portas', nome], descricao, parametros, sucesso, executar));
  return [
    naVoz(acao('consultar', 'Consulta as conexões entre portas, de um equipamento ou de todos.',
      [opcional(texto('equipamento', 'Equipamento; sem ele, todas as conexões.'))],
      'lido', (b, v) => consultarConexoesPortas(b.conexoesPortas, v)), {
      origens: { equipamento: 'referencia' }, referencias: { equipamento: 'modelo.equipamento_consultavel' },
    }),
    naVoz(acao('conectar', 'Registra a conexão entre duas portas; não comanda a mesa.',
      [...extremidades, opcional(parametro('sentido', 'enum', 'Sentido do sinal; sem ele, desconhecido.',
        { valores: [...SENTIDOS_SINAL] }))],
      'portas_conectadas', (b, v, contexto) => conectarPortas(b.conexoesPortas, { ...par(v), sentidoSinal: v.sentido },
        () => ehTerminalLocal(contexto.terminal) || contexto.permitirCadastro?.('conexao_portas_conectar') === true)), {
      origens: { 'equipamento-a': 'referencia', 'porta-a': 'referencia', 'equipamento-b': 'referencia',
        'porta-b': 'referencia', sentido: 'local' },
      referencias: { 'equipamento-a': 'modelo.equipamento_consultavel', 'porta-a': 'modelo.porta_equipamento',
        'equipamento-b': 'modelo.equipamento_consultavel', 'porta-b': 'modelo.porta_equipamento' },
    }),
    acao('desconectar', 'Remove o registro da conexão entre duas portas.', extremidades,
      'portas_desconectadas', (b, v) => desconectarPortas(b.conexoesPortas, par(v))),
  ];
}

/** Calendário e limite na CLI e no terminal; na voz, só a listagem (calendario.md). */
function catalogoOcorrenciasEvento() {
  const evento = parametro('evento', 'texto', 'Identificador do evento.');
  const id = ID('Identificador estável da ocorrência.');
  const inicio = parametro('inicio', 'texto', 'Início local, AAAA-MM-DDTHH:MM.');
  const fim = parametro('fim', 'texto', 'Fim local, AAAA-MM-DDTHH:MM.');
  const revisao = parametro('revisao', 'inteiro', 'Revisão da ocorrência retornada pela listagem.', { minimo: 1 });
  const dia = (nome, descricao) => parametro(nome, 'texto', descricao);
  const acao = (nome, descricao, parametros, sucesso, executar) => operacao('evento_ocorrencia_' + nome,
    ['evento', 'ocorrencia', nome], descricao, parametros, sucesso, executar);
  return [
    acao('criar', 'Marca uma data em que o evento vale.', [evento, id, inicio, fim],
      'ocorrencia_criada', (b, v) => ({ ocorrencia: b.calendario.criarOcorrencia(v) })),
    acao('alterar', 'Altera o início e/ou o fim de uma ocorrência.', [id, revisao, opcional(inicio), opcional(fim)],
      ['ocorrencia_alterada', 'inalterada'], (b, v) => b.calendario.alterarOcorrencia(v)),
    acao('remover', 'Remove uma ocorrência que não está em andamento.', [id, revisao],
      'ocorrencia_removida', (b, v) => ({ ocorrencia: b.calendario.removerOcorrencia(v) })),
    acao('listar', 'Lista as ocorrências que cruzam o período.',
      [dia('de', 'Primeiro dia, AAAA-MM-DD.'), dia('ate', 'Último dia, AAAA-MM-DD.'), opcional(evento)],
      'lido', (b, v) => ({ ocorrencias: b.calendario.listarOcorrencias(v) })),
  ];
}

function catalogoLimiteEvento() {
  const acao = (nome, descricao, parametros, sucesso, executar) => operacao('instalacao_limite_evento_' + nome,
    ['instalacao', 'limite-evento', nome], descricao, parametros, sucesso, executar);
  return [
    acao('consultar', 'Consulta as horas sem pedido que encerram um evento sem data.', [],
      'lido', (b) => ({ limite: b.calendario.consultarLimite() })),
    acao('definir', 'Define as horas sem pedido que encerram um evento sem data.',
      [parametro('horas', 'inteiro', 'Horas sem nenhum pedido.', { minimo: 1 }),
        parametro('revisao', 'inteiro', 'Revisão retornada pela consulta, zero antes da primeira definição.', { minimo: 0 })],
      ['limite_salvo', 'inalterado'], (b, v) => b.calendario.definirLimite(v)),
  ];
}

/** Palavra de aviso da instalação, na CLI e no terminal; fora da voz (origem-voz.md). */
function catalogoPalavraAviso() {
  const acao = (nome, descricao, parametros, sucesso, executar) => operacao('instalacao_palavra_aviso_' + nome,
    ['instalacao', 'palavra-aviso', nome], descricao, parametros, sucesso, executar);
  return [
    acao('consultar', 'Consulta a palavra que antecede um comando de voz.', [],
      'lido', (b) => ({ aviso: b.palavraDeAviso.consultar() })),
    acao('definir', 'Define o início ou o fim do comando, de uma a cinco palavras.',
      [opcional(parametro('palavra', 'texto', 'Palavra de aviso, por exemplo "mesa de som".')),
        opcional(parametro('fim', 'texto', 'Expressão para encerrar, por exemplo "fim do pedido".')),
        parametro('revisao', 'inteiro', 'Revisão retornada pela consulta, zero antes da primeira definição.', { minimo: 0 })],
      ['palavra_salva', 'inalterado'], (b, v) => {
        const { estado, ...aviso } = b.palavraDeAviso.definir(v);
        return { estado, aviso };
      }),
  ];
}

const camposServico = {
  python: 'python', modelo: 'modelo', 'confianca-minima': 'confiancaMinima', 'maximo-acoes': 'maximoAcoes',
  'limiar-sim': 'limiarSim', 'limiar-nao': 'limiarNao', passo: 'passo',
  'nivel-master': 'nivelMaster', 'passo-master': 'passoMaster', 'nivel-auxiliares': 'nivelAuxiliares',
  'passo-auxiliares': 'passoAuxiliares', 'excecoes-auxiliares': 'excecoesAuxiliares',
  'atraso-maximo-s': 'atrasoMaximoS', 'duracao-maxima-s': 'duracaoMaximaS', 'silencio-maximo-s': 'silencioMaximoS',
};

function descreverServico(servico, contexto) {
  if (contexto.descreverServicoVoz) return contexto.descreverServicoVoz(servico);
  const { credencialJev, origemCredencialJev } = contexto.consultarCredencialJev?.()
    ?? { credencialJev: contexto.credencialJev ?? 'ausente', origemCredencialJev: null };
  return { ...descreverServicoVoz(servico, credencialJev), origemCredencialJev };
}

function consultarServico(banco, contexto) {
  if (!banco.servicoVoz) throw new RangeError('armazenamento_sem_suporte');
  return { ...descreverServico(banco.servicoVoz.consultar(), contexto), limitesSugeridos: { ...LIMITES_SUGERIDOS } };
}

function consultarConfiguracoes(banco, contexto) {
  const servico = consultarServico(banco, contexto);
  const consultas = {
    conexoes: () => listarEquipamentos(banco).filter(ehEquipamentoMesa)
      .map(({ id, nome, rotulo }) => {
        const conexao = banco.conexaoMesa.consultar(id) ?? null;
        return { mesa: id, nome, rotulo, conexao, ...(conexao && { simulada: ehEnderecoDesteComputador(conexao.endereco) }) };
      }),
    aviso: () => banco.palavraDeAviso.consultar(),
    limite: () => banco.calendario.consultarLimite(),
    servico: () => servico,
  };
  return { configuracoes: Object.fromEntries(CONFIGURACOES_INSTALACAO.map((nome) => [nome, consultas[nome]()])) };
}

function definirServico(banco, { revisao, limpar = [], ...valores }, contexto) {
  if (!banco.servicoVoz) throw new RangeError('armazenamento_sem_suporte');
  const nomeDe = (nome) => Object.hasOwn(camposServico, nome) ? camposServico[nome] : undefined;
  const campos = Object.fromEntries(Object.entries(valores).map(([nome, valor]) => [nomeDe(nome), valor]));
  const { estado, servico } = banco.servicoVoz.definir({ revisao, limpar: limpar.map(nomeDe), ...campos });
  return { estado, servico: descreverServico(servico, contexto) };
}

function catalogoConfiguracoes() {
  const pontos = (nome, descricao) => parametro(nome, 'inteiro', descricao, { minimo: 1, maximo: 100 });
  const fracao = (nome, descricao) => parametro(nome, 'numero', descricao, { minimo: 0, maximo: 1 });
  const campos = [
    parametro('python', 'texto', 'Caminho do executável Python.'),
    parametro('modelo', 'texto', 'Pasta do modelo de transcrição.'),
    fracao('confianca-minima', 'Confiança mínima de 0 a 1.'),
    parametro('maximo-acoes', 'inteiro', 'Campo legado, sem efeito na voz.', { minimo: 1 }),
    fracao('limiar-sim', 'Limiar de sim, maior que o de não.'),
    fracao('limiar-nao', 'Limiar de não, menor que o de sim.'),
    parametro('passo', 'inteiro', 'Passo em pontos.', { minimo: 1, maximo: 100 }),
    pontos('nivel-master', 'Nível máximo de um canal na master, por voz.'),
    pontos('passo-master', 'Mudança na master que a voz faz sem pedir confirmação.'),
    pontos('nivel-auxiliares', 'Nível máximo de um canal nos auxiliares, por voz.'),
    pontos('passo-auxiliares', 'Mudança nos auxiliares que a voz faz sem pedir confirmação.'),
    parametro('excecoes-auxiliares', 'texto', 'Auxiliar com limite próprio: auxiliar=nível/passo. Exemplo: 3=80/15, 5=60.'),
    parametro('atraso-maximo-s', 'inteiro', 'Segundos após a fala em que o pedido ainda vale.', { minimo: 3, maximo: 300 }),
    parametro('duracao-maxima-s', 'inteiro', 'Duração máxima do pedido com palavra de fim, em segundos.', { minimo: 10, maximo: 900 }),
    parametro('silencio-maximo-s', 'inteiro', 'Silêncio que cancela o pedido com palavra de fim, em segundos.', { minimo: 5, maximo: 300 }),
    parametro('limpar', 'lista', 'Campos a limpar, separados por vírgula.'),
  ];
  return [
    operacao('instalacao_configuracoes_consultar', ['instalacao', 'configuracoes', 'consultar'],
      'Consulta as configurações da instalação.', [], 'lido', (b, _v, c) => consultarConfiguracoes(b, c)),
    operacao('instalacao_servico_voz_consultar', ['instalacao', 'servico-voz', 'consultar'],
      'Consulta os caminhos e limites do serviço de voz.', [], 'lido', (b, _v, c) => ({ servico: consultarServico(b, c) })),
    operacao('instalacao_servico_voz_definir', ['instalacao', 'servico-voz', 'definir'],
      'Altera os campos informados do serviço de voz.',
      [parametro('revisao', 'inteiro', 'Revisão atual ou zero para criar.', { minimo: 0 }), ...campos.map(opcional)],
      ['servico_salvo', 'inalterado'], definirServico),
  ].map((registro) => ({ ...registro, autorizar: (_pedido, contexto) => ehTerminalLocal(contexto?.terminal) }));
}

function catalogoEtapasEvento() {
  const evento = parametro('evento', 'texto', 'Identificador do evento da etapa.');
  const atual = opcional(parametro('evento', 'texto', 'Evento que se espera ser o atual.'));
  const id = ID('Identificador estável da etapa no evento.');
  const nome = NOME('Nome da etapa.');
  const posicao = parametro('posicao', 'inteiro', 'Ordem de carregamento na etapa; a menor primeiro.', { minimo: 1 });
  const mesa = parametro('mesa', 'texto', 'Identificador da mesa cadastrada.');
  const tipo = parametro('tipo', 'enum', 'cue ou snapshot.', { valores: [...TIPOS_CONFIGURACAO] });
  const show = parametro('show', 'texto', 'Nome do show na mesa.');
  const item = parametro('nome', 'texto', 'Nome da cue ou do snapshot na mesa.');
  const papel = opcional(parametro('papel', 'texto', 'Papel da participação; informe este ou a pessoa.'));
  const pessoa = opcional(parametro('pessoa', 'texto', 'Pessoa da escala; informe esta ou o papel.'));
  const perfil = parametro('perfil', 'texto', 'Identificador do papel pelo qual se vale nesta etapa.');
  const revisao = [
    parametro('encarnacao', 'inteiro', 'Encarnação do evento retornada pela consulta.', { minimo: 1 }),
    parametro('revisao', 'inteiro', 'Contador da revisão retornada pela consulta.', { minimo: 0 }),
  ];
  const registrar = ([acao, descricao, parametros, sucesso]) => naTui(operacao('evento_etapa_' + acao,
    ['evento', 'etapa', acao.replace('_', '-')], descricao, parametros, sucesso, (banco, valores, contexto) => {
      // A voz chega sem identidade de terminal: nela vale a concessão que a composição conferiu.
      const autorizado = () => ehTerminalLocal(contexto.terminal)
        || contexto.permitirCadastro?.('evento_etapa_' + acao) === true;
      const falha = () => ({ estado: 'recusado', motivo: 'falha_persistencia' });
      const permissoes = { podeAtribuirAdministrador: contexto.podeAtribuirAdministrador };
      const etapas = (nome, pedido) => banco.etapas.executar(nome, pedido, autorizado, permissoes);
      try {
        // A troca carrega na mesa o que a etapa vinculou; é a única ação de etapa que espera.
        if (acao === 'trocar') {
          return trocarEtapaComConfiguracoes(valores, { etapas, ...portasDeCarregamento(contexto) }).catch(falha);
        }
        if (acao === 'criar' && valores.id === undefined) {
          const lista = etapas('listar', { evento: valores.evento });
          if (lista.estado !== 'lido') return lista;
          const derivado = idDoCadastro(valores, (id) => lista.etapas.some((etapa) => etapa.id === id));
          return etapas(acao, { ...valores, id: derivado });
        }
        if (acao !== 'consultar') return etapas(acao, valores);
        const consultar = () => {
          const resposta = etapas(acao, valores);
          return resposta.estado === 'lido' ? { ...resposta, ...detalhesDaEtapa(banco, resposta.etapa) } : resposta;
        };
        return banco.relacoesCadastro ? banco.relacoesCadastro.ler(consultar) : consultar();
      } catch (erro) {
        if (erro instanceof RangeError && ['nome_invalido', 'id_duplicado', 'acesso_negado'].includes(erro.message)) {
          return recusa(erro);
        }
        return falha();
      }
    }));
  const trocar = registrar(['trocar', 'Troca a etapa atual do evento atual, escolhida pelo nome.',
    [atual, id], ['etapa_trocada', 'inalterada']]);
  return [
    ...[
      ['listar', 'Lista as etapas do evento e indica a atual.', [evento], 'lido'],
      ['consultar', 'Consulta uma etapa do evento.', [evento, id], 'lido'],
      ['atual', 'Consulta a etapa atual do evento atual e o que ela permite.', [atual], 'lido'],
      ['criar', 'Cadastra uma etapa no evento.', [evento, ID_DERIVAVEL(id.descricao), nome, ...revisao], 'alterada'],
      ['renomear', 'Altera o nome da etapa.', [evento, id, nome, ...revisao], ['alterada', 'inalterada']],
      ['excluir', 'Exclui uma etapa sem vínculos ou uso.', [evento, id, ...revisao], 'alterada'],
      ['definir_perfil', 'Na etapa, o papel ou a pessoa passa a valer pelo perfil.',
        [evento, id, papel, pessoa, perfil, ...revisao], ['alterada', 'inalterada']],
      ['remover_perfil', 'Retira da etapa o perfil indicado para um papel ou uma pessoa.',
        [evento, id, papel, pessoa, ...revisao], 'alterada'],
      ['vincular_configuracao', 'Vincula uma cue ou snapshot da mesa à etapa; não carrega nada.',
        [evento, id, posicao, mesa, tipo, show, item, ...revisao], ['alterada', 'inalterada']],
      ['desvincular_configuracao', 'Retira da etapa a configuração de uma posição.', [evento, id, posicao, ...revisao],
        'alterada'],
    ].map((definicao) => {
      const registro = registrar(definicao);
      if (definicao[0] === 'criar') return naVoz(registro, {
        origens: { evento: 'referencia', id: 'local', nome: 'trecho', encarnacao: 'local', revisao: 'local' },
        referencias: { evento: 'modelo.evento' }, revisao: true,
      });
      if (definicao[0] === 'renomear') return naVoz(registro, {
        origens: { evento: 'referencia', id: 'referencia', nome: 'trecho', encarnacao: 'local', revisao: 'local' },
        referencias: { evento: 'modelo.evento', id: 'modelo.etapa_em_evento' }, revisao: true,
      });
      if (definicao[0] === 'listar') return naVoz(registro, {
        origens: { evento: 'referencia' }, referencias: { evento: 'modelo.evento' }, referenciaOpcional: 'evento',
      });
      if (definicao[0] === 'atual') return naVoz(registro, { origens: { evento: 'local' } });
      return registro;
    }),
    naVoz(trocar, { origens: { evento: 'local', id: 'referencia' }, referencias: { id: 'modelo.etapa_evento' } }),
  ];
}
