import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';
import { createElement as h } from 'react';
import { ESLint } from 'eslint';
import { render, cleanup } from 'ink-testing-library';
import { Aplicativo } from '../../src/interfaces/tui/aplicativo.js';
import { criarFronteiraTui } from '../../src/interfaces/tui/fronteira.js';
import { navegar, inicial } from '../../src/interfaces/tui/navegacao.js';
import { classificar } from '../../src/interfaces/tui/desfechos.js';
import { iniciarTui } from '../../src/interfaces/tui-entrada.js';
import { criarFachadaOperacoes } from '../../src/interfaces/dispatch-operacoes.js';
import { criarOperacoesComuns } from '../../src/composicao/terminal.js';
import { criarFachadaPiloto, executarCli } from '../../src/interfaces/cli-leitura.js';
import { contextoOperadorPiloto } from '../../src/aplicacao/operacoes/catalogo-operacoes-piloto.js';
import { abrirBancoJsonTeste, criarBancoJsonTeste } from '../fixtures/banco-local-json.js';
import { consultarVinculos } from '../../src/aplicacao/casos-de-uso/instalacao/index.js';
import { instanteLocal } from '../../src/dominio/eventos/ocorrencia.js';
import { TERMINAL } from "../fixtures/terminal.js";

const SETA_BAIXO = '\x1b[B';
const SETA_CIMA = '\x1b[A';
const ENTER = '\r';
const ESC = '\x1b';
const APAGAR = '\x7f';
const CTRL_C = '\x03';
const DIREITA = '\x1b[C';
const ESQUERDA = '\x1b[D';

const OPERACOES_TUI = ['pessoa_cadastrar', 'pessoa_consultar', 'pessoa_atualizar', 'pessoa_listar',
  'pessoa_inativar', 'pessoa_reativar',
  'conexao_mesa_consultar', 'conexao_mesa_salvar', 'equipamento_cadastrar', 'equipamento_consultar',
  'equipamento_atualizar', 'equipamento_atualizar_porta', 'equipamento_listar', 'equipamento_inativar',
  'equipamento_reativar',
  'equipe_criar', 'equipe_consultar', 'equipe_listar', 'equipe_atualizar', 'equipe_adicionar_integrante',
  'equipe_remover_integrante', 'equipe_excluir',
  'evento_etapa_listar', 'evento_etapa_consultar', 'evento_etapa_criar', 'evento_etapa_renomear', 'evento_etapa_excluir',
  'evento_etapa_atual', 'evento_etapa_trocar', 'evento_etapa_definir_perfil', 'evento_etapa_remover_perfil', 'evento_etapa_vincular_configuracao', 'evento_etapa_desvincular_configuracao',
  'evento_criar', 'evento_atualizar', 'evento_consultar', 'evento_listar', 'evento_adicionar_participante', 'evento_adicionar_equipamento',
  'evento_remover_participante', 'evento_remover_equipamento', 'evento_selecionar', 'evento_atual', 'evento_excluir',
  'evento_encerrar', 'evento_ocorrencia_criar', 'evento_ocorrencia_alterar', 'evento_ocorrencia_remover',
  'evento_ocorrencia_listar', 'instalacao_limite_evento_consultar', 'instalacao_limite_evento_definir',
  'papel_cadastrar', 'papel_consultar', 'papel_listar', 'papel_atualizar', 'papel_excluir',
  'pessoa_associar_papel', 'pessoa_remover_papel', 'acl_permissoes', 'acl_consultar', 'acl_conceder', 'acl_revogar',
  'vinculo_entrada_consultar', 'vinculo_entrada_definir', 'vinculo_entrada_remover', 'instalacao_topologia_consultar',
  'vinculo_retorno_consultar', 'vinculo_retorno_definir', 'vinculo_retorno_remover',
  'conexao_portas_consultar', 'conexao_portas_conectar', 'conexao_portas_desconectar',
  'pessoa_vinculos_consultar', 'equipamento_vinculos_consultar', 'evento_vinculos_consultar', 'papel_vinculos_consultar',
  'equipe_vinculos_consultar',
  'evento_vincular_pessoas', 'pessoa_vincular_eventos', 'pessoa_vincular_equipamentos', 'equipamento_vincular_pessoas',
  'pessoa_vincular_papeis', 'papel_vincular_pessoas', 'equipe_vincular_pessoas', 'pessoa_vincular_equipes',
  'evento_definir_papeis',
  'instalacao_palavra_aviso_consultar', 'instalacao_palavra_aviso_definir',
  'instalacao_configuracoes_consultar', 'instalacao_servico_voz_consultar', 'instalacao_servico_voz_definir',
  'entrada_administrativa_consultar', 'entrada_administrativa_definir', 'entrada_administrativa_remover', 'voz_escutar',
  'entrada_computador_listar', 'entrada_computador_consultar', 'entrada_computador_definir', 'entrada_computador_remover', 'entrada_usb_mesa_consultar',
  'entrada_usb_mesa_definir', 'entrada_usb_mesa_remover', 'historico_consultar_piloto', 'comandos_voz_resumir',
  'registro_voz_consultar', 'registro_voz_definir', 'registro_voz_limpar', 'gravacao_voz_consentir', 'gravacao_voz_revogar',
  'gravacao_voz_consentimentos', 'gravacao_voz_listar', 'gravacao_voz_mostrar', 'gravacao_voz_parar', 'gravacao_voz_revisar',
  'gravacao_voz_avaliar', 'gravacao_voz_promover',
  'mute_contribuicoes_mesa', 'ajustar_nivel', 'definir_mute', 'consultar_nivel', 'desfazer_ajuste', 'mute_envio_mesa', 'nivel_envio_mesa',
  'mute_canal_mesa', 'nivel_canal_mesa', 'processamentos_canal_mesa', 'gate_canal_mesa', 'compressor_canal_mesa',
  'deesser_canal_mesa', 'eq_canal_mesa',
  'controles_canal_mesa', 'controles_envio_mesa', 'controles_envio_fx_mesa', 'controles_fx_mesa', 'controles_grupo_mute_mesa',
  'pan_canal_mesa', 'ganho_canal_mesa', 'phantom_canal_mesa', 'solo_canal_mesa', 'delay_canal_mesa', 'inversao_canal_mesa',
  'pan_envio_mesa', 'prepos_envio_mesa', 'nivel_envio_fx_mesa', 'mute_envio_fx_mesa', 'prepos_envio_fx_mesa',
  'nivel_retorno_fx_mesa', 'mute_retorno_fx_mesa', 'parametros_fx_mesa', 'bpm_fx_mesa', 'grupo_mute_mesa',
  'controles_gerais_mesa', 'controles_saida_mesa', 'automix_canal_mesa', 'automix_mesa', 'eq_grafico_mesa', 'controles_matriz_mesa', 'controles_envio_matriz_mesa',
  'nome_canal_mesa', 'dim_mesa', 'modo_matriz_mesa', 'envio_matriz_mesa', 'pan_matriz_mesa',
  'controles_shows_mesa', 'carregar_snapshot_mesa', 'carregar_cue_mesa', 'controles_player_mesa', 'player_mesa',
  'playlist_player_mesa', 'faixa_player_mesa', 'aleatorio_player_mesa', 'modo_player_mesa',
  'controles_gravacao_mesa', 'gravacao_estereo_mesa', 'multipista_mesa', 'gravacao_multipista_mesa',
  'soundcheck_mesa', 'selecao_multipista_mesa', 'digitech_canal_mesa'];
const CONSULTAS = ['papel_listar', 'papel_consultar', 'acl_permissoes', 'acl_consultar', 'equipe_listar', 'equipe_consultar', 'evento_listar', 'evento_consultar', 'evento_atual',
  'evento_etapa_listar', 'evento_etapa_consultar', 'evento_etapa_atual', 'pessoa_listar', 'pessoa_consultar', 'equipamento_listar', 'equipamento_consultar',
  'conexao_mesa_consultar', 'vinculo_entrada_consultar', 'evento_ocorrencia_listar', 'conexao_portas_consultar',
  'vinculo_retorno_consultar',
  'pessoa_vinculos_consultar', 'equipamento_vinculos_consultar', 'evento_vinculos_consultar', 'papel_vinculos_consultar',
  'equipe_vinculos_consultar',
  'instalacao_limite_evento_consultar', 'instalacao_topologia_consultar', 'instalacao_palavra_aviso_consultar',
  'instalacao_configuracoes_consultar', 'instalacao_servico_voz_consultar',
  'entrada_computador_listar', 'entrada_computador_consultar', 'entrada_usb_mesa_consultar', 'historico_consultar_piloto', 'comandos_voz_resumir',
  'registro_voz_consultar', 'gravacao_voz_consentimentos', 'gravacao_voz_listar', 'gravacao_voz_mostrar'];
const catalogo = new Map(criarFachadaPiloto().listar('tui').map((r) => [r.id, r]));

const ANA = { id: 'ana', nome: 'Ana', ativa: true };
const MESA = { id: 'ui24r', nome: 'Mesa', tipo: 'mesa', ativo: true };
const PORTA = { codigo: 'lan', nome: 'Rede', funcaoAudio: 'ambas' };
const CONEXAO = { mesa: 'ui24r', endereco: '10.0.0.2', adapter: 'fork-fixado', revisao: 3 };
const EQUIPE = { id: 'louvor', codigo: 'lv', nome: 'Louvor', integrantes: [{ pessoa: 'ana', papeis: ['baixo'] }] };
const EVENTO = {
  id: 'culto',
  participantes: [{ id: 'culto-ana', evento: 'culto', pessoa: 'ana', papeis: ['baixo'] }],
  usosEquipamento: [{ id: 'culto-mic-2', evento: 'culto', equipamento: 'mic', participante: 'culto-ana', canal: 2 }],
};
const PADRAO = { estado: 'recuperado', origem: 'padrao', evento: {
  id: 'evento-padrao', nome: 'Evento sem nome', participantes: [], usosEquipamento: [],
} };
const REVISAO = { encarnacao: 4, contador: 7 };
const ETAPA = { id: 'passagem', evento: 'culto', nome: 'Passagem' };
const OCORRENCIA = { id: 'natal', evento: 'culto', inicio: '2026-12-27T18:00', fim: '2026-12-27T20:00',
  revisao: 2, situacao: 'futura' };
const PAPEL = { id: 'baixo', codigo: 'bx', nome: 'Baixo' };
const ESCOPO = { mesa: 'ui24r', canal: 'ch.0', saida: 'aux.0' };
const REGRA = { evento: 'culto', permissao: 'mute_envio_mesa', alcance: 'fixo', ...ESCOPO };
const REGRA_GESTAO = { permissao: 'gestao_antiga', alcance: 'qualquer' };
const ACL = { estado: 'consultado', revisao: 5, regras: [REGRA, REGRA_GESTAO] };
const respostasPadrao = {
  papel_listar: { estado: 'lido', papeis: [PAPEL] },
  papel_consultar: { estado: 'lido', papel: PAPEL },
  papel_cadastrar: { estado: 'papel_cadastrado' },
  papel_atualizar: { estado: 'papel_atualizado' },
  papel_excluir: { estado: 'papel_excluido' },
  pessoa_associar_papel: { estado: 'papel_associado' },
  pessoa_remover_papel: { estado: 'papel_removido' },
  acl_consultar: ACL,
  acl_permissoes: { estado: 'consultado', permissoes: [
    { permissao: 'mute_envio_mesa', casoDeUso: 'mute_envio_mesa', descricao: 'Silenciar envio',
      alcances: ['qualquer', 'fixo', 'proprio_canal', 'proprio_retorno'], alvo: ['mesa', 'canal', 'saida'] },
    { permissao: 'nivel_canal_mesa', casoDeUso: 'nivel_canal_mesa', descricao: 'Ajustar volume do canal',
      alcances: ['qualquer', 'fixo', 'proprio_canal'], alvo: ['mesa', 'canal'] },
  ] },
  acl_conceder: { estado: 'alterada', revisao: 6 },
  acl_revogar: { estado: 'alterada', revisao: 6 },
  equipe_listar: { estado: 'lido', equipes: [EQUIPE] },
  equipe_consultar: { estado: 'lido', equipe: EQUIPE },
  equipe_criar: { estado: 'equipe_criada' },
  equipe_atualizar: { estado: 'equipe_atualizada' },
  equipe_adicionar_integrante: { estado: 'integrante_adicionado' },
  equipe_remover_integrante: { estado: 'integrante_removido' },
  equipe_excluir: { estado: 'equipe_excluida' },
  evento_listar: { estado: 'lido', eventos: [{ id: 'culto', nome: 'Culto de domingo' }] },
  evento_consultar: { estado: 'lido', evento: EVENTO },
  evento_atual: PADRAO,
  evento_encerrar: { estado: 'evento_encerrado', evento: 'culto', origem: 'manual' },
  evento_ocorrencia_listar: { estado: 'lido', ocorrencias: [OCORRENCIA] },
  evento_ocorrencia_criar: { estado: 'ocorrencia_criada' },
  evento_ocorrencia_alterar: { estado: 'ocorrencia_alterada' },
  evento_ocorrencia_remover: { estado: 'ocorrencia_removida' },
  instalacao_limite_evento_consultar: { estado: 'lido', limite: { horas: 3, revisao: 0, origem: 'padrao' } },
  instalacao_limite_evento_definir: { estado: 'limite_salvo' },
  evento_criar: { estado: 'evento_criado' },
  evento_atualizar: { estado: 'evento_atualizado' },
  evento_adicionar_participante: { estado: 'participante_adicionado' },
  evento_adicionar_equipamento: { estado: 'equipamento_adicionado' },
  evento_remover_participante: { estado: 'participante_removido' },
  evento_remover_equipamento: { estado: 'equipamento_removido' },
  evento_selecionar: { estado: 'evento_selecionado', id: 'culto' },
  evento_excluir: { estado: 'evento_excluido' },
  evento_etapa_listar: { estado: 'lido', revisao: REVISAO, etapas: [ETAPA] },
  evento_etapa_consultar: { estado: 'lido', revisao: REVISAO, etapa: ETAPA },
  evento_etapa_criar: { estado: 'alterada' },
  evento_etapa_renomear: { estado: 'alterada' },
  evento_etapa_excluir: { estado: 'alterada' },
  evento_etapa_atual: { estado: 'lido', evento: 'culto', etapa: ETAPA, efeito: 'Valem os perfis da participação.' },
  evento_etapa_trocar: { estado: 'etapa_trocada' },
  equipamento_listar: { estado: 'lido', equipamentos: [MESA] },
  equipamento_consultar: { estado: 'lido', equipamento: { id: 'ui24r', nome: 'Mesa', tipo: 'mesa', portas: [PORTA] } },
  equipamento_cadastrar: { estado: 'equipamento_cadastrado' },
  equipamento_atualizar: { estado: 'equipamento_atualizado' },
  equipamento_atualizar_porta: { estado: 'porta_atualizada' },
  equipamento_inativar: { estado: 'equipamento_inativado', id: 'ui24r', ativo: false },
  equipamento_reativar: { estado: 'equipamento_reativado', id: 'ui24r', ativo: true },
  conexao_mesa_consultar: { estado: 'lido', conexao: CONEXAO },
  conexao_mesa_salvar: { estado: 'conexao_salva' },
  vinculo_entrada_consultar: { estado: 'lido', mesa: 'ui24r', revisao: 2, vinculos: [] },
  vinculo_entrada_definir: { estado: 'vinculo_salvo', revisao: 3 },
  vinculo_entrada_remover: { estado: 'vinculo_removido', revisao: 3 },
  vinculo_retorno_consultar: { estado: 'consultado', mesa: 'ui24r', revisao: 2, vinculos: [] },
  vinculo_retorno_definir: { estado: 'vinculo_salvo', revisao: 3 },
  vinculo_retorno_remover: { estado: 'vinculo_removido', revisao: 3 },
  conexao_portas_consultar: { estado: 'lido', conexoes: [] },
  conexao_portas_conectar: { estado: 'portas_conectadas' },
  conexao_portas_desconectar: { estado: 'portas_desconectadas' },
  pessoa_listar: { estado: 'lido', pessoas: [ANA] },
  pessoa_consultar: { estado: 'lido', pessoa: { id: 'ana', nome: 'Ana', papeis: ['baixo'], equipamentos: [] } },
  pessoa_cadastrar: { estado: 'pessoa_cadastrada' },
  pessoa_atualizar: { estado: 'pessoa_atualizada', pessoa: { id: 'ana', nome: 'Ana Maria' } },
  pessoa_inativar: { estado: 'pessoa_inativada', id: 'ana', ativa: false },
  pessoa_reativar: { estado: 'pessoa_reativada', id: 'ana', ativa: true },
};

/** Consultas de ficha pela leitura real, sobre um retrato fictício coerente com as respostas padrão. */
function ficha(tipo, id, mudancas = {}) {
  const retrato = {
    mesa: 'ui24r', conexoesPortas: [], fontesNoMixer: [],
    equipamentos: [{ ...MESA, portas: [PORTA] },
      { id: 'mic', nome: 'Microfone', tipo: 'microfone', portas: [{ codigo: 'xlr', nome: 'Saída', funcaoAudio: 'saida' }] }],
    cadastros: {
      pessoas: [{ id: 'ana', nome: 'Ana', papeis: ['baixo'], equipamentos: [] }], pessoasInativas: [],
      equipamentosInativos: [], papeis: [PAPEL], equipes: [{ ...EQUIPE }], conexoesMesa: [CONEXAO],
      eventos: [{ ...EVENTO, nome: 'Culto de domingo' }],
      ...mudancas,
    },
  };
  return consultarVinculos({ retrato: { ler: (consultar) => consultar(retrato) }, eventoAtual: () => 'culto',
    etapas: () => ({ revisao: REVISAO, etapas: [ETAPA], etapaAtual: undefined }) }, { tipo, id })
    ?? { estado: 'nao_encontrado' };
}
for (const tipo of ['pessoa', 'equipamento', 'evento', 'equipe', 'papel']) {
  respostasPadrao[`${tipo}_vinculos_consultar`] = ({ id }) => ficha(tipo, id);
}

