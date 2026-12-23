/**
 * Organização da camada de aplicação, lida por .dependency-cruiser.cjs e por verificar-organizacao.cjs.
 * Contrato: docs/arquitetura.md#organização-da-camada-de-aplicação.
 */

/** Módulos de casos de uso e de quais outros módulos cada um pode depender (grafo sem ciclos). */
const MODULOS = {
  acesso: [],
  equipamentos: [],
  eventos: [],
  instalacao: [],
  mesa: ['acesso'],
  pessoas: [],
  voz: ['acesso', 'mesa'],
};

/** Quantos casos de uso podem se chamar em cadeia (simples, composto, orquestrador). */
const PROFUNDIDADE_MAXIMA = 3;

/** Arquivos ainda fora da estrutura. A lista só diminui: retire o item ao mover ou remover o arquivo. */
const SOLTOS = [
  'src/aplicacao/acesso-campos.js',
  'src/aplicacao/acesso-concessoes.js',
  'src/aplicacao/acesso-consulta-campos.js',
  'src/aplicacao/acesso-local-persistido.js',
  'src/aplicacao/acesso-retorno-texto.js',
  'src/aplicacao/administracao-acl-local.js',
  'src/aplicacao/administrar-acesso-concessoes.js',
  'src/aplicacao/avaliar-interpretacao.js',
  'src/aplicacao/cadastrar-patch-observado.js',
  'src/aplicacao/cadastro-instalacao.js',
  'src/aplicacao/catalogo-gestao-cadastros.js',
  'src/aplicacao/catalogo-operacoes-mesa.js',
  'src/aplicacao/catalogo-operacoes-piloto.js',
  'src/aplicacao/composicao-acesso-restauracao-piloto.js',
  'src/aplicacao/composicao-comissionamento-envio.js',
  'src/aplicacao/composicao-consulta-leitura.js',
  'src/aplicacao/composicao-contexto-acl.js',
  'src/aplicacao/composicao-controle-retorno.js',
  'src/aplicacao/composicao-escolha-comando-jev.js',
  'src/aplicacao/composicao-fila-harness.js',
  'src/aplicacao/composicao-instalacao.js',
  'src/aplicacao/composicao-operacoes-mesa.js',
  'src/aplicacao/composicao-registro-piloto.js',
  'src/aplicacao/composicao-retorno-simulado.js',
  'src/aplicacao/composicao-retrato-evento.js',
  'src/aplicacao/composicao-terminal.js',
  'src/aplicacao/composicao-teste-voz-piloto.js',
  'src/aplicacao/composicao-transcricao-local.js',
  'src/aplicacao/equipamentos-memoria.js',
  'src/aplicacao/escolha-retorno-local.js',
  'src/aplicacao/eventos-memoria.js',
  'src/aplicacao/excluir-equipamento-simulado.js',
  'src/aplicacao/executar-mute-envio.js',
  'src/aplicacao/executor-operacoes-mesa.js',
  'src/aplicacao/jev-retorno-experimental.js',
  'src/aplicacao/nivel-envio-retorno.js',
  'src/aplicacao/perfis-iniciais.js',
  'src/aplicacao/pessoas-equipes-memoria.js',
  'src/aplicacao/pre-pos-fader-envio-simulado.js',
  'src/aplicacao/processar-proposta-mute-experimental.js',
  'src/aplicacao/retorno-texto-acl.js',
  'src/aplicacao/sessao-estado-mesa.js',
  'src/aplicacao/simular-troca-etapa.js',
  'src/aplicacao/validacao-parametros.js',
];

/** Casos de uso ainda sem documento próprio. A lista só diminui. */
const SEM_DOCUMENTO = [
  'src/aplicacao/casos-de-uso/eventos/recuperar-ultimo-evento.js',
  'src/aplicacao/casos-de-uso/mesa/ajustar-retorno-simulado.js',
  'src/aplicacao/casos-de-uso/mesa/comissionar-envio.js',
  'src/aplicacao/casos-de-uso/mesa/consulta-limitada-mesa.js',
  'src/aplicacao/casos-de-uso/mesa/executar-ajustes-supervisionados.js',
  'src/aplicacao/casos-de-uso/mesa/fader-envio-simulado.js',
  'src/aplicacao/casos-de-uso/mesa/sessao-retorno.js',
  'src/aplicacao/casos-de-uso/voz/escolher-comando-pessoa.js',
  'src/aplicacao/casos-de-uso/voz/guarda-frase.js',
  'src/aplicacao/casos-de-uso/voz/registrar-desfecho-piloto.js',
  'src/aplicacao/casos-de-uso/voz/registrar-pedido-simulado.js',
  'src/aplicacao/casos-de-uso/voz/testar-voz-piloto.js',
  'src/aplicacao/casos-de-uso/voz/transcrever-arquivo-local.js',
];

module.exports = { MODULOS, PROFUNDIDADE_MAXIMA, SOLTOS, SEM_DOCUMENTO };
