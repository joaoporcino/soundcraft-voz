import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { criarCatalogoGestaoCadastros } from "../../src/aplicacao/operacoes/catalogo-gestao-cadastros.js";
import { TERMINAL } from "../fixtures/terminal.js";
import { preparar } from "../fixtures/voz-cadastro-cli.js";

const registros = criarCatalogoGestaoCadastros();
/** Prepara o cadastro pela mesma operação da CLI. */
async function executar(banco, id, valores) {
  let publicado;
  await registros.find((registro) => registro.id === id).executar(valores, {
    cadastros: banco, terminal: TERMINAL, publicar: (resultado) => { publicado = resultado; } });
  return publicado;
}

/** O pedido pode atualizar só o instante do último uso da seleção do evento. */
const semUltimoPedido = async (documento) => {
  const { cadastros, ...instalacao } = JSON.parse(await readFile(documento, "utf8"));
  delete cadastros.selecaoEvento;
  return { instalacao, cadastros };
};

async function cenario(t) {
  const c = await preparar(t);
  const { banco } = c;
  const mesa = banco.vinculosEntrada.mesa();
  const porta = (codigo) => [{ codigo, nome: codigo, funcaoAudio: codigo }];
  banco.equipamentos.cadastrarEquipamento({ id: "mic-interno", nome: "SM58", tipo: "microfone", portas: porta("saida") });
  banco.equipamentos.cadastrarEquipamento({ id: "fone-interno", nome: "Fone azul", tipo: "fone", portas: porta("entrada") });
  const entrada = banco.vinculosEntrada.definir({ mesa, equipamento: "mic-interno", porta: "saida", entrada: 5, canal: 7, revisao: 0 });
  const retorno = await executar(banco, "vinculo_retorno_definir", { mesa, equipamento: "fone-interno", auxiliar: 3, revisao: entrada.revisao });
  assert.equal(retorno.estado, "vinculo_salvo", JSON.stringify(retorno));
  const conexao = await executar(banco, "conexao_portas_conectar", { "equipamento-a": "mic-interno", "porta-a": "saida",
    "equipamento-b": "fone-interno", "porta-b": "entrada" });
  assert.equal(conexao.estado, "portas_conectadas", JSON.stringify(conexao));
  banco.pessoas.associarOpcaoEquipamento("musico", "mic-interno");
  const conceder = (...permissoes) => permissoes.forEach((permissao) => banco.acesso.conceder({
    papel: "tocador", permissao, contexto: "ev-voz", escopo: { alcance: "qualquer" } }));
  const perguntar = (frase, operacao, dito, extras = {}) =>
    c.falar([operacao, ...(dito ? [dito] : []), "fim"], { pessoa: "musico", frase, ...extras });
  return { ...c, mesa, conceder, perguntar };
}
const consulta = ({ codigo, resultado }) => {
  assert.equal(codigo, 0, JSON.stringify(resultado));
  return resultado.acoes[0].consulta;
};

test("VOZ-CONSULTA-RELACAO: evento atual, etapas e datas respondem com o evento consultado e sem gravar", async (t) => {
  const c = await cenario(t);
  c.conceder("gestao_evento_atual", "gestao_evento_etapa_atual", "gestao_evento_etapa_listar",
    "gestao_evento_ocorrencia_listar", "ler_evento_nome", "ler_evento_padrao", "ler_etapa_nome", "ler_etapa_evento",
    "ler_ocorrencia_inicio", "ler_ocorrencia_fim");
  const { agora, fuso } = c.banco.calendario.ler();
  const dia = (dias) => new Intl.DateTimeFormat("en-CA", { timeZone: fuso }).format(agora + dias * 86_400_000);
  for (const [id, dias] of [["perto", 10], ["longe", 60]]) {
    c.banco.calendario.criarOcorrencia({ evento: "ev-voz", id, inicio: `${dia(dias)}T18:00`, fim: `${dia(dias)}T21:00` });
  }
  const antes = await semUltimoPedido(c.documento);
  const evento = { nome: "Evento ev-voz" };
  const etapa = { nome: "Passagem de som" };

  assert.deepEqual(consulta(await c.perguntar("qual é o evento atual", "evento_atual")), { evento });
  assert.deepEqual(consulta(await c.perguntar("qual é a etapa atual", "evento_etapa_atual")), { evento, etapa });
  assert.deepEqual(consulta(await c.perguntar("quais são as etapas", "evento_etapa_listar", {})),
    { evento, etapas: [{ ...etapa, atual: true }] });
  const datas = await c.perguntar("quais são as próximas datas", "evento_ocorrencia_listar", {});
  assert.deepEqual(consulta(datas), { periodo: { de: dia(0), ate: dia(30) },
    ocorrencias: [{ evento, inicio: `${dia(10)}T18:00`, fim: `${dia(10)}T21:00` }] });

  assert.deepEqual(await semUltimoPedido(c.documento), antes);
  assert.doesNotMatch(JSON.stringify([datas.corpos, await c.linhas()]), /T18:00/);
});