/** Fronteira simulada com o contrato real do catálogo; cada resposta pode ser um valor ou uma função. */
function fronteiraSimulada(respostas = {}) {
  const pedidos = [];
  return {
    pedidos,
    escritas: () => pedidos.filter(([id]) => !CONSULTAS.includes(id)),
    listar: () => [...catalogo.values()],
    async despachar(id, parametros) {
      pedidos.push([id, parametros]);
      const resposta = { ...respostasPadrao, ...respostas }[id];
      return typeof resposta === 'function' ? resposta(parametros) : resposta;
    },
  };
}

const pausa = (ms = 15) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function ate(condicao, mensagem) {
  for (let i = 0; i < 300; i += 1) {
    if (condicao()) return;
    await pausa(10);
  }
  assert.fail(typeof mensagem === 'function' ? mensagem() : mensagem);
}

function redimensionar(app, colunas, linhas) {
  Object.defineProperty(app.stdout, 'columns', { value: colunas, configurable: true });
  Object.defineProperty(app.stdout, 'rows', { value: linhas, configurable: true });
  app.stdout.emit('resize');
}

async function abrir(t, fronteira) {
  const app = render(h(Aplicativo, { porta: fronteira }));
  t.after(() => cleanup());
  redimensionar(app, 100, 40);
  const tela = () => stripVTControlCharacters(app.lastFrame() ?? '');
  const ver = (padrao) => ate(() => padrao.test(tela()), () => `esperado ${padrao} em:\n${tela()}`);
  async function teclas(...sequencia) {
    for (const tecla of sequencia) {
      app.stdin.write(tecla);
      // Um Esc isolado só é entregue depois de o Ink descartar que seja o início de uma sequência.
      await pausa(tecla === ESC ? 60 : 15);
    }
  }
  await ver(/SOUNDCRAFT/);
  await pausa(30);
  return { app, tela, ver, teclas };
}

/** Desce até o item cuja linha focada casa com o padrão; a ficha mostra o foco com `>`. */
async function focar(c, padrao) {
  for (let i = 0; i < 60; i += 1) {
    if (padrao.test(c.tela())) return;
    await c.teclas(SETA_BAIXO);
    await pausa(15);
  }
  assert.fail(`foco ${padrao} não alcançado em:\n${c.tela()}`);
}
/** Foca e confirma. */
async function escolher(c, padrao) {
  await focar(c, padrao);
  await c.teclas(ENTER);
}
/** No campo de referência em foco, abre a lista, busca o nome e escolhe. */
async function referencia(c, nome) {
  await c.teclas(ENTER);
  await c.ver(/ESCOLHER: /);
  await pausa(30);
  if (nome) await c.teclas('/', nome);
  await c.teclas(ENTER);
  await pausa(30);
}

async function abrirPessoas(t, fronteira) {
  const c = await abrir(t, fronteira);
  await c.teclas(ENTER);
  await c.ver(/PESSOAS/);
  await pausa(30);
  return c;
}

test('início mostra estado desconhecido sem afirmar conexão e recusa áreas indisponíveis', async (t) => {
  const fronteira = fronteiraSimulada();
  fronteira.listar = () => [...catalogo.values()].filter(({ id }) => id !== 'instalacao_configuracoes_consultar');
  const c = await abrir(t, fronteira);
  await c.ver(/Cadastros\s+OK: disponível/);
  assert.match(c.tela(), /Terminal local: acesso administrativo/);
  assert.match(c.tela(), /Mesa\s+desconhecido/);
  assert.match(c.tela(), /Áudio e voz\s+desconhecido/);
  assert.doesNotMatch(c.tela(), /conectad/i);
  assert.doesNotMatch(c.tela(), /Equipamentos e conexões \(indisponível\)/);
  assert.doesNotMatch(c.tela(), /Equipes e eventos \(indisponível\)/);
  assert.doesNotMatch(c.tela(), /Perfis e acessos \(indisponível\)/);
  assert.doesNotMatch(c.tela(), /Áudio e voz \(indisponível\)/);
  assert.doesNotMatch(c.tela(), /Mesa \(indisponível\)/);
  assert.match(c.tela(), /Configurações da instalação \(indisponível\)/);
  await c.teclas(SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, ENTER);
  await c.ver(/Configurações da instalação: ainda não está disponível/);
  assert.deepEqual(fronteira.pedidos, [['pessoa_listar', {}], ['evento_atual', {}]]);
});

test('o início agrupa os cadastros uma só vez e não emite aviso no console', async (t) => {
  const avisos = [];
  t.mock.method(console, 'error', (...partes) => avisos.push(partes.join(' ')));
  t.mock.method(console, 'warn', (...partes) => avisos.push(partes.join(' ')));
  const c = await abrir(t, fronteiraSimulada());
  await c.ver(/Cadastros\s+OK: disponível/);
  assert.equal(c.tela().match(/^\W*CADASTROS\W*$/gm)?.length, 1, c.tela());
  assert.match(c.tela(), /7\. Configurações da instalação[\s\S]*OPERAÇÃO[\s\S]*8\. Mesa[\s\S]*9\. Iniciar escuta/);
  assert.deepEqual(avisos, []);
});

test('consulta negada no início não chama os cadastros de disponíveis', async (t) => {
  const fronteira = fronteiraSimulada({ pessoa_listar: { estado: 'negado' } });
  const c = await abrir(t, fronteira);
  await c.ver(/Cadastros\s+AVISO: desconhecido \(consulta negada\)/);
});

test('navegação por setas, Tab, Enter e Esc leva da lista ao detalhe e volta ao início', async (t) => {
  const fronteira = fronteiraSimulada();
  const c = await abrirPessoas(t, fronteira);
  await c.ver(/> \+ Cadastrar pessoa/);
  await c.teclas(SETA_BAIXO);
  await c.ver(/> Ana\s+ana/);
  await c.teclas(SETA_CIMA);
  await c.ver(/> \+ Cadastrar pessoa/);
  await c.teclas('\t', ENTER);
  await c.ver(/PAPÉIS HABITUAIS \(1\)[\s\S]*Baixo/);
  assert.match(c.tela(), /Situação\s+ativa/);
  assert.match(c.tela(), /EQUIPAMENTOS QUE PODE USAR \(0\)[\s\S]*Nenhum equipamento\./);
  assert.deepEqual(fronteira.pedidos.slice(-2), [['pessoa_consultar', { id: 'ana' }], ['pessoa_vinculos_consultar', { id: 'ana' }]]);
  await c.teclas(ESC);
  await c.ver(/Somente ativas[\s\S]*Ana\s+ana/);
  await c.teclas(ESC);
  await c.ver(/SOUNDCRAFT — INÍCIO/);
  assert.deepEqual(fronteira.escritas(), []);
});

test('lista vazia, falha e acesso negado têm mensagens diferentes', async (t) => {
  let resposta = { estado: 'lido', pessoas: [] };
  const fronteira = fronteiraSimulada({ pessoa_listar: () => resposta });
  const c = await abrirPessoas(t, fronteira);
  await c.ver(/Nenhuma pessoa cadastrada/);
  assert.doesNotMatch(c.tela(), /Não foi possível/);

  resposta = { estado: 'recusado', motivo: 'cadastro_ausente' };
  await c.teclas('r');
  await c.ver(/Não foi possível listar\. Recusado: cadastro_ausente/);
  assert.doesNotMatch(c.tela(), /Nenhuma pessoa|Cadastrar pessoa/);

  resposta = { estado: 'negado' };
  await c.teclas('r');
  await c.ver(/Não foi possível listar\. Acesso negado/);
});

test('cadastro mostra no campo os erros devolvidos pela fronteira e envia os valores digitados', async (t) => {
  const erros = [{ campo: 'id', codigo: 'obrigatorio' }, { campo: 'nome', codigo: 'invalido' }];
  const fronteira = fronteiraSimulada({
    pessoa_cadastrar: ({ id }) => (id ? { estado: 'pessoa_cadastrada' } : { estado: 'invalido', erros }),
  });
  const c = await abrirPessoas(t, fronteira);
  await c.teclas(ENTER);
  await c.ver(/CADASTRAR PESSOA/);
  await c.teclas(ENTER, ENTER);
  await c.ver(/> Identificador\s+_[\s\S]*?ERRO: Obrigatório\.[\s\S]*Nome \*[\s\S]*?ERRO: Valor inválido\./);
  assert.deepEqual(fronteira.escritas(), [['pessoa_cadastrar', {}]]);

  await c.teclas('b', 'i', 'x', APAGAR, 'a');
  await c.ver(/Identificador\s+bia_/);
  await c.teclas(ENTER, 'Bia Conceição q', APAGAR, APAGAR);
  await c.ver(/Nome \*\s+Bia Conceição_/);
  await c.teclas(ENTER, ENTER);
  await c.ver(/Pessoa cadastrada\./);
  assert.deepEqual(fronteira.escritas().at(-1), ['pessoa_cadastrar', { id: 'bia', nome: 'Bia Conceição' }]);
});

test('recusa do cadastro aparece no campo e preserva o que foi digitado', async (t) => {
  const fronteira = fronteiraSimulada({ pessoa_cadastrar: { estado: 'recusado', motivo: 'ID já cadastrado: ana' } });
  const c = await abrirPessoas(t, fronteira);
  await c.teclas(ENTER);
  await c.ver(/CADASTRAR PESSOA/);
  await c.teclas('Outra', ENTER, ENTER);
  await c.ver(/CADASTRAR PESSOA[\s\S]*> Identificador[\s\S]*ERRO: Recusado: ID já cadastrado: ana/);
  await c.teclas('ana');
  await c.ver(/Identificador\s+ana_/);
  assert.match(c.tela(), /Nome \*\s+Outra/);
  assert.equal(fronteira.escritas().length, 1);
});

test('envio em andamento ignora novas teclas e não repete o pedido', async (t) => {
  let concluir;
  const fronteira = fronteiraSimulada({ pessoa_cadastrar: () => new Promise((resolve) => { concluir = resolve; }) });
  const c = await abrirPessoas(t, fronteira);
  await c.teclas(ENTER);
  await c.ver(/CADASTRAR PESSOA/);
  await c.teclas('bia', ENTER, 'Bia', ENTER, ENTER);
  await c.ver(/Salvando…/);
  await c.teclas(ENTER, ENTER, ESC);
  assert.equal(fronteira.escritas().length, 1);
  assert.match(c.tela(), /CADASTRAR PESSOA/);
  concluir({ estado: 'falha' });
  await c.ver(/Efeito desconhecido\. Consulte o cadastro antes de repetir\./);
  assert.equal(fronteira.escritas().length, 1);
});

test('alteração envia o ID fixo com o novo nome e Esc descarta sem pedido', async (t) => {
  const fronteira = fronteiraSimulada();
  const c = await abrirPessoas(t, fronteira);
  await c.teclas(SETA_BAIXO, ENTER);
  await c.ver(/> Nome\s+Ana/);
  await c.teclas(ENTER);
  await c.ver(/ALTERAR PESSOA[\s\S]*Identificador\s+ana[\s\S]*Nome \*\s+Ana_/);
  await c.teclas('x', ESC);
  await c.ver(/> Nome\s+Ana/);
  assert.deepEqual(fronteira.escritas(), []);
  await c.teclas(ENTER);
  await c.ver(/Nome \*\s+Ana_/);
  await c.teclas(' Maria', ENTER, ENTER);
  await c.ver(/Pessoa alterada\./);
  assert.deepEqual(fronteira.escritas(), [['pessoa_atualizar', { id: 'ana', nome: 'Ana Maria' }]]);
});

test('remover inativa a pessoa e a recusa da aplicação mantém o detalhe', async (t) => {
  let resposta = { estado: 'recusado', motivo: 'ultimo_administrador' };
  const fronteira = fronteiraSimulada({ pessoa_inativar: () => resposta });
  const c = await abrirPessoas(t, fronteira);
  await c.teclas(SETA_BAIXO, ENTER);
  await c.ver(/Remover \(inativar\)/);
  await escolher(c, /> Remover \(inativar\)/);
  await c.ver(/Recusado: ultimo_administrador/);
  assert.match(c.tela(), /Identificador\s+ana/);
  resposta = respostasPadrao.pessoa_inativar;
  await c.teclas(ENTER);
  await c.ver(/Pessoa inativada\./);
  assert.deepEqual(fronteira.escritas(), [['pessoa_inativar', { id: 'ana' }], ['pessoa_inativar', { id: 'ana' }]]);
});

test('a tecla i inclui inativas e a pessoa inativa pode ser reativada', async (t) => {
  const fronteira = fronteiraSimulada({
    pessoa_listar: ({ inativas }) => ({ estado: 'lido', pessoas: inativas ? [{ ...ANA, ativa: false }] : [] }),
    pessoa_vinculos_consultar: ({ id }) => ficha('pessoa', id, { pessoasInativas: ['ana'] }),
  });
  const c = await abrirPessoas(t, fronteira);
  await c.teclas('i');
  await c.ver(/Ana\s+ana\s+\[inativa\]/);
  assert.deepEqual(fronteira.pedidos.at(-1), ['pessoa_listar', { inativas: true }]);
  await c.teclas(SETA_BAIXO, ENTER);
  await c.ver(/Reativar/);
  await escolher(c, /> Reativar/);
  await c.ver(/Pessoa reativada\./);
  assert.deepEqual(fronteira.escritas(), [['pessoa_reativar', { id: 'ana' }]]);
});

test('resposta que chega depois de sair da tela é descartada', async (t) => {
  let concluir;
  const fronteira = fronteiraSimulada({ pessoa_consultar: () => new Promise((resolve) => { concluir = resolve; }) });
  const c = await abrirPessoas(t, fronteira);
  await c.teclas(SETA_BAIXO, ENTER);
  await c.ver(/Carregando…/);
  await c.teclas(ESC);
  await c.ver(/Somente ativas/);
  concluir(respostasPadrao.pessoa_consultar);
  await pausa(50);
  assert.doesNotMatch(c.tela(), /Papéis\s/);
  assert.match(c.tela(), /Somente ativas/);
});

test('terminal pequeno mostra aviso, ignora ações e preserva o formulário ao voltar ao tamanho', async (t) => {
  const fronteira = fronteiraSimulada();
  const c = await abrirPessoas(t, fronteira);
  await c.teclas(ENTER);
  await c.ver(/CADASTRAR PESSOA/);
  await c.teclas('bia');
  await c.ver(/Nome \*\s+bia_/);
  redimensionar(c.app, 30, 10);
  await c.ver(/Terminal pequeno/);
  // O manipulador de teclas só é desativado no efeito que segue o quadro.
  await pausa(30);
  assert.doesNotMatch(c.tela(), /CADASTRAR/);
  await c.teclas('z', ENTER, ESC);
  redimensionar(c.app, 100, 40);
  await c.ver(/> Nome \*\s+bia_/);
  assert.deepEqual(fronteira.escritas(), []);
});

