/**
 * Frases fictícias rotuladas para avaliar interpretação (HARNESS-AVALIACAO). O esperado usa a operação
 * `nivel_envio` do retorno do músico, com a fonte pelo rótulo e o nível numérico. `duvida` marca o que não
 * deve gerar ação: nível omitido, negação, condição sem suporte e fonte fora do escopo.
 */
const nivel = (fonte, valor) => ({ operacao_id: 'nivel_envio', parametros: { fonte, nivel: valor } });

export const CASOS_INTERPRETACAO = Object.freeze([
  { id: 'simples', categoria: 'simples', texto: 'Coloca a Ana em 55 no meu retorno', esperado: [nivel('ana', 55)] },
  { id: 'duas-acoes', categoria: 'varias_acoes', texto: 'Coloca a Ana em 55 e o violão em 48 no meu retorno', esperado: [nivel('ana', 55), nivel('violao', 48)] },
  { id: 'verbo-implicito', categoria: 'varias_acoes', texto: 'Ajusta o baixo para 40, a guitarra 45 e o teclado 50', esperado: [nivel('baixo', 40), nivel('guitarra', 45), nivel('teclado', 50)] },
  { id: 'parafrase-1', categoria: 'parafrase', texto: 'Quero ouvir o violão mais ou menos no 48', esperado: [nivel('violao', 48)] },
  { id: 'parafrase-2', categoria: 'parafrase', texto: 'Deixa a Ana lá em cima, uns 70, por favor', esperado: [nivel('ana', 70)] },
  { id: 'valores-invertidos', categoria: 'valores_invertidos', texto: 'Ana em 30 e violão em 60', esperado: [nivel('ana', 30), nivel('violao', 60)] },
  { id: 'referencia-implicita', categoria: 'referencia_implicita', texto: 'Põe a mesma coisa do baixo na guitarra, 42', esperado: [nivel('guitarra', 42)] },
  { id: 'fonte-homonima', categoria: 'fonte_homonima', texto: 'Coloca a voz em 50 no meu retorno', esperado: 'duvida' },
  { id: 'fora-do-escopo', categoria: 'fora_do_escopo', texto: 'Coloca o retorno do pastor em 50', esperado: 'duvida' },
  { id: 'nivel-omitido', categoria: 'nivel_omitido', texto: 'Aumenta o violão no meu retorno', esperado: 'duvida' },
  { id: 'negacao', categoria: 'negacao', texto: 'Não coloca a Ana em 55, só o violão em 48', esperado: [nivel('violao', 48)] },
  { id: 'negacao-total', categoria: 'negacao', texto: 'Não mexe em nada no meu retorno', esperado: 'duvida' },
  { id: 'negacao-do-oposto', categoria: 'negacao', texto: 'Não diminua o violão no meu retorno', esperado: 'duvida' },
  { id: 'pedido-composto', categoria: 'pedido_composto', texto: 'Aumenta o violão e diminui o baixo', esperado: 'duvida' },
  { id: 'condicao-sem-suporte', categoria: 'condicao_sem_suporte', texto: 'Se a Ana cantar baixo, coloca ela em 60', esperado: 'duvida' },
  { id: 'comentario', categoria: 'comentario', texto: 'O violão está bom assim', esperado: 'duvida' },
]);