test("VOZ-CONSULTA-RELACAO: entradas, retornos e conexões saem com nome e número, sem ID não concedido", async (t) => {
  const c = await cenario(t);
  c.conceder("gestao_vinculo_entrada_consultar", "gestao_vinculo_retorno_consultar", "ler_instalacao_mesa",
    "ler_equipamento_nome", "ler_equipamento_modelo", "ler_vinculo_entrada_entrada", "ler_vinculo_entrada_canal",
    "ler_vinculo_retorno_auxiliares");
  const entradas = await c.perguntar("o que está ligado nas entradas", "vinculo_entrada_consultar");
  assert.deepEqual(consulta(entradas), { entradas: [{ equipamento: { nome: "SM58" }, entrada: 5, canais: [7] }] });
  const retornos = await c.perguntar("quais são os retornos", "vinculo_retorno_consultar");
  assert.deepEqual(consulta(retornos), { retornos: [{ equipamento: { nome: "Fone azul" }, auxiliares: [3] }] });
  assert.doesNotMatch(JSON.stringify([entradas, retornos, await c.linhas()]), /mic-interno|fone-interno|mesa-topologia/);

  c.conceder("gestao_conexao_portas_consultar", "ler_equipamento_ativo", "ler_porta_codigo", "ler_porta_equipamento");
  const negada = await c.perguntar("quais portas estão conectadas", "conexao_portas_consultar", {});
  assert.equal(negada.resultado.motivo, "campos_nao_autorizados");
  c.conceder("ler_equipamento_id");
  const conexoes = await c.perguntar("quais portas estão conectadas", "conexao_portas_consultar", {});
  assert.deepEqual(consulta(conexoes), { conexoes: [[
    { equipamento: { nome: "SM58", id: "mic-interno" }, porta: "saida" },
    { equipamento: { nome: "Fone azul", id: "fone-interno" }, porta: "entrada" },
  ]] });
});

test("VOZ-CONSULTA-RELACAO: mudança de acesso depois da leitura impede a divulgação", async (t) => {
  const c = await cenario(t);
  c.conceder("gestao_evento_atual", "ler_evento_nome", "ler_evento_padrao");
  let revogada = false;
  const cadastros = { ...c.banco, relacoesCadastro: { ...c.banco.relacoesCadastro, ler(consultar) {
    const lido = c.banco.relacoesCadastro.ler(consultar);
    // Só a projeção da resposta devolve o evento já com o nome público.
    if (!revogada && lido?.evento?.nome === "Evento ev-voz") {
      revogada = true;
      c.banco.acesso.revogar({ papel: "tocador", permissao: "ler_evento_nome", contexto: "ev-voz", escopo: { alcance: "qualquer" } });
    }
    return lido;
  } } };
  const { resultado } = await c.perguntar("qual é o evento atual", "evento_atual", undefined, { cadastros });
  assert.ok(revogada);
  assert.equal(resultado.estado, "recusado");
  assert.doesNotMatch(JSON.stringify(resultado), /Evento ev-voz/);
});

test("VOZ-CONSULTA-RELACAO: sem uma das leituras exigidas a consulta é recusada antes de ler", async (t) => {
  const c = await cenario(t);
  c.conceder("gestao_vinculo_entrada_consultar", "ler_instalacao_mesa", "ler_equipamento_nome", "ler_equipamento_modelo",
    "ler_vinculo_entrada_entrada");
  let leituras = 0;
  const cadastros = { ...c.banco, vinculosEntrada: { ...c.banco.vinculosEntrada, consultar(...args) {
    leituras += 1;
    return c.banco.vinculosEntrada.consultar(...args);
  } } };
  const { resultado } = await c.perguntar("o que está ligado nas entradas", "vinculo_entrada_consultar", undefined, { cadastros });
  assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "campos_nao_autorizados"]);
  assert.equal(resultado.acoes[0].consulta, undefined);
  assert.equal(leituras, 0);
});

test("VOZ-CONSULTA-RELACAO: a ficha omite a seção sem leitura e recusa quando nenhuma pode sair", async (t) => {
  const c = await cenario(t);
  c.conceder("gestao_pessoa_vinculos_consultar", "ler_pessoa_nome", "ler_pessoa_ativa");
  const perguntar = () => c.perguntar("consulta os vínculos do Músico Fictício", "pessoa_vinculos_consultar", { id: "Músico Fictício" });
  const negada = await perguntar();
  assert.deepEqual([negada.resultado.estado, negada.resultado.motivo], ["recusado", "campos_nao_autorizados"]);

  c.conceder("ler_equipamento_nome", "ler_equipamento_modelo");
  const lida = await perguntar();
  assert.deepEqual(consulta(lida), { pessoa: { nome: "Músico Fictício" }, secoes: [
    { chave: "equipamentos", rotulo: "Equipamentos que pode usar", itens: [{ nome: "SM58" }] }] });

  c.conceder("ler_evento_nome", "ler_evento_padrao", "ler_papel_nome");
  const { secoes } = consulta(await perguntar());
  assert.deepEqual(secoes.find(({ chave }) => chave === "eventos").itens,
    [{ nome: "Evento ev-voz", papeis: [{ nome: "Tocador" }] }]);
  assert.doesNotMatch(JSON.stringify([lida, secoes]), /mic-interno|"ev-voz"|"tocador"/);
});

test("VOZ-CONSULTA-RELACAO: sem concessão da operação ela não é oferecida ao intérprete", async (t) => {
  const c = await cenario(t);
  c.conceder("gestao_evento_atual", "ler_evento_nome", "ler_evento_padrao");
  const { corpos } = await c.perguntar("qual é o evento atual", "evento_atual");
  const oferecidas = Object.values(corpos[0].questions).flatMap(({ criteria }) => Object.keys(criteria ?? {}));
  assert.ok(oferecidas.includes("evento_atual"));
  assert.ok(!oferecidas.includes("evento_etapa_listar") && !oferecidas.includes("pessoa_vinculos_consultar"));
});