test('dados com caracteres de controle não chegam ao terminal', async (t) => {
  const fronteira = fronteiraSimulada({
    pessoa_listar: { estado: 'lido', pessoas: [{ id: 'x', nome: 'Nome\x1b[2J\x07ruim', ativa: true }] },
  });
  const c = await abrirPessoas(t, fronteira);
  await c.ver(/Nome\[2Jruim\s+x/);
  assert.ok(!c.tela().includes('\x07'));
});

test('as telas só alcançam a aplicação pela porta recebida', () => {
  const diretorio = new URL('../../src/interfaces/tui/', import.meta.url);
  for (const nome of readdirSync(diretorio)) {
    const fonte = readFileSync(new URL(nome, diretorio), 'utf8');
    for (const [, origem] of fonte.matchAll(/(?:from|import\()\s*["']([^"']+)["']/g)) {
      assert.match(origem, /^(react|ink|\.\/[a-z-]+\.js)$/, `${nome} importa ${origem}`);
    }
  }
});

test('o lint de fronteiras recusa tela que importa aplicação, integração, módulo nativo ou outro pacote', async () => {
  const eslint = new ESLint({ cwd: fileURLToPath(new URL('../../', import.meta.url)) });
  const analisar = async (codigo) => (await eslint.lintText(codigo, { filePath: 'src/interfaces/tui/exemplo.js' }))[0]
    .messages.map(({ ruleId }) => ruleId);
  for (const origem of ['../../composicao/terminal.js', '../../integracoes/banco-local-json.js',
    '../cli-leitura.js', 'node:fs', 'soundcraft-ui-fork']) {
    assert.deepEqual(await analisar(`import "${origem}";\n`), ['arquitetura/dependencias-entre-camadas'], origem);
  }
  assert.deepEqual(await analisar('import "ink";\nimport "react";\nimport "./contexto.js";\n'), []);
  assert.deepEqual(await analisar('process.exit();\n'), ['no-restricted-globals']);
});

test('a pilha de navegação abre, lembra a lista, volta com aviso e não sai da raiz', () => {
  assert.equal(navegar(inicial, { tipo: 'voltar' }), inicial);
  let estado = navegar(inicial, { tipo: 'abrir', tela: 'pessoas' });
  estado = navegar(estado, { tipo: 'lembrar', visao: { selecionado: 'p:ana' } });
  estado = navegar(estado, { tipo: 'abrir', tela: 'pessoa', params: { pessoa: ANA } });
  assert.deepEqual(estado.pilha.map(({ tela, chave }) => [tela, chave]), [['inicio', 1], ['pessoas', 2], ['pessoa', 3]]);
  estado = navegar(estado, { tipo: 'voltar', aviso: 'Pronto.' });
  assert.deepEqual([estado.pilha.at(-1).aviso, estado.pilha.at(-1).visao], ['Pronto.', { selecionado: 'p:ana' }]);
  assert.equal(navegar(estado, { tipo: 'abrir', tela: 'pessoa' }).pilha.at(-1).chave, 4);
});

test('os desfechos separam vazio, ausência, recusa, conflito, falha e efeito desconhecido', () => {
  const tipo = (resposta, mutacao) => classificar(resposta, { mutacao }).tipo;
  assert.equal(tipo({ estado: 'lido', pessoas: [] }), 'vazio');
  assert.equal(tipo({ estado: 'lido', pessoas: [ANA] }), 'dados');
  assert.equal(tipo({ estado: 'nao_encontrado' }), 'ausente');
  assert.equal(tipo({ estado: 'negado' }), 'recusado');
  assert.equal(tipo({ estado: 'recusado', motivo: 'conflito_revisao' }, true), 'conflito');
  assert.equal(tipo({ estado: 'cadastros_indisponiveis' }), 'indisponivel');
  assert.equal(tipo({ estado: 'falha' }), 'falha');
  assert.equal(tipo({ estado: 'falha' }, true), 'efeito_desconhecido');
  assert.equal(tipo({ estado: 'algo_novo' }, true), 'efeito_desconhecido');
  assert.equal(tipo({ estado: 'algo_novo' }), 'falha');
  assert.match(classificar({ estado: 'recusado', motivo: 'etapa_com_vinculos', perfis: 1, configuracoes: 2 },
    { mutacao: true }).mensagem, /remova antes os perfis e as configurações da mesa/);
  assert.match(classificar({ estado: 'nao_confirmada', motivo: 'conflito_revisao', etapaConfirmada: 'coral', tentativas: [] },
    { mutacao: true }).mensagem, /coral continua atual.*as configurações desta etapa mudaram durante a troca/s);
  assert.equal(classificar({ estado: 'recusado', motivo: "ENOENT: open 'C:/segredo'" }).mensagem,
    'Recusado: a aplicação recusou o pedido');
});

async function abrirEquipamentos(t, fronteira) {
  const c = await abrir(t, fronteira);
  await c.teclas(SETA_BAIXO, ENTER);
  await c.ver(/EQUIPAMENTOS E CONEXÕES/);
  await pausa(30);
  return c;
}

async function abrirEquipamento(t, fronteira) {
  const c = await abrirEquipamentos(t, fronteira);
  await c.teclas(SETA_BAIXO, ENTER);
  await c.ver(/EQUIPAMENTO: [\s\S]*PORTAS/);
  await pausa(30);
  return c;
}

const descer = (vezes) => Array(vezes).fill(SETA_BAIXO);

test('equipamentos: lista, detalhe com portas e volta, sem escrita', async (t) => {
  const fronteira = fronteiraSimulada();
  const c = await abrirEquipamento(t, fronteira);
  assert.match(c.tela(), /Tipo\s+mesa[\s\S]*Situação\s+ativo[\s\S]*PORTAS \(1\)[\s\S]*Rede\s+ambas\s+sem conexão/);
  assert.deepEqual(fronteira.pedidos.slice(3), [['equipamento_listar', {}], ['equipamento_consultar', { id: 'ui24r' }],
    ['equipamento_vinculos_consultar', { id: 'ui24r' }]]);
  await c.teclas(ESC);
  await c.ver(/Somente ativos[\s\S]*> Mesa\s+ui24r\s+mesa/);
  await c.teclas(ESC);
  await c.ver(/SOUNDCRAFT — INÍCIO/);
  assert.deepEqual(fronteira.escritas(), []);
});

test('ações sem operação no catálogo aparecem indisponíveis, explicam o motivo e não fazem pedido', async (t) => {
  const fronteira = fronteiraSimulada();
  const c = await abrirEquipamento(t, fronteira);
  const pedidos = fronteira.pedidos.length;
  await focar(c, />\s+\+ Adicionar porta \(indisponível\)/);
  await c.teclas(ENTER);
  await c.ver(/Adicionar porta: não há operação no catálogo comum\./);
  for (const rotulo of ['Remover porta', 'Excluir equipamento', 'Vias internas', 'Caminho de instalação']) {
    await focar(c, new RegExp(`> ${rotulo} \\(indisponível\\)`));
  }
  await c.teclas(ENTER);
  await c.ver(/Caminho de instalação: não há operação no catálogo comum\./);
  assert.equal(fronteira.pedidos.length, pedidos);
});

test('equipamentos: lista vazia, falha e acesso negado têm mensagens diferentes', async (t) => {
  let resposta = { estado: 'lido', equipamentos: [] };
  const fronteira = fronteiraSimulada({ equipamento_listar: () => resposta });
  const c = await abrirEquipamentos(t, fronteira);
  await c.ver(/Nenhum equipamento cadastrado/);
  assert.match(c.tela(), /> \+ Cadastrar equipamento/);
  assert.doesNotMatch(c.tela(), /Não foi possível/);
  resposta = { estado: 'falha' };
  await c.teclas('r');
  await c.ver(/Não foi possível listar\. Falha na consulta\./);
  assert.doesNotMatch(c.tela(), /Nenhum equipamento|Cadastrar equipamento/);
  resposta = { estado: 'negado' };
  await c.teclas('r');
  await c.ver(/Não foi possível listar\. Acesso negado/);
});

test('cadastro de equipamento escolhe a função de áudio, mostra erros por campo e envia os valores', async (t) => {
  const fronteira = fronteiraSimulada({
    equipamento_cadastrar: ({ id }) => (id ? { estado: 'equipamento_cadastrado' }
      : { estado: 'invalido', erros: [{ campo: 'id', codigo: 'obrigatorio' }, { campo: 'funcao-audio', codigo: 'obrigatorio' }] }),
  });
  const c = await abrirEquipamentos(t, fronteira);
  await c.teclas(ENTER);
  await c.ver(/CADASTRAR EQUIPAMENTO/);
  await c.teclas(...descer(4), ENTER);
  await c.ver(/Identificador\s+_[\s\S]*?ERRO: Obrigatório\.[\s\S]*Função de áudio \*\s+< escolha >[\s\S]*?ERRO: Obrigatório\./);
  assert.deepEqual(fronteira.escritas(), [['equipamento_cadastrar', {}]]);
  await c.teclas('mic1', ENTER, 'microfone', ENTER, 'Voz 1', ENTER, 'xlr', ENTER, 'z', ESQUERDA);
  await c.ver(/Função de áudio \*\s+< ambas >/);
  await c.teclas(DIREITA, DIREITA);
  await c.ver(/Função de áudio \*\s+< saida >/);
  await c.teclas(ENTER, ENTER);
  await c.ver(/Equipamento cadastrado\./);
  assert.deepEqual(fronteira.escritas().at(-1),
    ['equipamento_cadastrar', { id: 'mic1', tipo: 'microfone', nome: 'Voz 1', porta: 'xlr', 'funcao-audio': 'saida' }]);
});

test('recusa do cadastro de equipamento preserva o digitado e não repete o pedido', async (t) => {
  const fronteira = fronteiraSimulada({
    equipamento_cadastrar: { estado: 'recusado', motivo: 'ID já cadastrado: ui24r' },
  });
  const c = await abrirEquipamentos(t, fronteira);
  await c.teclas(ENTER);
  await c.ver(/CADASTRAR EQUIPAMENTO/);
  await c.teclas('mesa', ENTER, 'Outra', ENTER, 'lan', ENTER, DIREITA, ENTER, ENTER);
  await c.ver(/Recusado: ID já cadastrado: ui24r/);
  await c.teclas('ui24r');
  await c.ver(/Identificador\s+ui24r_[\s\S]*Nome \*\s+Outra/);
  assert.equal(fronteira.escritas().length, 1);
});

test('alteração do equipamento e da porta envia os identificadores fixos e Esc descarta', async (t) => {
  const fronteira = fronteiraSimulada();
  const c = await abrirEquipamento(t, fronteira);
  await c.teclas(ENTER);
  await c.ver(/ALTERAR EQUIPAMENTO[\s\S]*Identificador\s+ui24r[\s\S]*Nome\s+Mesa_/);
  await c.teclas('x', ESC);
  await c.ver(/> Nome\s+Mesa/);
  assert.deepEqual(fronteira.escritas(), []);
  await c.teclas(ENTER);
  await c.ver(/Nome\s+Mesa_/);
  await c.teclas(' A', ENTER, '_digital', ENTER, ENTER, ENTER, ENTER, ENTER, ENTER);
  await c.ver(/Equipamento alterado\./);
  assert.deepEqual(fronteira.escritas().at(-1), ['equipamento_atualizar', { id: 'ui24r', nome: 'Mesa A', tipo: 'mesa_digital' }]);
  await c.ver(/EQUIPAMENTO: Mesa[\s\S]*PORTAS/);
  await pausa(30);
  await escolher(c, />\s+Rede/);
  await c.ver(/ALTERAR PORTA[\s\S]*Código da porta\s+lan[\s\S]*Função de áudio\s+< ambas >/);
  await c.teclas(' 1', ENTER, DIREITA, ENTER, ENTER);
  await c.ver(/Porta alterada\./);
  assert.deepEqual(fronteira.escritas().at(-1),
    ['equipamento_atualizar_porta', { id: 'ui24r', porta: 'lan', nome: 'Rede 1', 'funcao-audio': 'entrada' }]);
});

test('inativar e reativar equipamento, com recusa mantendo o detalhe', async (t) => {
  let ativo = true;
  let resposta = { estado: 'recusado', motivo: 'equipamento não encontrado: ui24r' };
  const fronteira = fronteiraSimulada({
    equipamento_listar: ({ inativos }) => ({
      estado: 'lido', equipamentos: ativo || inativos ? [{ ...MESA, ativo }] : [],
    }),
    equipamento_inativar: () => resposta,
    equipamento_vinculos_consultar: ({ id }) => ficha('equipamento', id, { equipamentosInativos: ativo ? [] : ['ui24r'] }),
  });
  const c = await abrirEquipamento(t, fronteira);
  await escolher(c, /> Inativar/);
  await c.ver(/Recusado: equipamento não encontrado: ui24r/);
  assert.match(c.tela(), /EQUIPAMENTO: Mesa[\s\S]*> Inativar/);
  resposta = respostasPadrao.equipamento_inativar;
  ativo = false;
  await c.teclas(ENTER);
  await c.ver(/Equipamento inativado\./);
  await c.ver(/Nenhum equipamento cadastrado/);
  await c.teclas('i');
  await c.ver(/Mesa\s+ui24r\s+mesa\s+\[inativo\]/);
  assert.deepEqual(fronteira.pedidos.at(-1), ['equipamento_listar', { inativos: true }]);
  await c.teclas(SETA_BAIXO, ENTER);
  await c.ver(/Situação\s+inativo/);
  await pausa(30);
  await escolher(c, /> Reativar/);
  await c.ver(/Equipamento reativado\./);
  assert.deepEqual(fronteira.escritas(), [['equipamento_inativar', { id: 'ui24r' }],
    ['equipamento_inativar', { id: 'ui24r' }], ['equipamento_reativar', { id: 'ui24r' }]]);
});

test('conexão da mesa: ausência permite cadastrar com revisão zero e falha não vira ausência', async (t) => {
  let resposta = { estado: 'nao_encontrado' };
  const fronteira = fronteiraSimulada({ conexao_mesa_consultar: () => resposta,
    equipamento_vinculos_consultar: ({ id }) => ficha('equipamento', id, { conexoesMesa: [] }) });
  const c = await abrirEquipamento(t, fronteira);
  assert.match(c.tela(), /CONEXÃO DE REDE DA MESA[\s\S]*Endereço\s+não cadastrado/);
  await escolher(c, /> Endereço/);
  await c.ver(/SALVAR CONEXÃO DA MESA[\s\S]*Revisão\s+0/);
  assert.deepEqual(fronteira.pedidos.at(-1), ['conexao_mesa_consultar', { mesa: 'ui24r' }]);
  await c.teclas(ESC);
  await c.ver(/EQUIPAMENTO: Mesa/);
  await pausa(30);
  resposta = { estado: 'recusado', motivo: 'falha_consulta' };
  await c.teclas(ENTER);
  await c.ver(/Não foi possível consultar\. Recusado: falha_consulta/);
  assert.doesNotMatch(c.tela(), /Revisão|Salvar\]/);
  resposta = { estado: 'nao_encontrado' };
  await pausa(30);
  await c.teclas('r');
  await c.ver(/SALVAR CONEXÃO DA MESA[\s\S]*Revisão\s+0/);
  await pausa(30);
  await c.teclas('10.0.0.9', ENTER, DIREITA, ENTER, ENTER);
  await c.ver(/Conexão salva\./);
  assert.deepEqual(fronteira.escritas(),
    [['conexao_mesa_salvar', { mesa: 'ui24r', revisao: 0, endereco: '10.0.0.9', adapter: 'fork-fixado' }]]);
});

test('conexão da mesa: conflito de revisão e recusa preservam o digitado e voltar consulta de novo', async (t) => {
  let resposta = { estado: 'recusado', motivo: 'conflito_revisao' };
  const fronteira = fronteiraSimulada({ conexao_mesa_salvar: () => resposta });
  const c = await abrirEquipamento(t, fronteira);
  assert.match(c.tela(), /Endereço\s+10\.0\.0\.2[\s\S]*Adapter\s+fork-fixado/);
  await escolher(c, /> Endereço/);
  await c.ver(/SALVAR CONEXÃO DA MESA[\s\S]*Revisão\s+3/);
  await pausa(30);
  await c.teclas('5', ENTER, ENTER, ENTER);
  await c.ver(/Conflito de revisão\. Recarregue antes de repetir\./);
  assert.match(c.tela(), /Endereço \*\s+10\.0\.0\.25/);
  resposta = { estado: 'recusado', motivo: 'mesa_nao_encontrada_ou_inativa' };
  await c.teclas(ENTER);
  await c.ver(/Recusado: mesa não encontrada ou inativa/);
  const esperado = ['conexao_mesa_salvar', { mesa: 'ui24r', revisao: 3, endereco: '10.0.0.25', adapter: 'fork-fixado' }];
  assert.deepEqual(fronteira.escritas(), [esperado, esperado]);
  const consultas = (nome) => fronteira.pedidos.filter(([id]) => id === nome).length;
  const [fichas, rede] = ['equipamento_vinculos_consultar', 'conexao_mesa_consultar'].map(consultas);
  await c.teclas(ESC);
  await c.ver(/CONEXÃO DE REDE DA MESA[\s\S]*Endereço\s+10\.0\.0\.2/);
  assert.equal(consultas('equipamento_vinculos_consultar'), fichas + 1);
  await pausa(30);
  await c.teclas(ENTER);
  await c.ver(/SALVAR CONEXÃO DA MESA[\s\S]*Revisão\s+3/);
  assert.equal(consultas('conexao_mesa_consultar'), rede + 1);
});

test('conexão da mesa: texto em campo de escolha, obrigatório vazio e endereço recusado são explicados', async (t) => {
  const fronteira = fronteiraSimulada({
    conexao_mesa_consultar: { estado: 'nao_encontrado' },
    conexao_mesa_salvar: { estado: 'recusado', motivo: 'endereco_invalido' },
  });
  const c = await abrirEquipamento(t, fronteira);
  await escolher(c, /> Endereço|> Cadastrar conexão|> Salvar conexão/);
  await c.ver(/SALVAR CONEXÃO DA MESA[\s\S]*Adapter \*\s+< fork-fixado >/);
  await pausa(30);
  await c.teclas(ENTER);
  await c.ver(/Endereço \*[^\n]*\n[^\n]*AVISO: Obrigatório: preencha antes de salvar\./);
  await c.teclas('127.0.0.1:8080');
  await c.ver(/Adapter \*[\s\S]*AVISO: Este campo não recebe texto\. Use ←\/→ para escolher\. O texto vai no campo Endereço\./);
  await c.teclas(SETA_CIMA, 'ws://127.0.0.1:8080', ENTER, ENTER, ENTER);
  await c.ver(/> Endereço \*\s+ws:\/\/127\.0\.0\.1:8080_[\s\S]*ERRO: Informe o IP[\s\S]*Exemplo:[\s\S]*127\.0\.0\.1:8080/);
  assert.deepEqual(fronteira.escritas(),
    [['conexao_mesa_salvar', { mesa: 'ui24r', revisao: 0, endereco: 'ws://127.0.0.1:8080', adapter: 'fork-fixado' }]]);
});

const MIC = { id: 'mic', nome: 'Microfone', tipo: 'microfone', ativo: true };
const XLR = { codigo: 'xlr', nome: 'Saída', funcaoAudio: 'saida' };
const VINCULO = { equipamento: 'mic', porta: 'xlr', entradaFisica: 5, canaisMesaInformados: [7], canaisPatch: [8],
  situacao: 'divergente' };
const vinculos = (itens, revisao = 2) => ({ estado: 'lido', mesa: 'ui24r', revisao, vinculos: itens });

async function abrirVinculos(t, respostas = {}) {
  const fronteira = fronteiraSimulada({
    equipamento_listar: { estado: 'lido', equipamentos: [MIC, MESA] },
    equipamento_consultar: { estado: 'lido', equipamento: { ...MIC, portas: [XLR] } },
    ...respostas,
  });
  const c = await abrirEquipamento(t, fronteira);
  await escolher(c, />\s+ENTRADA NA MESA/);
  await c.ver(/ENTRADA NA MESA[\s\S]*Revisão\s+\d/);
  await pausa(30);
  return { ...c, fronteira };
}

test('entrada na mesa: a vista mostra o vínculo por porta e define com os parâmetros da CLI', async (t) => {
  const c = await abrirVinculos(t, { vinculo_entrada_consultar: vinculos([VINCULO]) });
  assert.match(c.tela(), /Entrada na mesa/);
  assert.match(c.tela(), /Porta xlr\s+Saída \(saida\)[\s\S]*Entrada física\s+5[\s\S]*Canais informados\s+7/);
  assert.match(c.tela(), /Canais do patch\s+8[\s\S]*Situação\s+diverge do patch/);
  assert.match(c.tela(), /> Alterar vínculo da porta xlr[\s\S]*Remover vínculo da porta xlr/);
  await c.teclas(ENTER);
  await c.ver(/VÍNCULO COM A ENTRADA[\s\S]*Entrada na mesa\s+5_[\s\S]*Canal\s+7/);
  await c.teclas(APAGAR, '6', ENTER, ENTER, ENTER);
  await c.ver(/OK: Vínculo salvo\./);
  await c.ver(/Porta xlr[\s\S]*Entrada física\s+5/);
  assert.deepEqual(c.fronteira.escritas(), [['vinculo_entrada_definir',
    { mesa: 'ui24r', equipamento: 'mic', porta: 'xlr', revisao: 2, entrada: 6, canal: 7 }]]);
  assert.deepEqual(c.fronteira.pedidos.at(-1), ['vinculo_entrada_consultar', { mesa: 'ui24r' }]);
});

test('entrada na mesa: entrada ocupada, conflito e porta recusada preservam o formulário sem reenviar', async (t) => {
  let resposta = { estado: 'recusado', motivo: 'entrada_ocupada', equipamento: 'violao' };
  const c = await abrirVinculos(t, { vinculo_entrada_definir: () => resposta });
  assert.match(c.tela(), /Vínculo\s+sem vínculo/);
  assert.doesNotMatch(c.tela(), /Remover vínculo/);
  await c.teclas(ENTER);
  await c.ver(/VÍNCULO COM A ENTRADA/);
  await c.teclas('5', ENTER, ENTER, ENTER);
  await c.ver(/ERRO: Recusado: entrada ocupada por violao\./);
  assert.match(c.tela(), /Entrada na mesa\s+5/);
  resposta = { estado: 'recusado', motivo: 'conflito_revisao' };
  await c.teclas(ENTER);
  await c.ver(/AVISO: Conflito de revisão/);
  assert.match(c.tela(), /Entrada na mesa\s+5/);
  resposta = { estado: 'recusado', motivo: 'porta_invalida' };
  await c.teclas(ENTER);
  await c.ver(/Recusado: porta inválida[\s\S]*saida ou ambas/);
  const esperado = ['vinculo_entrada_definir', { mesa: 'ui24r', equipamento: 'mic', porta: 'xlr', revisao: 2, entrada: 5 }];
  assert.deepEqual(c.fronteira.escritas(), [esperado, esperado, esperado]);
  const consultas = () => c.fronteira.pedidos.filter(([id]) => id === 'vinculo_entrada_consultar').length;
  const antes = consultas();
  await c.teclas(ESC);
  await c.ver(/ENTRADA NA MESA[\s\S]*Revisão\s+2/);
  assert.equal(consultas(), antes + 1);
});

test('entrada na mesa: remover envia sem confirmação e vínculo em uso mantém a vista', async (t) => {
  let resposta = { estado: 'recusado', motivo: 'vinculo_em_uso' };
  const c = await abrirVinculos(t, {
    vinculo_entrada_consultar: vinculos([VINCULO]), vinculo_entrada_remover: () => resposta,
  });
  await c.teclas(SETA_BAIXO, ENTER);
  await c.ver(/ERRO: Recusado: vínculo em uso\./);
  assert.match(c.tela(), /ENTRADA NA MESA/);
  resposta = { estado: 'vinculo_removido', revisao: 3 };
  await c.teclas(ENTER);
  await c.ver(/OK: Vínculo removido\./);
  const esperado = ['vinculo_entrada_remover', { mesa: 'ui24r', equipamento: 'mic', porta: 'xlr', revisao: 2 }];
  assert.deepEqual(c.fronteira.escritas(), [esperado, esperado]);
});

test('entrada na mesa: com duas mesas o operador escolhe; sem mesa nada é consultado', async (t) => {
  const outra = { ...MESA, id: 'mesa2', nome: 'Reserva' };
  let equipamentos = [MIC, MESA, outra];
  const fronteira = fronteiraSimulada({
    equipamento_listar: () => ({ estado: 'lido', equipamentos }),
    equipamento_consultar: { estado: 'lido', equipamento: { ...MIC, portas: [XLR] } },
  });
  const c = await abrirEquipamento(t, fronteira);
  await escolher(c, />\s+ENTRADA NA MESA/);
  await c.ver(/Escolha a mesa[\s\S]*> Mesa \(ui24r\)[\s\S]*Reserva \(mesa2\)/);
  await c.teclas(SETA_BAIXO, ENTER);
  await c.ver(/Mesa\s+mesa2/);
  assert.deepEqual(fronteira.pedidos.at(-1), ['vinculo_entrada_consultar', { mesa: 'mesa2' }]);
  await c.teclas(ESC);
  await c.ver(/>\s+ENTRADA NA MESA/);
  await pausa(30);
  equipamentos = [MIC];
  const antes = fronteira.pedidos.filter(([id]) => id === 'vinculo_entrada_consultar').length;
  await c.teclas(ENTER);
  await c.ver(/Nenhuma mesa ativa cadastrada\./);
  assert.equal(fronteira.pedidos.filter(([id]) => id === 'vinculo_entrada_consultar').length, antes);
});

test('RETORNO-VINCULO: a ficha do equipamento define e remove o retorno com os parâmetros da CLI', async (t) => {
  let resposta = { estado: 'recusado', motivo: 'equipamento_invalido' };
  let itens = [];
  const fronteira = fronteiraSimulada({
    equipamento_listar: { estado: 'lido', equipamentos: [MIC, MESA] },
    equipamento_consultar: { estado: 'lido', equipamento: { ...MIC, portas: [XLR] } },
    vinculo_retorno_consultar: () => ({ estado: 'consultado', mesa: 'ui24r', revisao: 2, vinculos: itens }),
    vinculo_retorno_definir: () => resposta,
  });
  const c = await abrirEquipamento(t, fronteira);
  await escolher(c, />\s+RETORNO NA MESA/);
  await c.ver(/RETORNO NA MESA[\s\S]*Auxiliares\s+sem vínculo/);
  assert.doesNotMatch(c.tela(), /Remover vínculo de retorno/);
  await pausa(30);
  await c.teclas(ENTER);
  await c.ver(/VÍNCULO DE RETORNO/);
  await c.teclas('3', ENTER, '4', ENTER, ENTER);
  await c.ver(/este equipamento não recebe retorno/);
  resposta = { estado: 'vinculo_salvo', revisao: 3 };
  itens = [{ equipamento: 'mic', auxiliares: [3, 4] }];
  await c.teclas(ENTER);
  await c.ver(/OK: Vínculo salvo\./);
  await c.ver(/Auxiliares\s+3, 4[\s\S]*Alterar vínculo de retorno[\s\S]*Remover vínculo de retorno/);
  await pausa(30);
  await c.teclas(SETA_BAIXO, ENTER);
  await c.ver(/OK: Vínculo removido\./);
  const definir = ['vinculo_retorno_definir',
    { mesa: 'ui24r', equipamento: 'mic', revisao: 2, auxiliar: 3, 'auxiliar-direito': 4 }];
  assert.deepEqual(fronteira.escritas(), [definir, definir,
    ['vinculo_retorno_remover', { mesa: 'ui24r', equipamento: 'mic', revisao: 2 }]]);
});

function cadastrosTemporarios(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-tui-'));
  t.after(() => { try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ } });
  const arquivo = path.join(dir, 'banco.json');
  return { arquivo, banco: criarBancoJsonTeste(arquivo) };
}

const fronteiraReal = (banco, operador) => criarFronteiraTui({
  fachada: criarFachadaOperacoes(criarOperacoesComuns()),
  ator: contextoOperadorPiloto,
  contexto: { cadastros: banco, terminal: operador ? TERMINAL : undefined, ator: contextoOperadorPiloto },
});

test('a fronteira usa o catálogo comum: a projeção é fechada e o efeito é visto pela CLI', async (t) => {
  assert.deepEqual([...catalogo.keys()].sort(), [...OPERACOES_TUI].sort());
  const { banco } = cadastrosTemporarios(t);
  const fronteira = fronteiraReal(banco, 'admin');
  assert.deepEqual(fronteira.listar(), [...catalogo.values()].filter(({ id }) => id !== 'voz_escutar'));
  assert.equal((await fronteira.despachar('pessoa_cadastrar', { id: 'ana', nome: 'Ana' })).estado, 'pessoa_cadastrada');
  let stdout = '';
  await executarCli(['pessoa', 'consultar', '--id', 'ana', '--json'], {
    cadastros: banco, terminal: TERMINAL, stdout: { write: (x) => { stdout += x; } }, stderr: { write() {} },
  });
  assert.equal(JSON.parse(stdout).pessoa.nome, 'Ana');
  assert.deepEqual(await fronteira.despachar('pessoa_remover_equipamento', { id: 'ana', equipamento: 'x' }), { estado: 'negado' });
});

test('a fachada devolve erros por campo sem autorizar nem executar', async (t) => {
  const { arquivo, banco } = cadastrosTemporarios(t);
  const antes = readFileSync(arquivo, 'utf8');
  const resposta = await fronteiraReal(banco, 'admin').despachar('pessoa_cadastrar', { nome: '   ', extra: 'x' });
  assert.deepEqual(resposta, { estado: 'invalido', erros: [
    { campo: 'nome', codigo: 'invalido' }, { campo: 'extra', codigo: 'desconhecido' },
  ] });
  assert.equal(readFileSync(arquivo, 'utf8'), antes);
});

test('a fronteira sem a identidade do terminal nega a escrita e não altera o cadastro', async (t) => {
  const { arquivo, banco } = cadastrosTemporarios(t);
  const antes = readFileSync(arquivo, 'utf8');
  const resposta = await fronteiraReal(banco, undefined).despachar('pessoa_cadastrar', { id: 'ana', nome: 'Ana' });
  assert.deepEqual(resposta, { estado: 'negado' });
  assert.equal(readFileSync(arquivo, 'utf8'), antes);
});

test('equipamentos pela fronteira real: o efeito é visto pela CLI e a revisão antiga conflita', async (t) => {
  const { banco } = cadastrosTemporarios(t);
  const fronteira = fronteiraReal(banco, 'admin');
  const mesa = { id: 'ui24r', tipo: 'mesa', nome: 'Mesa', porta: 'lan', 'funcao-audio': 'ambas' };
  assert.equal((await fronteira.despachar('equipamento_cadastrar', mesa)).estado, 'equipamento_cadastrado');
  assert.equal(classificar(await fronteira.despachar('equipamento_cadastrar', mesa), { mutacao: true }).mensagem,
    'Recusado: ID já cadastrado: ui24r');
  assert.equal((await fronteira.despachar('conexao_mesa_consultar', { mesa: 'ui24r' })).estado, 'nao_encontrado');
  const conexao = { mesa: 'ui24r', endereco: '10.0.0.2', adapter: 'fork-fixado', revisao: 0 };
  assert.equal((await fronteira.despachar('conexao_mesa_salvar', conexao)).estado, 'conexao_salva');
  assert.equal(classificar(await fronteira.despachar('conexao_mesa_salvar', conexao), { mutacao: true }).tipo, 'conflito');
  let stdout = '';
  await executarCli(['equipamento', 'consultar', '--id', 'ui24r', '--json'], {
    cadastros: banco, terminal: TERMINAL, stdout: { write: (x) => { stdout += x; } }, stderr: { write() {} },
  });
  assert.deepEqual(JSON.parse(stdout).equipamento.portas, [{ codigo: 'lan', nome: 'lan', funcaoAudio: 'ambas' }]);
  assert.deepEqual(await fronteiraReal(banco, undefined).despachar('equipamento_inativar', { id: 'ui24r' }), { estado: 'negado' });
  assert.equal((await fronteira.despachar('equipamento_listar')).equipamentos[0].ativo, true);
});

test('entrada na mesa pela fronteira real: a CLI vê o efeito e as recusas não gravam', async (t) => {
  const { arquivo, banco } = cadastrosTemporarios(t);
  const fronteira = fronteiraReal(banco, 'admin');
  for (const [id, funcao] of [['mic', 'saida'], ['violao', 'saida'], ['caixa', 'entrada']]) {
    await fronteira.despachar('equipamento_cadastrar', { id, tipo: 'equipamento', nome: id, porta: 'xlr', 'funcao-audio': funcao });
  }
  const mesa = 'mesa-topologia';
  const pedido = (equipamento, revisao, valores) => ({ mesa, equipamento, porta: 'xlr', revisao, ...valores });
  assert.equal((await fronteira.despachar('vinculo_entrada_definir', pedido('mic', 0, { entrada: 5 }))).estado, 'vinculo_salvo');
  let stdout = '';
  await executarCli(['instalacao', 'vinculo', 'consultar', '--mesa', mesa, '--json'], {
    cadastros: banco, terminal: TERMINAL, stdout: { write: (x) => { stdout += x; } }, stderr: { write() {} },
  });
  assert.deepEqual(JSON.parse(stdout), await fronteira.despachar('vinculo_entrada_consultar', { mesa }));
  const antes = readFileSync(arquivo, 'utf8');
  const recusa = async (id, parametros) => classificar(await fronteira.despachar(id, parametros), { mutacao: true });
  assert.equal((await recusa('vinculo_entrada_definir', pedido('violao', 0, { entrada: 6 }))).tipo, 'conflito');
  assert.match((await recusa('vinculo_entrada_definir', pedido('violao', 1, { entrada: 5 }))).mensagem, /ocupada por mic/);
  assert.match((await recusa('vinculo_entrada_definir', pedido('caixa', 1, { entrada: 6 }))).mensagem, /porta inválida/);
  assert.deepEqual(await fronteiraReal(banco, undefined).despachar('vinculo_entrada_remover', pedido('mic', 1)),
    { estado: 'negado' });
  assert.equal(readFileSync(arquivo, 'utf8'), antes);
  assert.deepEqual(await fronteira.despachar('vinculo_entrada_remover', pedido('mic', 1)),
    { estado: 'vinculo_removido', revisao: 2 });
});

function terminalSimulado() {
  const stdin = new EventEmitter();
  const modos = [];
  let dado = null;
  Object.assign(stdin, {
    isTTY: true, setEncoding() {}, resume() {}, pause() {}, ref() {}, unref() {},
    setRawMode: (modo) => { modos.push(modo); },
    read: () => { const atual = dado; dado = null; return atual; },
    digitar(tecla) { dado = tecla; stdin.emit('readable'); },
  });
  const saida = Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 40, texto: '' });
  saida.write = (parte, ...resto) => { saida.texto += parte; resto.find((x) => typeof x === 'function')?.(); return true; };
  return { stdin, stdout: saida, stderr: saida, modos };
}

for (const [nome, tecla] of [['Ctrl+C', CTRL_C], ['q', 'q'], ['Esc', ESC]]) {
  test(`o terminal encerra com ${nome} no início e devolve o modo de entrada`, async (t) => {
    const { arquivo } = cadastrosTemporarios(t);
    const { modos, ...fluxos } = terminalSimulado();
    const execucao = iniciarTui([], { ...fluxos, ambiente: { SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_OPERADOR: 'admin' } });
    await ate(() => modos.includes(true) && /OK: disponível/.test(fluxos.stdout.texto), 'terminal não abriu');
    await pausa(30);
    fluxos.stdin.digitar(tecla);
    assert.equal(await execucao, 0);
    assert.equal(modos.at(-1), false);
  });
}

test("PATCH-CONFERENCIA-NAO-BLOQUEIA: o terminal abre, avisa e encerra com a mesa desligada", async (t) => {
  const { arquivo, banco } = cadastrosTemporarios(t);
  banco.conexaoMesa.salvar({ mesa: 'mesa-topologia', endereco: '127.0.0.1:9', adapter: 'fork-fixado', revisao: 0 });
  const { modos, ...fluxos } = terminalSimulado();
  const execucao = iniciarTui([], { ...fluxos, ambiente: { SOUNDCRAFT_BANCO: arquivo } });
  await ate(() => /Patch da mesa\s+conferindo…/.test(fluxos.stdout.texto) && /OK: disponível/.test(fluxos.stdout.texto), 'início não abriu');
  for (let i = 0; i < 1000 && !/não conferido \(mesa sem conexão\)/.test(fluxos.stdout.texto); i += 1) await pausa(10);
  assert.match(fluxos.stdout.texto, /AVISO: não conferido \(mesa sem conexão\)/);
  fluxos.stdin.digitar('q');
  assert.equal(await execucao, 0);
  assert.equal(modos.at(-1), false);
});

test('o terminal encerra com Ctrl+C na área de equipamentos e devolve o modo de entrada', async (t) => {
  const { arquivo } = cadastrosTemporarios(t);
  const { modos, ...fluxos } = terminalSimulado();
  const execucao = iniciarTui([], { ...fluxos, ambiente: { SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_OPERADOR: 'admin' } });
  await ate(() => modos.includes(true) && /OK: disponível/.test(fluxos.stdout.texto), 'terminal não abriu');
  await pausa(30);
  fluxos.stdin.digitar(SETA_BAIXO);
  await pausa(30);
  fluxos.stdin.digitar(ENTER);
  await ate(() => /Cadastrar equipamento/.test(fluxos.stdout.texto), 'área não abriu');
  await pausa(30);
  fluxos.stdin.digitar(CTRL_C);
  assert.equal(await execucao, 0);
  assert.equal(modos.at(-1), false);
});

async function abrirAreaEventos(t, fronteira) {
  const c = await abrir(t, fronteira);
  await c.teclas(SETA_BAIXO, SETA_BAIXO, ENTER);
  await c.ver(/EQUIPES E EVENTOS/);
  await pausa(30);
  /** Digita e espera a tela pedida, com uma folga para a consulta e o novo manipulador de teclas. */
  c.ir = async (padrao, ...teclas) => {
    await c.teclas(...teclas);
    await c.ver(padrao);
    await pausa(30);
  };
  return c;
}

async function abrirEvento(t, fronteira) {
  const c = await abrirAreaEventos(t, fronteira);
  await c.ir(/EVENTOS[\s\S]*\+ Cadastrar evento/, SETA_BAIXO, ENTER);
  await c.ir(/EVENTO: [\s\S]*PESSOAS/, SETA_BAIXO, ENTER);
  return c;
}

test('equipes: consulta, cadastro, alteração e integrantes enviam o ID e os parâmetros de cada operação', async (t) => {
  const fronteira = fronteiraSimulada({ pessoa_listar: { estado: 'lido',
    pessoas: [ANA, { id: 'bia', nome: 'Bia', ativa: true }] },
  equipe_criar: { estado: 'equipe_criada', equipe: { id: 'coral', nome: 'Coral' } } });
  const c = await abrirAreaEventos(t, fronteira);
  await c.ir(/Louvor\s+louvor\s+lv/, ENTER);
  assert.deepEqual(fronteira.pedidos.at(-1), ['equipe_listar', {}]);
  await c.ir(/CADASTRAR EQUIPE/, ENTER);
  await c.ir(/Equipe cadastrada\./, 'Coral', ENTER, ENTER);
  await c.ir(/EQUIPE: /, '');
  await c.ir(/EQUIPES[\s\S]*Louvor\s+louvor/, ESC);
  await c.ir(/EQUIPE: Louvor[\s\S]*INTEGRANTES \(1\)[\s\S]*Ana\s+Baixo/, SETA_BAIXO, ENTER);
  assert.deepEqual(fronteira.pedidos.slice(-2),
    [['equipe_consultar', { id: 'louvor' }], ['equipe_vinculos_consultar', { id: 'louvor' }]]);
  await c.ir(/ALTERAR EQUIPE/, ENTER);
  await c.ir(/Equipe alterada\./, ENTER, ' Novo', ENTER, ENTER);
  await escolher(c, /> Adicionar integrante com papel habitual/);
  await c.ir(/ADICIONAR INTEGRANTE/, '');
  await referencia(c, 'Bia');
  await referencia(c);
  await c.ir(/Integrante adicionado\./, ENTER);
  await escolher(c, />\s+Ana/);
  await c.ir(/INTEGRANTE: Ana[\s\S]*Papéis habituais\s+Baixo/, '');
  await escolher(c, /> Alterar papéis habituais/);
  await c.ir(/Alterar papéis habituais: não há operação no catálogo comum\./, '');
  await escolher(c, /> Remover da equipe/);
  await c.ir(/Integrante removido\./, '');
  await escolher(c, /> Excluir equipe/);
  await c.ir(/Equipe excluída\./, '');
  assert.deepEqual(fronteira.escritas(), [
    ['equipe_criar', { nome: 'Coral' }],
    ['equipe_atualizar', { id: 'louvor', codigo: 'lv', nome: 'Louvor Novo' }],
    ['equipe_adicionar_integrante', { id: 'louvor', pessoa: 'bia' }],
    ['equipe_remover_integrante', { id: 'louvor', pessoa: 'ana' }],
    ['equipe_excluir', { id: 'louvor' }],
  ]);
});

test('eventos: vazio, falha, negação e recusa têm mensagens diferentes e não viram lista vazia', async (t) => {
  let resposta = { estado: 'lido', eventos: [] };
  let atual = { estado: 'falha_leitura' };
  const fronteira = fronteiraSimulada({ evento_listar: () => resposta, evento_atual: () => atual,
    evento_criar: { estado: 'recusado', motivo: 'ID já cadastrado: culto' } });
  const c = await abrirAreaEventos(t, fronteira);
  await c.ir(/Nenhum evento cadastrado\.[\s\S]*\+ Cadastrar evento/, SETA_BAIXO, ENTER);
  resposta = { estado: 'negado' };
  await c.ir(/Não foi possível listar\. Acesso negado/, 'r');
  assert.doesNotMatch(c.tela(), /Nenhum evento|Cadastrar evento/);
  resposta = { estado: 'falha' };
  await c.ir(/Não foi possível listar\. Falha na consulta/, 'r');
  resposta = { estado: 'lido', eventos: [] };
  await c.ir(/\+ Cadastrar evento/, 'r');
  await c.ir(/CADASTRAR EVENTO/, ENTER);
  await c.ir(/Recusado: ID já cadastrado: culto/, 'Culto', ENTER, ENTER);
  assert.match(c.tela(), /> Identificador[\s\S]*Nome \*\s+Culto/);
  assert.deepEqual(fronteira.escritas(), [['evento_criar', { nome: 'Culto' }]]);
  await c.ir(/Cadastrar evento/, ESC);
  await c.ir(/EQUIPES E EVENTOS/, ESC);
  await c.ir(/EVENTO ATUAL[\s\S]*Não foi possível consultar\. Falha na consulta/, SETA_BAIXO, SETA_BAIXO, ENTER);
  atual = PADRAO;
  await c.ir(/Origem\s+padrão[\s\S]*Evento sem nome[\s\S]*Abrir evento/, 'r');
  assert.doesNotMatch(c.tela(), /Não foi possível|Nenhum evento em vigor/);
  atual = { estado: 'selecao_necessaria', motivo: 'referencia_invalida' };
  await c.ir(/não foi encontrado/, 'r');
  atual = { estado: 'recuperado', origem: 'manual', evento: EVENTO };
  await c.ir(/Identificador\s+culto[\s\S]*Abrir evento/, 'r');
  await c.ir(/EVENTO: [\s\S]*PESSOAS/, ENTER);
});

test('seleção do evento envia um único pedido com o ID, sem etapa intermediária', async (t) => {
  const fronteira = fronteiraSimulada();
  const c = await abrirEvento(t, fronteira);
  const antes = fronteira.pedidos.length;
  await escolher(c, /> Selecionar como evento atual/);
  await c.ir(/Evento selecionado\./, '');
  assert.match(c.tela(), /Identificador\s+culto[\s\S]*> Selecionar como evento atual/);
  // Depois do único pedido de escrita, a ficha só consulta de novo.
  assert.deepEqual(fronteira.pedidos[antes], ['evento_selecionar', { id: 'culto' }]);
  assert.deepEqual(fronteira.escritas(), [['evento_selecionar', { id: 'culto' }]]);
});

test('seleção recusada mantém o evento na tela sem reenviar', async (t) => {
  const fronteira = fronteiraSimulada({
    evento_selecionar: { estado: 'recusado', motivo: 'evento não encontrado: culto' } });
  const c = await abrirEvento(t, fronteira);
  await escolher(c, /> Selecionar como evento atual/);
  await c.ir(/Recusado: evento não encontrado: culto/, '');
  assert.match(c.tela(), /Identificador(?: \*)?\s+culto/);
  assert.deepEqual(fronteira.escritas(), [['evento_selecionar', { id: 'culto' }]]);
});

test('participantes e equipamentos do evento: inclusão com inteiros, remoção e ações indisponíveis', async (t) => {
  // A fachada real recusa o texto em campo inteiro; a porta simulada repete essa resposta.
  const fronteira = fronteiraSimulada({ evento_adicionar_participante: (parametros) => (
    typeof parametros['retorno-digital'] === 'string'
      ? { estado: 'invalido', erros: [{ campo: 'retorno-digital', codigo: 'invalido' }] }
      : respostasPadrao.evento_adicionar_participante),
  pessoa_listar: { estado: 'lido', pessoas: [ANA, { id: 'bia', nome: 'Bia', ativa: true }] },
  papel_listar: { estado: 'lido', papeis: [PAPEL, { id: 'voz', nome: 'Voz', codigo: 'vz' }] },
  equipamento_listar: { estado: 'lido', equipamentos: [{ id: 'fone', nome: 'Fone', tipo: 'fone', ativo: true }] } });
  const c = await abrirEvento(t, fronteira);
  assert.match(c.tela(), /PESSOAS \(1\)[\s\S]*Ana\s+Baixo\s+Microfone, canal 2/);
  await escolher(c, /> Adicionar pessoa com papel e retorno digital/);
  await c.ir(/ADICIONAR PARTICIPANTE/, '');
  await referencia(c, 'Bia');
  await referencia(c, 'Voz');
  await c.ir(/Retorno digital[\s\S]*ERRO: Valor inválido/, 'x', ENTER, ENTER);
  assert.deepEqual(fronteira.escritas(),
    [['evento_adicionar_participante', { id: 'culto', pessoa: 'bia', papel: 'voz', 'retorno-digital': 'x' }]]);
  await c.ir(/Retorno digital\s+_/, APAGAR);
  await c.ir(/Participante adicionado\./, '3', ENTER, ENTER);
  await escolher(c, />\s+Ana/);
  await c.ir(/PARTICIPANTE: Ana[\s\S]*Papéis no evento\s+Baixo/, '');
  await escolher(c, /> Substituir participante \(indisponível\)/);
  await c.ir(/Substituir participante: não há operação/, '');
  await escolher(c, /> Remover do evento/);
  await c.ir(/Participante removido\./, '');
  await escolher(c, />\s+\+ Adicionar equipamento/);
  await c.ir(/ATRIBUIR EQUIPAMENTO/, '');
  await referencia(c, 'Fone');
  await referencia(c);
  await c.ir(/Equipamento atribuído\./, '4', ENTER, ENTER);
  assert.match(c.tela(), /Microfone\s+Ana\s+canal 2/);
  await escolher(c, />\s+Microfone\s/);
  await c.ir(/EQUIPAMENTO ATRIBUÍDO/, '');
  await escolher(c, /> Remover atribuição/);
  await c.ir(/Atribuição removida\./, '');
  assert.deepEqual(fronteira.escritas().slice(1), [
    ['evento_adicionar_participante', { id: 'culto', pessoa: 'bia', papel: 'voz', 'retorno-digital': 3 }],
    ['evento_remover_participante', { id: 'culto', pessoa: 'ana' }],
    ['evento_adicionar_equipamento', { id: 'culto', equipamento: 'fone', canal: 4 }],
    ['evento_remover_equipamento', { id: 'culto', equipamento: 'mic', canal: 2, uso: 'culto-mic-2' }],
  ]);
});

test('etapas: consulta, criação, renomeação e exclusão levam a revisão consultada e o conflito não reenvia', async (t) => {
  let renomear = { estado: 'recusado', motivo: 'conflito_revisao' };
  const fronteira = fronteiraSimulada({ evento_etapa_renomear: () => renomear });
  const c = await abrirEvento(t, fronteira);
  assert.match(c.tela(), /ETAPAS \(1\)[\s\S]*Passagem\s/);
  assert.doesNotMatch(c.tela(), /liberada|restrita|Acesso/);
  await escolher(c, />\s+\+ Adicionar etapa/);
  await c.ir(/CADASTRAR ETAPA[\s\S]*Nome \*/, '');
  assert.doesNotMatch(c.tela(), /Identificador|Revisão|Encarnação/);
  await c.ir(/Etapa cadastrada\./, 'Coral', ENTER, ENTER);
  await escolher(c, />\s+Passagem\s/);
  await c.ir(/ETAPA: Passagem/, '');
  assert.deepEqual(fronteira.pedidos.at(-1), ['evento_etapa_consultar', { evento: 'culto', id: 'passagem' }]);
  await c.ir(/RENOMEAR ETAPA/, ENTER);
  await c.ir(/Conflito de revisão\./, ' 2', ENTER, ENTER);
  assert.match(c.tela(), /Nome \*\s+Passagem 2/);
  renomear = { estado: 'inalterada' };
  await c.ir(/Etapa renomeada\./, ENTER);
  await escolher(c, /> Excluir etapa/);
  await c.ir(/Etapa excluída\./, '');
  const base = { evento: 'culto', encarnacao: 4, revisao: 7 };
  const renomeada = ['evento_etapa_renomear', { ...base, id: 'passagem', nome: 'Passagem 2' }];
  assert.deepEqual(fronteira.escritas(), [
    ['evento_etapa_criar', { ...base, nome: 'Coral' }],
    renomeada, renomeada,
    ['evento_etapa_excluir', { ...base, id: 'passagem' }],
  ]);
});

test('etapas: trocar a etapa atual envia um pedido explícito e a ficha não fala de acesso', async (t) => {
  const fronteira = fronteiraSimulada();
  const c = await abrirEvento(t, fronteira);
  await escolher(c, />\s+Passagem\s/);
  await c.ir(/Nome\s+Passagem[\s\S]*Tornar etapa atual/, '');
  assert.match(c.tela(), /Etapa atual\s+não/);
  assert.doesNotMatch(c.tela(), /Acesso|Restringir|Liberar/);
  await escolher(c, /> Tornar etapa atual/);
  await c.ir(/Etapa atual definida\./, '');
  assert.deepEqual(fronteira.escritas(), [['evento_etapa_trocar', { evento: 'culto', id: 'passagem' }]]);
});

test('eventos pela fronteira real: a CLI vê o efeito e a revisão antiga da etapa conflita', async (t) => {
  const { banco } = cadastrosTemporarios(t);
  const fronteira = fronteiraReal(banco, 'admin');
  const enviar = async (id, parametros) => (await fronteira.despachar(id, parametros)).estado;
  assert.equal(await enviar('evento_atual'), 'recuperado');
  assert.equal(await enviar('evento_criar', { id: 'culto', nome: 'Culto' }), 'evento_criado');
  assert.equal(await enviar('equipe_criar', { id: 'louvor', codigo: 'lv', nome: 'Louvor' }), 'equipe_criada');
  const { revisao } = await fronteira.despachar('evento_etapa_listar', { evento: 'culto' });
  const etapa = { evento: 'culto', id: 'coral', nome: 'Coral',
    encarnacao: revisao.encarnacao, revisao: revisao.contador };
  assert.equal(await enviar('evento_etapa_criar', etapa), 'alterada');
  assert.equal(classificar(await fronteira.despachar('evento_etapa_criar', etapa), { mutacao: true }).tipo, 'conflito');
  assert.equal(classificar(await fronteira.despachar('evento_excluir', { id: 'culto' }), { mutacao: true }).mensagem,
    'Recusado: evento tem etapas cadastradas');
  assert.equal(await enviar('evento_selecionar', { id: 'culto' }), 'evento_selecionado');
  const nascida = await fronteira.despachar('evento_etapa_atual');
  assert.equal(nascida.etapa.id, 'passagem-de-som');
  assert.equal(await enviar('evento_etapa_trocar', { id: 'coral' }), 'etapa_trocada');
  assert.equal(classificar(await fronteira.despachar('evento_etapa_trocar', { id: 'passagem-de-som' }),
    { mutacao: true }).tipo, 'persistido');
  let stdout = '';
  await executarCli(['evento', 'atual', '--json'], {
    cadastros: banco, terminal: TERMINAL, stdout: { write: (x) => { stdout += x; } }, stderr: { write() {} },
  });
  assert.equal(JSON.parse(stdout).evento.id, 'culto');
  assert.deepEqual(await fronteiraReal(banco, undefined).despachar('evento_selecionar', { id: 'culto' }), { estado: 'negado' });
});

test('o terminal encerra com Ctrl+C na área de eventos e devolve o modo de entrada', async (t) => {
  const { arquivo } = cadastrosTemporarios(t);
  const { modos, ...fluxos } = terminalSimulado();
  const execucao = iniciarTui([], { ...fluxos, ambiente: { SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_OPERADOR: 'admin' } });
  await ate(() => modos.includes(true) && /OK: disponível/.test(fluxos.stdout.texto), 'terminal não abriu');
  for (const tecla of [SETA_BAIXO, SETA_BAIXO, ENTER]) {
    await pausa(30);
    fluxos.stdin.digitar(tecla);
  }
  await ate(() => /Evento atual/.test(fluxos.stdout.texto), 'área não abriu');
  await pausa(30);
  fluxos.stdin.digitar(CTRL_C);
  assert.equal(await execucao, 0);
  assert.equal(modos.at(-1), false);
});

/** Abre Perfis e acessos e, nela, a vista da posição pedida (0 perfis, 1 concessões, 2 pessoas). */
async function abrirAcessos(t, fronteira, posicao) {
  const c = await abrir(t, fronteira);
  c.ir = async (padrao, ...teclas) => {
    await c.teclas(...teclas);
    await c.ver(padrao);
    await pausa(30);
  };
  await c.ir(/PERFIS E ACESSOS/, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, ENTER);
  if (posicao !== undefined) await c.teclas(...Array(posicao).fill(SETA_BAIXO), ENTER);
  await pausa(30);
  return c;
}

/** Na vista de concessões do perfil `baixo`, com a consulta respondida. */
async function abrirConcessoes(t, fronteira) {
  const c = await abrirAcessos(t, fronteira, 1);
  await c.ir(/Baixo\s+baixo/, '');
  await c.ir(/CONCESSÕES DO PERFIL[\s\S]*Revisão\s+5/, ENTER);
  return c;
}

test('perfis: consulta, cadastro, alteração e exclusão enviam o ID e os parâmetros de cada operação', async (t) => {
  const fronteira = fronteiraSimulada();
  const c = await abrirAcessos(t, fronteira, 0);
  await c.ir(/Baixo\s+baixo\s+bx/, '');
  assert.deepEqual(fronteira.pedidos.at(-1), ['papel_listar', {}]);
  await c.ir(/CADASTRAR PERFIL/, ENTER);
  await c.ir(/Perfil cadastrado\./, 'voz', ENTER, 'vz', ENTER, 'Voz', ENTER, ENTER);
  await c.ir(/Baixo\s+baixo\s+bx/, ESC);
  await c.ir(/PERFIL: Baixo[\s\S]*Código\s+bx/, SETA_BAIXO, ENTER);
  assert.deepEqual(fronteira.pedidos.slice(-4), [
    ['papel_consultar', { id: 'baixo' }], ['papel_vinculos_consultar', { id: 'baixo' }],
    ['acl_consultar', { papel: 'baixo' }], ['acl_permissoes', {}],
  ]);
  await c.ir(/ALTERAR PERFIL/, ENTER);
  await c.ir(/Perfil alterado\./, ENTER, ' B', ENTER, ENTER);
  await escolher(c, /> Excluir perfil/);
  await c.ir(/Perfil excluído\./, '');
  assert.deepEqual(fronteira.escritas(), [
    ['papel_cadastrar', { id: 'voz', codigo: 'vz', nome: 'Voz' }],
    ['papel_atualizar', { id: 'baixo', codigo: 'bx', nome: 'Baixo B' }],
    ['papel_excluir', { id: 'baixo' }],
  ]);
});

test('perfis das pessoas: associar e remover levam a pessoa e o perfil, sem confirmação adicional', async (t) => {
  const fronteira = fronteiraSimulada({ papel_listar: { estado: 'lido',
    papeis: [PAPEL, { id: 'voz', nome: 'Voz', codigo: 'vz' }] } });
  const c = await abrirAcessos(t, fronteira, 2);
  await c.ir(/Ana\s+ana/, '');
  await c.ir(/PERFIS DA PESSOA[\s\S]*\+ Associar perfil/, ENTER);
  assert.deepEqual(fronteira.pedidos.at(-1), ['pessoa_consultar', { id: 'ana' }]);
  await c.ir(/ASSOCIAR PERFIL/, ENTER);
  await referencia(c, 'Voz');
  await referencia(c);
  await c.ir(/Perfil associado\./, ENTER);
  await c.ir(/Remover da pessoa/, SETA_BAIXO, ENTER);
  await c.ir(/Perfil removido da pessoa\./, ENTER);
  assert.deepEqual(fronteira.escritas(), [
    ['pessoa_associar_papel', { id: 'ana', papel: 'voz' }],
    ['pessoa_remover_papel', { id: 'ana', papel: 'baixo' }],
  ]);
});

test('concessões: conceder e revogar levam evento, escopo e a revisão consultada', async (t) => {
  let conceder = { estado: 'alterada', revisao: 6 };
  const fronteira = fronteiraSimulada({ acl_conceder: () => conceder });
  const c = await abrirConcessoes(t, fronteira);
  assert.deepEqual(fronteira.pedidos.slice(-2), [['acl_consultar', { papel: 'baixo' }], ['acl_permissoes', {}]]);
  assert.match(c.tela(), /Só em um evento[\s\S]*Silenciar envio\s+Mesa ui24r, Canal ch\.0, Saída aux\.0\s+culto/);
  await escolher(c, />\s+\+ Acrescentar/);
  await c.ir(/ACRESCENTAR OPERAÇÕES/, '');
  await c.ir(/ALCANCE/, ' ', ENTER);
  await c.ir(/ACRESCENTAR REGRAS[\s\S]*Revisão\s+5/, '4');
  await referencia(c, 'Culto');
  await referencia(c, 'Mesa');
  await c.ir(/Regras acrescentadas\./, 'ch.1', ENTER, 'aux.1', ENTER, ENTER);
  conceder = { estado: 'inalterada', revisao: 5 };
  await c.ir(/ACRESCENTAR OPERAÇÕES/, ENTER);
  await c.ir(/ALCANCE/, SETA_BAIXO, ENTER, ' ', ENTER);
  assert.doesNotMatch(c.tela(), /Próprio retorno/);
  await c.ir(/ACRESCENTAR REGRAS/, '3');
  await referencia(c, 'Culto');
  await referencia(c, 'Mesa');
  await c.ir(/Nada mudou\./, 'ch.1', ENTER, ENTER);
  await escolher(c, />\s+Silenciar envio/);
  await c.ir(/RETIRAR REGRAS[\s\S]*\[x\] Silenciar envio/, '');
  await c.ir(/Regras retiradas\./, ENTER);
  const base = { evento: 'culto', papel: 'baixo', revisao: 5, alcance: 'fixo' };
  assert.deepEqual(fronteira.escritas(), [
    ['acl_conceder', { ...base, permissao: 'mute_envio_mesa', mesa: 'ui24r', canal: 'ch.1', saida: 'aux.1' }],
    ['acl_conceder', { ...base, permissao: 'nivel_canal_mesa', mesa: 'ui24r', canal: 'ch.1' }],
    ['acl_revogar', { ...base, ...REGRA }],
  ]);
});

test('concessões: recusa e conflito de revisão preservam a tela e não reenviam', async (t) => {
  let revogar = { estado: 'recusado', motivo: 'acesso_negado', permissao: 'atribuir_perfil_administrador' };
  const fronteira = fronteiraSimulada({ acl_revogar: () => revogar,
    acl_conceder: { estado: 'recusado', motivo: 'conflito_revisao' } });
  const c = await abrirConcessoes(t, fronteira);
  await escolher(c, />\s+\+ Acrescentar/);
  await c.ir(/ACRESCENTAR OPERAÇÕES/, '');
  await c.ir(/ALCANCE/, ' ', ENTER);
  await c.ir(/ACRESCENTAR REGRAS/, '4');
  await referencia(c, 'Culto');
  await referencia(c, 'Mesa');
  await c.ir(/Conflito de revisão\./, 'ch.1', ENTER, 'aux.1', ENTER, ENTER);
  assert.match(c.tela(), /Canal\s+ch\.1/);
  await c.ir(/ALCANCE/, ESC);
  await c.ir(/ACRESCENTAR OPERAÇÕES/, ESC);
  await c.ir(/CONCESSÕES DO PERFIL[\s\S]*Revisão\s+5/, ESC);
  await escolher(c, />\s+Silenciar envio/);
  await c.ir(/RETIRAR REGRAS/, '');
  await c.ir(/Recusado: falta a permissão para dar ou retirar o perfil de administrador/, ENTER);
  revogar = { estado: 'recusado', motivo: 'evento_divergente' };
  await c.ir(/Recusado: o evento atual mudou/, ENTER);
  assert.match(c.tela(), /\[x\] Silenciar envio/);
  assert.deepEqual(fronteira.escritas().map(([id]) => id), ['acl_conceder', 'acl_revogar', 'acl_revogar']);
});

test('acessos: vazio, falha e recusa da consulta são diferentes e só o sucesso oferece escrita', async (t) => {
  let acl = { estado: 'recusado', motivo: 'acesso_negado' };
  let papeis = { estado: 'lido', papeis: [PAPEL] };
  const fronteira = fronteiraSimulada({ acl_consultar: () => acl, papel_listar: () => papeis });
  const c = await abrirAcessos(t, fronteira, 1);
  await c.ir(/Baixo\s+baixo/, '');
  await c.ir(/Não foi possível consultar\. Recusado: acesso_negado/, ENTER);
  assert.doesNotMatch(c.tela(), /Acrescentar|Nenhuma regra/);
  acl = { estado: 'falha' };
  await c.ir(/Não foi possível consultar\. Falha na consulta/, 'r');
  assert.doesNotMatch(c.tela(), /Acrescentar|Nenhuma regra/);
  acl = { ...ACL, regras: [] };
  await c.ir(/Nenhuma regra geral\.[\s\S]*\+ Acrescentar/, 'r');
  papeis = { estado: 'falha' };
  await c.ir(/Não foi possível listar\. Falha na consulta/, ESC);
  assert.doesNotMatch(c.tela(), /Nenhum perfil/);
  papeis = { estado: 'lido', papeis: [] };
  await c.ir(/Nenhum perfil cadastrado\./, 'r');
  assert.deepEqual(fronteira.escritas(), []);
});

test('acessos sem operação aparecem indisponíveis, explicam o motivo e não fazem pedido', async (t) => {
  const fronteira = fronteiraSimulada();
  const c = await abrirAcessos(t, fronteira);
  assert.match(c.tela(), /Concessões por campo \(indisponível\)/);
  const antes = fronteira.pedidos.length;
  await c.ir(/Concessões por campo: não há operação no catálogo comum\./, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, ENTER);
  assert.equal(fronteira.pedidos.length, antes);
  await c.ir(/CONCESSÕES: ESCOLHA O PERFIL[\s\S]*Baixo/, SETA_CIMA, SETA_CIMA, ENTER);
  await c.ir(/CONCESSÕES DO PERFIL[\s\S]*gestao_antiga\s+Qualquer/, ENTER);
  assert.deepEqual(fronteira.escritas(), []);
});

async function abrirPerfilJson(t, depoisDeGravar) {
  const { banco, arquivo } = cadastrosTemporarios(t);
  const fronteira = fronteiraReal(banco, 'admin');
  const enviar = fronteira.despachar;
  assert.equal((await enviar('papel_cadastrar', PAPEL)).estado, 'papel_cadastrado');
  assert.equal((await enviar('evento_criar', { id: 'culto', nome: 'Culto' })).estado, 'evento_criado');
  assert.equal((await enviar('equipamento_cadastrar',
    { id: 'ui24r', tipo: 'mesa', nome: 'Mesa', porta: 'aux', 'funcao-audio': 'saida' })).estado, 'equipamento_cadastrado');
  const escritas = [];
  const c = await abrirAcessos(t, { ...fronteira, despachar: async (op, dados, contexto) => {
    if (!CONSULTAS.includes(op)) escritas.push([op, dados]);
    const resposta = await enviar(op, dados, contexto);
    await depoisDeGravar?.(enviar, op, dados, resposta);
    return resposta;
  } }, 0);
  await c.ir(/Baixo\s+baixo/, '');
  await escolher(c, />\s+Baixo\s+baixo/);
  await c.ir(/PERFIL: Baixo[\s\S]*\+ Acrescentar/, '');
  const ler = (papel) => fronteiraReal(abrirBancoJsonTeste(arquivo), 'admin').despachar('acl_consultar', { papel });
  return { c, enviar, ler, escritas };
}

test('TUI-PERFIL-ALCANCE: a ficha filtra os alcances comuns e grava e retira várias regras no JSON', async (t) => {
  const { c, ler, escritas } = await abrirPerfilJson(t);
  await escolher(c, />\s+\+ Acrescentar/);
  await c.ir(/ACRESCENTAR OPERAÇÕES[\s\S]*ENVIO/, '');
  await escolherOperacoes(c, /Silencia ou libera o envio/, /Ajusta o nível absoluto do envio/, /Ajusta o nível absoluto de um canal/);
  assert.match(c.tela(), /Próprio microfone[\s\S]*Qualquer[\s\S]*Alvo específico/);
  assert.doesNotMatch(c.tela(), /Próprio retorno/);
  await c.ir(/ACRESCENTAR REGRAS/, '1');
  await referencia(c);
  await c.ir(/Regras acrescentadas\./, ENTER);
  await c.ver(/Próprio microfone/);
  const regras = ['mute_envio_mesa', 'nivel_envio_mesa', 'nivel_canal_mesa']
    .map((permissao) => ({ permissao, alcance: 'proprio_canal' }));
  assert.deepEqual(await ler('baixo'), { estado: 'consultado', revisao: 3, regras });
  assert.match(c.tela(), /O que pode\s+Onde[\s\S]*Próprio microfone/);
  assert.doesNotMatch(c.tela(), /Só em um evento/);
  await escolher(c, />\s+Retirar regras/);
  await c.ir(/RETIRAR REGRAS/, '');
  await c.ir(/Regras retiradas\./, ' ', SETA_BAIXO, ' ', ENTER);
  assert.deepEqual(await ler('baixo'), { estado: 'consultado', revisao: 5, regras: regras.slice(2) });
  assert.deepEqual(escritas, [...regras, ...regras.slice(0, 2)].map((regra, revisao) =>
    [revisao < 3 ? 'acl_conceder' : 'acl_revogar', { papel: 'baixo', revisao, ...regra }]));
});


test('TUI-ACESSO-LOTE: o grupo marcado vira uma regra por operação dele, sem repetir a que o perfil já tem', async (t) => {
  const { c, enviar, ler, escritas } = await abrirPerfilJson(t);
  assert.equal((await enviar('acl_conceder', { papel: 'baixo', permissao: 'gate_canal_mesa', alcance: 'qualquer', revisao: 0 })).estado, 'alterada');
  await c.teclas('r');
  await c.ver(/PERFIL: Baixo[\s\S]*Qualquer[\s\S]*Retirar regras/);
  await escolher(c, />\s+\+ Acrescentar/);
  await c.ir(/Marcar todas \(\d+\)[\s\S]*Nada marcado\. Use Espaço/, ENTER);
  await focar(c, />.*Consulta gate, compressor/);
  await c.ir(/PROCESSAMENTOS[\s\S]*> \[ \] Marcar o grupo \(5\)/, SETA_CIMA);
  await c.ir(/> \[x\] Marcar o grupo \(5\)/, ' ');
  await c.ir(/\[-\] Marcar o grupo \(5\)/, SETA_BAIXO, ' ');
  await c.ir(/ALCANCE[\s\S]*4 operações marcadas/, ENTER);
  assert.doesNotMatch(c.tela(), /Acesso total/);
  // Voltar preserva as marcas.
  await c.ir(/4 de \d+ selecionadas/, ESC);
  await c.ir(/ALCANCE/, ENTER);
  await focar(c, />.*Qualquer/);
  await c.ir(/ACRESCENTAR REGRAS/, ENTER);
  await focar(c, />\s+\[Salvar\]/);
  await c.ir(/Regras acrescentadas\./, ENTER);
  assert.deepEqual(escritas.map(([, { permissao, alcance }]) => [permissao, alcance]),
    ['compressor_canal_mesa', 'deesser_canal_mesa', 'eq_canal_mesa'].map((permissao) => [permissao, 'qualquer']));
  assert.equal((await ler('baixo')).regras.length, 4);
});

test('TUI-ACESSO-LOTE: marcar todas oferece acesso total em uma regra e não inclui o administrador', async (t) => {
  const { c, ler, escritas } = await abrirPerfilJson(t);
  await escolher(c, />\s+\+ Acrescentar/);
  await c.ver(/Marcar todas/);
  await c.ir(/> \[ \] Marcar todas/, SETA_CIMA, SETA_CIMA);
  await c.ir(/> \[x\] Marcar todas/, ' ');
  await c.ir(/\[ \] Atribui ou retira o perfil administrador/, SETA_CIMA);
  await c.ir(/ALCANCE[\s\S]*> 1\. Qualquer: uma regra por operação[\s\S]*2\. Acesso total: uma regra só/, ENTER);
  await c.ir(/ACRESCENTAR REGRAS[\s\S]*Todas as operações, exceto/, '2');
  await focar(c, />\s+\[Salvar\]/);
  await c.ir(/Regras acrescentadas\./, ENTER);
  assert.deepEqual(escritas, [['acl_conceder', { papel: 'baixo', permissao: 'todas', alcance: 'qualquer', revisao: 0 }]]);
  assert.deepEqual((await ler('baixo')).regras, [{ permissao: 'todas', alcance: 'qualquer' }]);
});

test('TUI-ACESSO-LOTE: marcar todas também grava uma regra por operação, sem as permissões especiais', async (t) => {
  const { c, enviar, ler } = await abrirPerfilJson(t);
  const { permissoes } = await enviar('acl_permissoes', {});
  await escolher(c, />\s+\+ Acrescentar/);
  await c.ver(/Marcar todas/);
  await c.ir(/> \[x\] Marcar todas/, SETA_CIMA, SETA_CIMA, ' ');
  await c.ir(/ALCANCE/, ENTER);
  await c.ir(/ACRESCENTAR REGRAS[\s\S]*PROCESSAMENTOS: 5[\s\S]*LEITURA DE CAMPOS POR VOZ: \d+/, '1');
  await focar(c, />\s+\[Salvar\]/);
  await c.teclas(ENTER);
  await ate(() => /Regras acrescentadas\./.test(c.tela()) || !/Gravando|Salvando/.test(c.tela()) && /Regras pendentes/.test(c.tela()), c.tela);
  for (let i = 0; i < 1000 && !/Regras acrescentadas\./.test(c.tela()); i += 1) await pausa(20);
  assert.match(c.tela(), /Regras acrescentadas\./);
  const gravadas = (await ler('baixo')).regras.map(({ permissao }) => permissao);
  assert.deepEqual(gravadas.toSorted(), permissoes.map(({ permissao }) => permissao)
    .filter((id) => !['todas', 'atribuir_perfil_administrador'].includes(id)).toSorted());
});

test('TUI-ACESSO-LOTE: retirar todas as regras pede confirmação, e voltar preserva as marcas', async (t) => {
  const { c, enviar, ler, escritas } = await abrirPerfilJson(t);
  for (const [revisao, permissao] of ['gate_canal_mesa', 'pan_canal_mesa'].entries()) {
    await enviar('acl_conceder', { papel: 'baixo', permissao, alcance: 'qualquer', revisao });
  }
  await c.teclas('r');
  await c.ver(/Retirar regras/);
  await escolher(c, />\s+Retirar regras/);
  await c.ver(/RETIRAR REGRAS/);
  await c.ir(/> \[x\] Marcar todas \(2\)/, SETA_CIMA, ' ');
  await c.ir(/RETIRAR TODAS AS REGRAS[\s\S]*sem nenhuma permissão[\s\S]*> 1\. Voltar sem retirar/, ENTER);
  await c.ir(/2 de 2 selecionadas/, ENTER);
  assert.deepEqual(escritas, []);
  await c.ir(/RETIRAR TODAS AS REGRAS/, ENTER);
  await c.ir(/Regras retiradas\./, '2');
  assert.deepEqual((await ler('baixo')).regras, []);
});

test('TUI-ACESSO-LOTE: a retirada em lote deixa as especiais e a fora do catálogo, e a única regra pede confirmação', async (t) => {
  const regra = (permissao) => ({ permissao, alcance: 'qualquer' });
  const especiais = ['todas', 'atribuir_perfil_administrador'].map((permissao) => ({
    permissao, casoDeUso: permissao, descricao: `Especial ${permissao}`, alcances: ['qualquer'], alvo: [] }));
  const comuns = respostasPadrao.acl_permissoes.permissoes;
  let regras = ['nivel_canal_mesa', 'mute_envio_mesa', 'todas', 'atribuir_perfil_administrador', 'antiga'].map(regra);
  const fronteira = fronteiraSimulada({ acl_consultar: () => ({ ...ACL, regras }),
    acl_permissoes: { estado: 'consultado', permissoes: [...comuns, ...especiais] } });
  const c = await abrirConcessoes(t, fronteira);
  await escolher(c, />\s+Retirar regras/);
  await c.ver(/Marcar todas \(2\)/);
  assert.equal(c.tela().match(/Marcar o grupo/g)?.length, 1, c.tela());
  await c.ir(/> \[x\] Marcar todas/, SETA_CIMA, SETA_CIMA, ' ');
  regras = [regra('mute_envio_mesa')];
  await c.ir(/Regras retiradas\./, ENTER);
  assert.deepEqual(fronteira.escritas().map(([, { permissao }]) => permissao), ['nivel_canal_mesa', 'mute_envio_mesa']);
  await escolher(c, />\s+Silenciar envio/);
  await c.ir(/RETIRAR TODAS AS REGRAS[\s\S]*> 1\. Voltar sem retirar[\s\S]*2\. Retirar a única regra/, ENTER);
  assert.equal(fronteira.escritas().length, 2);
});

test('VOZ-ENSAIO: a tela inicial mostra o ensaio em curso e o início que não aconteceu', async (t) => {
  const fronteira = fronteiraSimulada();
  let observar;
  fronteira.observarVoz = (funcao) => { observar = funcao; return () => {}; };
  const c = await abrir(t, fronteira);
  observar({ estado: 'escutando', ensaio: true, linhas: [] });
  await c.ver(/escutando · ensaio/);
  observar({ estado: 'encerrado', ensaio: true, recusa: { semAbrir: true }, linhas: [] });
  await c.ver(/não começou(?! · ensaio)/);
  assert.doesNotMatch(c.tela(), /· ensaio/);
});

test('a tela inicial diz se a mesa tem endereço e se é a simulada, sem abrir conexão', async (t) => {
  const mesa = (id, endereco, simulada) => ({ mesa: id, nome: id, rotulo: id,
    conexao: endereco ? { endereco } : null, ...(endereco && { simulada }) });
  for (const [conexoes, padrao] of [
    [[mesa('m', '192.0.2.10', false)], /Mesa\s+endereço 192\.0\.2\.10 \(não testado\)/],
    [[mesa('m', '127.0.0.1:8080', true)], /Mesa\s+AVISO: simulada, neste computador \(127\.0\.0\.1:8080\)/],
    [[mesa('m')], /Mesa\s+AVISO: falta o endereço/],
    [[mesa('a', '192.0.2.10', false), mesa('b', '192.0.2.11', false)], /Mesa\s+AVISO: 2 mesas com endereço/],
    [[], /Mesa\s+AVISO: nenhuma mesa cadastrada/],
  ]) {
    const fronteira = fronteiraSimulada({ instalacao_configuracoes_consultar: { estado: 'lido', configuracoes: { conexoes } } });
    const c = await abrir(t, fronteira);
    await c.ver(padrao);
    assert.doesNotMatch(c.tela(), /conectad/i);
    cleanup();
  }
  const c = await abrir(t, fronteiraSimulada({ instalacao_configuracoes_consultar: { estado: 'negado' } }));
  await c.ver(/Mesa\s+desconhecido/);
});

async function escolherOperacoes(c, ...padroes) {
  for (const padrao of padroes) {
    await focar(c, new RegExp('>.*' + padrao.source));
    await c.teclas(' ');
  }
  await c.ir(/ALCANCE/, ENTER);
}

test('TUI-PERFIL-ALCANCE: a cópia preserva regras gerais e de evento e o conflito interrompe a segunda cópia', async (t) => {
  const { c, enviar, ler, escritas } = await abrirPerfilJson(t, async (gravar, op, dados, resposta) => {
    if (op === 'acl_conceder' && dados.papel === 'solo' && dados.permissao === 'nivel_envio_mesa') {
      assert.equal((await gravar('acl_conceder', { papel: 'baixo', revisao: resposta.revisao,
        permissao: 'todas', alcance: 'qualquer' })).estado, 'alterada');
    }
  });
  const regras = [{ permissao: 'nivel_envio_mesa', alcance: 'proprio_retorno' }, REGRA,
    { permissao: 'gestao_evento_criar', alcance: 'qualquer' }];
  for (const [revisao, regra] of regras.entries()) {
    assert.equal((await enviar('acl_conceder', { papel: 'baixo', revisao, ...regra })).estado, 'alterada');
  }
  await c.ir(/O que pode[\s\S]*Próprio retorno[\s\S]*Qualquer[\s\S]*Só em um evento[\s\S]*culto/, 'r');
  const copiar = async (id) => {
    await escolher(c, /> Criar perfil copiando este/);
    await c.ir(/Copiar as regras de Baixo/, '');
    await c.teclas(id, ENTER, id, ENTER, id, ENTER, ENTER);
  };
  await copiar('voz');
  await c.ver(/Perfil cadastrado com as regras copiadas/);
  assert.deepEqual(await ler('voz'), { estado: 'consultado', revisao: 6, regras });
  await c.ir(/PERFIL: Baixo[\s\S]*Revisão 6/, ESC);
  await escolher(c, /> Criar perfil copiando este/);
  await c.ir(/Copiar as regras de Baixo/, '');
  await c.ir(/Cópia incompleta[\s\S]*Conflito de revisão[\s\S]*culto[\s\S]*Qualquer/, 'solo', ENTER, 'solo', ENTER, 'Solo', ENTER, ENTER);
  assert.doesNotMatch(c.tela().split('Regras pendentes:')[1], /Próprio retorno/);
  assert.deepEqual(await ler('solo'), { estado: 'consultado', revisao: 8, regras: regras.slice(0, 1) });
  assert.deepEqual(escritas.filter(([op]) => op === 'acl_conceder'), [
    ...regras.map((regra, i) => ['acl_conceder', { papel: 'voz', revisao: i + 3, ...regra }]),
    ['acl_conceder', { papel: 'solo', revisao: 6, ...regras[0] }],
    ['acl_conceder', { papel: 'solo', revisao: 7, ...regras[1] }],
  ]);
});

test('acessos pela fronteira real: a CLI vê a concessão e a revisão antiga conflita', async (t) => {
  const { banco } = cadastrosTemporarios(t);
  const fronteira = fronteiraReal(banco, 'admin');
  const enviar = async (id, parametros) => (await fronteira.despachar(id, parametros)).estado;
  banco.pessoas.cadastrarPessoa({ id: 'admin', nome: 'Operador' });
  assert.equal(await enviar('papel_cadastrar', { id: 'baixo', codigo: 'bx', nome: 'Baixo' }), 'papel_cadastrado');
  assert.equal(await enviar('equipamento_cadastrar',
    { id: 'ui24r', tipo: 'mesa', nome: 'Mesa', porta: 'aux', 'funcao-audio': 'saida' }), 'equipamento_cadastrado');
  assert.equal(await enviar('evento_criar', { id: 'culto', nome: 'Culto' }), 'evento_criado');
  assert.equal(await enviar('evento_adicionar_equipamento', { id: 'culto', equipamento: 'ui24r' }), 'equipamento_adicionado');
  assert.deepEqual(await fronteira.despachar('acl_consultar', { papel: 'baixo' }),
    { estado: 'consultado', revisao: 0, regras: [] });
  assert.equal(await enviar('evento_selecionar', { id: 'culto' }), 'evento_selecionado');
  const { revisao } = await fronteira.despachar('acl_consultar', { papel: 'baixo' });
  const alvo = { papel: 'baixo', ...REGRA, revisao };
  assert.equal(await enviar('acl_conceder', alvo), 'alterada');
  assert.equal(classificar(await fronteira.despachar('acl_revogar', alvo), { mutacao: true }).tipo, 'conflito');
  let stdout = '';
  await executarCli(['acl', 'consultar', '--papel', 'baixo', '--json'], {
    cadastros: banco, terminal: TERMINAL, stdout: { write: (x) => { stdout += x; } }, stderr: { write() {} },
  });
  assert.deepEqual(JSON.parse(stdout).regras.map((r) => r.permissao), ['mute_envio_mesa']);
  assert.equal((await fronteira.despachar('acl_revogar', { ...alvo, revisao: JSON.parse(stdout).revisao })).estado, 'alterada');
  // O papel de administrador não é mais reservado: aqui ele nem está cadastrado.
  assert.equal(classificar(await fronteira.despachar('papel_excluir', { id: 'administrador' }), { mutacao: true }).mensagem,
    'Registro não encontrado.');
  assert.equal(classificar(await fronteira.despachar('pessoa_remover_papel', { id: 'admin', papel: 'baixo' }),
    { mutacao: true }).mensagem, 'Recusado: papel não associado à pessoa');
  assert.deepEqual(await fronteiraReal(banco, undefined).despachar('acl_conceder', alvo), { estado: 'negado' });
});

test('o terminal encerra com Ctrl+C na área de acessos e devolve o modo de entrada', async (t) => {
  const { arquivo } = cadastrosTemporarios(t);
  const { modos, ...fluxos } = terminalSimulado();
  const execucao = iniciarTui([], { ...fluxos, ambiente: { SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_OPERADOR: 'admin' } });
  await ate(() => modos.includes(true) && /OK: disponível/.test(fluxos.stdout.texto), 'terminal não abriu');
  for (const tecla of [SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, ENTER]) {
    await pausa(30);
    fluxos.stdin.digitar(tecla);
  }
  await ate(() => /PERFIS E ACESSOS/.test(fluxos.stdout.texto), 'área não abriu');
  await pausa(30);
  fluxos.stdin.digitar(CTRL_C);
  assert.equal(await execucao, 0);
  assert.equal(modos.at(-1), false);
});

test('evento: a lista e o detalhe mostram o nome, e a alteração envia o ID fixo com o novo nome', async (t) => {
  const fronteira = fronteiraSimulada({ evento_vinculos_consultar: ({ id }) => ficha('evento', id, { eventos: [{ ...EVENTO, nome: 'Culto' }] }) });
  const c = await abrirAreaEventos(t, fronteira);
  await c.ir(/Culto de domingo\s+culto/, SETA_BAIXO, ENTER);
  await c.ir(/> Nome\s+Culto/, SETA_BAIXO, ENTER);
  await c.ir(/ALTERAR EVENTO[\s\S]*Identificador\s+culto[\s\S]*Nome \*\s+Culto_/, ENTER);
  await c.ir(/Evento alterado\./, ' de Natal', ENTER, ENTER);
  assert.deepEqual(fronteira.escritas(), [['evento_atualizar', { id: 'culto', nome: 'Culto de Natal' }]]);
});

test('equipamento: o detalhe mostra os atributos descritivos e a alteração parte dos valores lidos', async (t) => {
  const fronteira = fronteiraSimulada({ equipamento_consultar: { estado: 'lido', equipamento: {
    id: 'ui24r', nome: 'Mesa', tipo: 'mesa', cor: 'azul', conexao: 'sem_fio', modelo: 'SM58', fabricante: 'Shure', portas: [PORTA] } } });
  const c = await abrirEquipamento(t, fronteira);
  assert.match(c.tela(), /Cor\s+azul[\s\S]*Conexão\s+sem_fio[\s\S]*Modelo\s+SM58[\s\S]*Fabricante\s+Shure/);
  await c.teclas(ENTER);
  await c.ver(/ALTERAR EQUIPAMENTO[\s\S]*Cor\s+azul[\s\S]*Conexão\s+< sem_fio >/);
  await c.teclas(...descer(3), DIREITA, ...descer(3), ENTER);
  await c.ver(/Equipamento alterado\./);
  assert.deepEqual(fronteira.escritas(), [['equipamento_atualizar',
    { id: 'ui24r', nome: 'Mesa', tipo: 'mesa', cor: 'azul', conexao: 'com_fio', modelo: 'SM58', fabricante: 'Shure' }]]);
});

test('evento: a busca encontra pelo nome, sem acentos nem caixa, sem novo pedido', async (t) => {
  const fronteira = fronteiraSimulada({ evento_listar: { estado: 'lido', eventos: [
    { id: 'culto', nome: 'Culto de domingo' }, { id: 'pascoa', nome: 'Celebração de Páscoa' }] } });
  const c = await abrirAreaEventos(t, fronteira);
  await c.ir(/Celebração de Páscoa\s+pascoa/, SETA_BAIXO, ENTER);
  const antes = fronteira.pedidos.length;
  await c.ir(/Buscar: celebracao_/, '/', 'celebracao');
  assert.match(c.tela(), /Celebração de Páscoa/);
  assert.doesNotMatch(c.tela(), /Culto de domingo/);
  assert.equal(fronteira.pedidos.length, antes);
});

test('início: mostra o evento atual e a origem, sem tratar falha ou negação como padrão', async (t) => {
  for (const [resposta, linha] of [
    [PADRAO, /Evento atual\s+padrão: Evento sem nome/],
    [{ estado: 'recuperado', origem: 'ocorrencia', evento: EVENTO, ocorrencia: OCORRENCIA }, /Evento atual\s+ocorrência: culto/],
    [{ estado: 'recuperado', origem: 'manual', evento: { ...EVENTO, nome: 'Culto' } }, /Evento atual\s+seleção manual: Culto/],
    [{ estado: 'falha_leitura' }, /Evento atual\s+AVISO: desconhecido \(a consulta falhou\)/],
    [{ estado: 'negado' }, /Evento atual\s+AVISO: desconhecido \(consulta negada\)/],
    [{ estado: 'selecao_necessaria', motivo: 'referencia_invalida' }, /Evento atual\s+ERRO: A seleção aponta/],
  ]) {
    const c = await abrir(t, fronteiraSimulada({ evento_atual: resposta }));
    await c.ver(linha);
    cleanup();
  }
});

test('evento atual: a abre pelo início, encerrar envia um único pedido sem confirmação e volta com o aviso', async (t) => {
  let atual = { estado: 'recuperado', origem: 'manual', evento: EVENTO,
    selecionadoEm: '2026-12-23T12:00:00.000Z', expiraEm: '2026-12-23T15:00:00.000Z' };
  let encerrar = { estado: 'recusado', motivo: 'evento_divergente' };
  const fronteira = fronteiraSimulada({ evento_atual: () => atual, evento_encerrar: () => encerrar });
  const c = await abrir(t, fronteira);
  await c.ver(/seleção manual/);
  await c.teclas('a');
  await c.ver(/EVENTO ATUAL[\s\S]*Origem\s+seleção manual[\s\S]*Expira sem pedido\s+2026-12-23[\s\S]*Encerrar evento atual/);
  await pausa(30);
  await c.teclas(SETA_BAIXO, ENTER);
  await c.ver(/Recusado: o evento atual mudou/);
  encerrar = { estado: 'evento_encerrado', evento: 'culto', origem: 'manual' };
  atual = PADRAO;
  await c.teclas(ENTER);
  await c.ver(/OK: Evento encerrado\./);
  await c.ver(/Evento atual\s+padrão: Evento sem nome/);
  assert.deepEqual(fronteira.escritas(), [['evento_encerrar', { evento: 'culto' }], ['evento_encerrar', { evento: 'culto' }]]);
});

test('ocorrências: listar, buscar, criar, alterar e remover com os parâmetros da CLI', async (t) => {
  let criar = { estado: 'recusado', motivo: 'ocorrencia_sobreposta' };
  const fronteira = fronteiraSimulada({ evento_ocorrencia_criar: () => criar });
  const c = await abrirEvento(t, fronteira);
  assert.match(c.tela(), /OCORRÊNCIAS \(1\)[\s\S]*2026-12-27 18:00\s+2026-12-27 20:00\s+futura/);
  await escolher(c, />\s+OCORRÊNCIAS/);
  await c.ir(/2026-12-27 18:00\s+2026-12-27 20:00\s+natal\s+futura/, '');
  assert.deepEqual(fronteira.pedidos.at(-1),
    ['evento_ocorrencia_listar', { de: '1000-01-01', ate: '9999-12-31', evento: 'culto' }]);
  await c.ir(/CADASTRAR OCORRÊNCIA[\s\S]*Início \(AAAA-MM-DDTHH:MM\)/, ENTER);
  await c.ir(/o horário cruza o de outra ocorrência/, 'ensaio', ENTER, '2026-12-27T19:00', ENTER, '2026-12-27T21:00', ENTER, ENTER);
  assert.match(c.tela(), /2026-12-27T19:00/);
  criar = { estado: 'ocorrencia_criada' };
  await c.ir(/Ocorrência cadastrada\./, ENTER);
  await c.ir(/Situação\s+futura[\s\S]*Remover ocorrência/, SETA_BAIXO, ENTER);
  await c.ir(/ALTERAR OCORRÊNCIA[\s\S]*2026-12-27T18:00_/, ENTER);
  await c.ir(/Ocorrência alterada\./, ENTER, APAGAR, '5', ENTER, ENTER);
  await c.ir(/Ocorrência removida\./, SETA_BAIXO, ENTER);
  const novo = { evento: 'culto', id: 'ensaio', inicio: '2026-12-27T19:00', fim: '2026-12-27T21:00' };
  assert.deepEqual(fronteira.escritas().slice(0), [
    ['evento_ocorrencia_criar', novo], ['evento_ocorrencia_criar', novo],
    ['evento_ocorrencia_alterar', { id: 'natal', revisao: 2, inicio: '2026-12-27T18:00', fim: '2026-12-27T20:05' }],
    ['evento_ocorrencia_remover', { id: 'natal', revisao: 2 }],
  ]);
});

test('ocorrências: lista vazia, recusa e falha são diferentes', async (t) => {
  let resposta = { estado: 'lido', ocorrencias: [] };
  const fronteira = fronteiraSimulada({ evento_ocorrencia_listar: () => resposta });
  const c = await abrirEvento(t, fronteira);
  assert.match(c.tela(), /OCORRÊNCIAS \(0\)[\s\S]*Nenhuma ocorrência\./);
  await escolher(c, />\s+OCORRÊNCIAS/);
  await c.ir(/Nenhuma ocorrência cadastrada neste evento\./, '');
  resposta = { estado: 'recusado', motivo: 'evento_nao_encontrado' };
  await c.ir(/Não foi possível listar\. Recusado: evento não encontrado\./, 'r');
  assert.doesNotMatch(c.tela(), /Nenhuma ocorrência|Cadastrar ocorrência/);
  resposta = { estado: 'falha' };
  await c.ir(/Não foi possível listar\. Falha na consulta/, 'r');
});

test('limite sem pedido: mostra o padrão e define as horas com a revisão consultada', async (t) => {
  const fronteira = fronteiraSimulada();
  const c = await abrirAreaEventos(t, fronteira);
  await c.ir(/Horas sem pedido\s+3[\s\S]*Origem\s+padrão/, ...descer(3), ENTER);
  await c.ir(/ALTERAR LIMITE/, ENTER);
  await c.ir(/Limite salvo\./, APAGAR, '5', ENTER, ENTER);
  assert.deepEqual(fronteira.escritas(), [['instalacao_limite_evento_definir', { revisao: 0, horas: 5 }]]);
});

test('calendário pela fronteira real: sobreposição recusada, origem, encerrar e limite como na CLI', async (t) => {
  const { banco } = cadastrosTemporarios(t);
  const fronteira = fronteiraReal(banco, 'admin');
  const enviar = async (id, parametros) => fronteira.despachar(id, parametros);
  await enviar('evento_criar', { id: 'culto', nome: 'Culto' });
  const periodo = { evento: 'culto', inicio: '2000-01-01T10:00', fim: '2999-01-01T10:00' };
  assert.equal((await enviar('evento_ocorrencia_criar', { ...periodo, id: 'longa' })).estado, 'ocorrencia_criada');
  assert.match(classificar(await enviar('evento_ocorrencia_criar', { ...periodo, id: 'outra' }), { mutacao: true }).mensagem,
    /cruza o de outra ocorrência/);
  assert.equal((await enviar('evento_atual')).origem, 'ocorrencia');
  const { ocorrencias } = await enviar('evento_ocorrencia_listar', { de: '1000-01-01', ate: '9999-12-31', evento: 'culto' });
  assert.deepEqual(ocorrencias.map(({ id, situacao }) => [id, situacao]), [['longa', 'em_andamento']]);
  assert.equal((await enviar('evento_encerrar', { evento: 'culto' })).estado, 'evento_encerrado');
  assert.equal((await enviar('evento_atual')).origem, 'padrao');
  const definido = await enviar('instalacao_limite_evento_definir', { horas: 5, revisao: 0 });
  assert.equal(classificar(definido, { mutacao: true }).tipo, 'persistido');
  let stdout = '';
  await executarCli(['instalacao', 'limite-evento', 'consultar', '--json'], {
    cadastros: banco, terminal: TERMINAL, stdout: { write: (x) => { stdout += x; } }, stderr: { write() {} },
  });
  assert.equal(JSON.parse(stdout).limite.horas, 5);
  assert.deepEqual(await fronteiraReal(banco, undefined).despachar('evento_encerrar', {}), { estado: 'negado' });
});

function calendarioComRelogio(t) {
  const fuso = 'America/Sao_Paulo';
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-tui-'));
  t.after(() => { try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ } });
  const arquivo = path.join(dir, 'banco.json');
  let agora;
  const ir = (hora) => { agora = instanteLocal(`2026-12-26T${hora}`, fuso); };
  ir('10:00');
  const banco = criarBancoJsonTeste(arquivo, { relogio: { agora: () => agora, fuso: () => fuso } });
  banco.eventos.criarEvento({ id: 'culto', nome: 'Culto' });
  banco.calendario.selecionar('culto');
  const marca = () => JSON.parse(readFileSync(arquivo, 'utf8')).cadastros.selecaoEvento?.ultimoPedidoEm;
  const instante = (hora) => new Date(instanteLocal(`2026-12-26T${hora}`, fuso)).toISOString();
  return { banco, ir, marca, instante, texto: () => readFileSync(arquivo, 'utf8') };
}

test('CAL-16: navegar não renova a seleção nem impede o vencimento; a ação do operador renova', async (t) => {
  const c = calendarioComRelogio(t);
  const fronteira = fronteiraReal(c.banco, 'admin');
  const tui = await abrir(t, fronteira);
  const ir = async (padrao, ...teclas) => {
    await tui.teclas(...teclas);
    await tui.ver(padrao);
    await pausa(30);
  };
  const passear = async (situacao) => {
    await ir(/PESSOAS/, '1');
    await ir(situacao, ESC);
    await ir(/EVENTO ATUAL[\s\S]*Origem/, 'a');
    await ir(/Origem/, 'r');
    await ir(situacao, ESC);
    await ir(/EQUIPES E EVENTOS/, '3');
    await ir(/EVENTOS[\s\S]*Culto/, SETA_BAIXO, ENTER);
    await ir(/EQUIPES E EVENTOS/, ESC);
    await ir(situacao, ESC);
  };

  c.ir('11:00');
  await passear(/seleção manual: Culto/);
  assert.equal(c.marca(), c.instante('10:00'));

  // Ação feita na tela: definir o limite é do operador e conta.
  await ir(/EQUIPES E EVENTOS/, '3');
  await ir(/Horas sem pedido\s+3/, ...descer(3), ENTER);
  await ir(/ALTERAR LIMITE/, ENTER);
  await ir(/Limite salvo\./, APAGAR, '4', ENTER, ENTER);
  assert.equal(c.marca(), c.instante('11:00'));
  await ir(/EQUIPES E EVENTOS/, ESC);
  await ir(/SOUNDCRAFT/, ESC);

  c.ir('14:59');
  await passear(/seleção manual: Culto/);
  assert.equal(c.marca(), c.instante('11:00'));
  c.ir('15:00');
  await passear(/padrão: Evento sem nome/);
});

test('CAL-16: a declaração de carregamento só dispensa a marca, sem mudar resultado nem ACL', async (t) => {
  const c = calendarioComRelogio(t);
  const fronteira = fronteiraReal(c.banco, 'admin');
  const carga = { carregamentoDeTela: true };
  const periodo = { de: '1000-01-01', ate: '9999-12-31', evento: 'culto' };

  c.ir('11:00');
  const antes = c.texto();
  const lida = await fronteira.despachar('evento_atual', {}, carga);
  const lista = await fronteira.despachar('evento_listar', {}, carga);
  assert.equal(c.texto(), antes);
  assert.equal(lida.expiraEm, c.instante('13:00'));
  assert.deepEqual(await fronteiraReal(c.banco, undefined).despachar('evento_encerrar', {}, carga), { estado: 'negado' });
  assert.deepEqual(await fronteiraReal(c.banco, undefined).despachar('evento_atual', {}, carga),
    await fronteiraReal(c.banco, undefined).despachar('evento_atual'));
  assert.equal(c.texto(), antes);
  assert.deepEqual(await fronteira.despachar('evento_listar'), lista);
  assert.deepEqual((await fronteira.despachar('evento_ocorrencia_listar', periodo, carga)).ocorrencias, []);
  assert.deepEqual(await fronteira.despachar('evento_atual'), { ...lida, expiraEm: c.instante('14:00') });
  assert.equal(c.marca(), c.instante('11:00'));

  c.ir('12:00');
  await fronteira.despachar('evento_ocorrencia_criar',
    { id: 'natal', evento: 'culto', inicio: '2026-12-27T18:00', fim: '2026-12-27T20:00' });
  assert.equal(c.marca(), c.instante('12:00'));
  c.ir('12:30');
  await fronteira.despachar('evento_selecionar', { id: 'culto' });
  assert.equal(c.marca(), c.instante('12:30'));
});

test('perfil Administrador pela TUI: associa no evento e retira, pela fronteira real', async (t) => {
  const { banco } = cadastrosTemporarios(t);
  for (const id of ['ana', 'bia']) banco.pessoas.cadastrarPessoa({ id, nome: id });
  banco.eventos.criarEvento({ id: 'culto', nome: 'Culto',
    participantes: ['ana', 'bia'].map((pessoa) => ({ id: `culto-${pessoa}`, evento: 'culto', pessoa, papeis: [] })) });
  const fronteira = fronteiraReal(banco, 'admin');
  // Os dois primeiros perfis passam pela fachada; a tela faz o da Ana e a retirada.
  assert.equal((await fronteira.despachar('pessoa_associar_papel',
    { id: 'bia', papel: 'administrador', evento: 'culto' })).estado, 'papel_associado');
  const papeis = (pessoa) => banco.eventos.papeisDaPessoaNoEvento('culto', pessoa);

  const c = await abrirAcessos(t, fronteira, 2);
  await c.ir(/PERFIS DA PESSOA[\s\S]*\+ Associar perfil/, ENTER);
  await c.ir(/ASSOCIAR PERFIL/, ENTER);
  await referencia(c, 'Administrador');
  await referencia(c, 'Culto');
  await c.ir(/Perfil associado\./, ENTER);
  assert.deepEqual(papeis('ana'), ['administrador']);
  assert.doesNotMatch(c.tela(), /Retirar Administrador/i);
  await c.ir(/RETIRAR PERFIL DO EVENTO/, SETA_BAIXO, ENTER);
  await referencia(c, 'Administrador');
  await c.ir(/Obrigatório\./, SETA_BAIXO, ENTER);
  assert.deepEqual(papeis('ana'), ['administrador']);
  await referencia(c, 'Culto');
  await c.ir(/Perfil retirado\./, ENTER);
  assert.deepEqual(papeis('ana'), []);
  assert.deepEqual(papeis('bia'), ['administrador']);
});


test('etapa no JSON: define, troca, remove, vincula e desvincula pela ficha', async (t) => {
  const { banco, arquivo } = cadastrosTemporarios(t);
  const fronteira = fronteiraReal(banco, 'admin');
  const enviar = (id, parametros) => fronteira.despachar(id, parametros);
  await enviar('evento_criar', { nome: 'Culto' });
  await enviar('evento_selecionar', { id: 'culto' });
  for (const nome of ['Cantor', 'Cantor passagem de som', 'Voz']) await enviar('papel_cadastrar', { nome });
  await enviar('equipamento_cadastrar', { id: 'ui24r', nome: 'Mesa da sala', tipo: 'mesa', porta: 'lan',
    'funcao-audio': 'ambas' });
  const dados = () => JSON.parse(readFileSync(arquivo, 'utf8')).cadastros;
  const etapa = () => dados().eventos.find(({ id }) => id === 'culto').etapas.find(({ id }) => id === 'louvor');
  const c = await abrirEvento(t, fronteira);
  await escolher(c, />\s+\+ Adicionar etapa/);
  await c.ir(/CADASTRAR ETAPA/, '');
  await c.ir(/Etapa cadastrada\./, 'Louvor', ENTER, ENTER);
  await escolher(c, />\s+Louvor\s/);
  await c.ir(/ETAPA: Louvor[\s\S]*\+ Definir perfil/, '');
  await escolher(c, />\s+\+ Definir perfil/);
  await c.ir(/DEFINIR PERFIL/, '');
  assert.doesNotMatch(c.tela(), /Encarnação|Revisão/);
  await referencia(c, 'Cantor');
  await referencia(c, 'passagem');
  await c.ir(/Perfil definido\./, ENTER);
  assert.deepEqual(etapa().perfis, [{ papel: 'cantor', perfil: 'cantor-passagem-de-som' }]);
  await escolher(c, />\s+\+ Vincular cue ou snapshot/);
  await c.ir(/VINCULAR CUE OU SNAPSHOT/, '');
  await c.ir(/> Mesa \*/, '1', ENTER);
  await referencia(c, 'sala');
  await c.ir(/< cue >/, ' ');
  await c.ir(/Configuração vinculada\./, ENTER, 'Domingo', ENTER, 'Abertura', ENTER, ENTER);
  assert.deepEqual(etapa().configuracoes, [{ posicao: 1, mesa: 'ui24r', tipo: 'cue', show: 'Domingo', nome: 'Abertura' }]);
  assert.equal(dados().etapaAtual, undefined);
  redimensionar(c.app, 120, 40);
  await c.ir(/EVENTO: Culto[\s\S]*Cantor → Cantor passagem de som\s+1\. cue Abertura/, ESC);
  assert.doesNotMatch(c.tela(), /PERFIS DAS ETAPAS|PAPÉIS DAS ETAPAS|CONFIGURAÇÕES DAS ETAPAS/);
  if (process.env.MOSTRAR_QUADROS) console.log('QUADRO EVENTO\n' + c.tela());
  redimensionar(c.app, 50, 40);
  await c.ir(/Perfis: Cantor → Cantor passagem de som\s+Mesa: 1\. cue Abertura/, '');
  await c.ir(/ETAPA: Louvor[\s\S]*Abertura\s+Mesa da sala/, ENTER);
  assert.ok(c.tela().split('\n').every((linha) => [...linha].length <= 50));
  if (process.env.MOSTRAR_QUADROS) console.log('QUADRO ETAPA\n' + c.tela());
  redimensionar(c.app, 100, 40);
  await c.ir(/Posição\s+Tipo\s+Show\s+Nome\s+Mesa/, '');
  await escolher(c, /> Tornar etapa atual/);
  await c.ir(/Recusado: a mesa simulada está indisponível/, '');
  assert.equal(dados().etapaAtual, undefined);
  await focar(c, />\s+1\s+cue/);
  assert.match(c.tela(), /x: desvincular/);
  await c.ir(/Configuração desvinculada\./, 'x');
  assert.equal(etapa().configuracoes, undefined);
  await escolher(c, /> Tornar etapa atual/);
  await c.ir(/Etapa atual definida\./, '');
  assert.equal(dados().etapaAtual.etapa, 'louvor');
  await c.ir(/ETAPA: Louvor[\s\S]*Etapa atual\s+sim/, ENTER);
  await escolher(c, />\s+Cantor\s+Cantor passagem de som/);
  await c.ir(/TROCAR PERFIL: Cantor/, '');
  await referencia(c, 'Voz');
  await c.ir(/Perfil definido\./, ENTER);
  assert.deepEqual(etapa().perfis, [{ papel: 'cantor', perfil: 'voz' }]);
  await focar(c, />\s+Cantor\s+Voz/);
  assert.match(c.tela(), /x: remover perfil/);
  await c.ir(/Perfil removido\./, 'x');
  assert.equal(etapa().perfis, undefined);
});

test('TUI abre a ficha do evento padrão com escala, usos e etapas e oculta ações fixas', async (t) => {
  const { banco, arquivo } = cadastrosTemporarios(t);
  const fronteira = fronteiraReal(banco, 'admin');
  const id = 'evento-padrao';
  const antes = readFileSync(arquivo, 'utf8');
  const c = await abrirEvento(t, fronteira);
  await c.ver(/EVENTO: Evento sem nome · atual[\s\S]*PESSOAS \(0\)[\s\S]*EQUIPAMENTOS \(0\)[\s\S]*Passagem de som/);
  assert.equal(readFileSync(arquivo, 'utf8'), antes);
  assert.doesNotMatch(c.tela(), /OCORRÊNCIAS|Selecionar como evento atual|Excluir evento|> Nome/);
  await escolher(c, /> Adicionar pessoa com papel/);
  assert.doesNotMatch(c.tela(), /Selecionar como evento atual|Excluir evento|OCORRÊNCIAS/);
  await c.ir(/Evento sem nome · atual/, ESC);
  banco.pessoas.cadastrarPessoa({ id: 'ana', nome: 'Ana' });
  const enviar = (op, dados) => fronteira.despachar('evento_' + op, dados);
  assert.equal((await enviar('adicionar_participante', { id, pessoa: 'ana' })).estado, 'participante_adicionado');
  assert.equal((await enviar('adicionar_equipamento', { id, pessoa: 'ana', equipamento: 'mesa-topologia' })).estado,
    'equipamento_adicionado');
  const { revisao } = await enviar('etapa_listar', { evento: id });
  assert.equal((await enviar('etapa_criar', { evento: id, id: 'coral', nome: 'Coral',
    encarnacao: revisao.encarnacao, revisao: revisao.contador })).estado, 'alterada');
  assert.equal((await enviar('etapa_trocar', { id: 'coral' })).estado, 'etapa_trocada');
  await c.ir(/Ana[\s\S]*EQUIPAMENTOS \(1\)[\s\S]*Coral\s+atual/, 'r');
  const gravado = readFileSync(arquivo, 'utf8');
  await c.ir(/EVENTOS[\s\S]*Evento sem nome · atual/, ESC);
  await c.ir(/EQUIPES E EVENTOS/, ESC);
  assert.equal(readFileSync(arquivo, 'utf8'), gravado);
  assert.deepEqual((await enviar('listar', {})).eventos, []);
  assert.equal((await enviar('encerrar', { evento: id })).estado, 'evento_encerrado');
  assert.deepEqual((await enviar('atual', {})).evento, PADRAO.evento);
});

test('etapa no JSON: a pessoa ganha perfil próprio pela linha dela e volta ao da participação', async (t) => {
  const { banco, arquivo } = cadastrosTemporarios(t);
  const fronteira = fronteiraReal(banco, 'admin');
  const enviar = (id, parametros) => fronteira.despachar(id, parametros);
  await enviar('evento_criar', { nome: 'Culto' });
  await enviar('evento_selecionar', { id: 'culto' });
  for (const nome of ['Cantor', 'Solista']) await enviar('papel_cadastrar', { nome });
  await enviar('pessoa_cadastrar', { id: 'ana', nome: 'Ana Fictícia' });
  await enviar('evento_adicionar_participante', { id: 'culto', pessoa: 'ana', papel: 'cantor' });
  const etapas = () => JSON.parse(readFileSync(arquivo, 'utf8')).cadastros.eventos
    .find(({ id }) => id === 'culto').etapas;
  const c = await abrirEvento(t, fronteira);
  await escolher(c, />\s+Passagem de som\s/);
  await c.ir(/ETAPA: Passagem de som[\s\S]*vale Cantor \(da participação\)/, '');
  await focar(c, />\s+Ana Fictícia\s/);
  assert.match(c.tela(), /p: perfil próprio/);
  await c.ir(/PERFIL DE ANA FICTÍCIA NESTA ETAPA/, 'p');
  await referencia(c, 'Solista');
  await c.ir(/Perfil definido\./, ENTER);
  assert.deepEqual(etapas()[0].perfis, [{ pessoa: 'ana', perfil: 'solista' }]);
  await c.ir(/vale Solista \(da pessoa\)/, '');
  await focar(c, />\s+Ana Fictícia\s/);
  assert.match(c.tela(), /x: voltar à participação/);
  await c.ir(/Perfil próprio removido\./, 'x');
  assert.deepEqual(etapas(), []);
  await c.ir(/vale Cantor \(da participação\)/, '');
});
