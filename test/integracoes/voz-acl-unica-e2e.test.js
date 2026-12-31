/**
 * A ACL única de ponta a ponta na voz: evento padrão, perfis habituais, vínculo de retorno e uso do
 * equipamento, com captura, transcrição e Jev falsos e a mesa Ui simulada em loopback.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { criarLacoCadastroVoz, limitesDeVozDoAmbiente } from "../../src/composicao/voz-cadastro.js";
import { criarLacoVozMesa } from "../../src/composicao/voz-mesa.js";
import { acao, FIM, LIMITES, operacao, preparar } from "../fixtures/voz-laco-cli.js";
import { LIMITES as LIMITES_CADASTRO, responder } from "../fixtures/voz-cadastro-cli.js";

const PADRAO = "evento-padrao";
const MESA = "mesa-topologia";
const AUMENTA = "aumenta cinco no violão no meu retorno";
const aumentar = () => [...acao("ajustar_nivel", { destino: "d1", canal: "c1", direcao: "aumentar", quantidade: "5" }), ...FIM];
/** AUX 9 é o índice 8 da mesa; AUX 10, o índice 9. */
const AUX_9 = "3:::SETD^i.0.aux.8.value^";
const AUX_10 = "3:::SETD^i.0.aux.9.value^";
const PILOTO = { pessoas: [{ id: "operador", canal_usb: 30, canal_microfone: 20 }] };

/**
 * Sem evento selecionado. O `operador` tem o perfil habitual de dirigente; o `musico` não tem perfil nem
 * está na escala. O fone tem o retorno no AUX 9, e nenhuma concessão nomeia alvo.
 */
async function cenario(t, { mesaCadastrada = true } = {}) {
  const c = await preparar(t, {
    semEvento: true, cadastrarMesa: false,
    sobrescritas: { "i.0.aux.8.value": 0.5, "i.0.aux.8.mute": 0 },
  });
  const { banco } = c;
  if (mesaCadastrada) {
    banco.conexaoMesa.salvar({ mesa: MESA, endereco: `127.0.0.1:${c.porta}`, adapter: "fork-fixado", revisao: 0 });
  }
  banco.pessoas.removerOpcaoPapel("operador", "administrador");
  banco.pessoas.associarOpcaoPapel("operador", "dirigente");
  for (const permissao of ["ler_pessoa_nome", "ler_pessoa_id", "ler_pessoa_ativa", "ler_papel_nome", "ler_papel_id", "ler_evento_id",
    "ler_equipamento_nome", "ler_equipamento_modelo", "ler_equipamento_ativo", "ler_instalacao_mesa"]) {
    banco.acesso.conceder({ papel: "dirigente", permissao, contexto: "todos-os-eventos", escopo: { alcance: "qualquer" } });
  }
  banco.pessoas.cadastrarPapel({ id: "musico", codigo: "musico", nome: "Músico" });
  banco.equipamentos.cadastrarEquipamento({
    id: "fone", nome: "Fone verde", tipo: "fone", portas: [{ codigo: "p", nome: "p", funcaoAudio: "entrada" }],
  });
  const vincular = (auxiliar) => banco.vinculosRetorno.definir({
    mesa: MESA, equipamento: "fone", auxiliares: [auxiliar], revisao: banco.vinculosRetorno.consultar(MESA).revisao,
  });
  vincular(9);
  const destinos = ({ corpos }) => corpos[0].state.destinos.map(({ rotulo }) => rotulo);
  return { ...c, vincular, destinos };
}

/** O dirigente diz quem a pessoa é e o fone que ela usa; a gravação passa pelo laço do cadastro. */
async function prepararPessoa(banco) {
  const laco = criarLacoCadastroVoz({ banco, abrirRegistro: async () => () => {},
    limites: limitesDeVozDoAmbiente(LIMITES_CADASTRO), limiteBytes: 65536 });
  const roteiro = [
    "evento_adicionar_participante", { pessoa: "Músico Fictício", papel: "Músico" },
    "evento_adicionar_equipamento", { equipamento: "Fone verde", pessoa: "Músico Fictício" },
    "fim",
  ];
  const { comando } = await laco.interpretar({
    config: PILOTO, pessoa: "operador", autorizarJev: true, prazoMs: 5000, pedidoId: "preparo",
    texto: "o Músico Fictício é músico e está com o Fone verde",
  }, {
    obterCredencial: () => "credencial-de-teste",
    fetchImpl: async (_url, { body }) => Response.json(responder(JSON.parse(body), roteiro.shift())),
  });
  return laco.executar(comando, undefined, undefined, async () => true);
}

test("ACL-VOZ: o dirigente prepara a pessoa no evento padrão e ela passa a ajustar só o próprio retorno", async (t) => {
  const c = await cenario(t);
  const antes = await c.falar(AUMENTA, [], { pessoa: "musico" });
  assert.deepEqual([antes.resultado.motivo, antes.corpos.length], ["nada_concedido", 0]);

  const preparo = await prepararPessoa(c.banco);
  assert.equal(preparo.estado, "concluido", JSON.stringify(preparo));
  assert.deepEqual(c.banco.eventos.consultarEvento(PADRAO).participantes.map(({ pessoa, papeis }) => [pessoa, papeis]),
    [["musico", ["musico"]]]);

  const depois = await c.falar(AUMENTA, aumentar(), { pessoa: "musico" });
  assert.equal(depois.resultado.estado, "aplicado_simulado", JSON.stringify(depois.resultado));
  assert.deepEqual(c.destinos(depois), ["meu retorno"]);
  const escritas = await c.escritas();
  assert.equal(escritas.length, 1);
  assert.ok(escritas[0].startsWith(AUX_9), escritas[0]);

  // Trocar o vínculo do fone muda o retorno alcançado, sem mexer em regra nenhuma.
  const acl = c.banco.acesso.revisaoAtual();
  c.vincular(10);
  const trocado = await c.falar("aumenta cinco no violão no retorno 10", aumentar(), { pessoa: "musico" });
  assert.equal(trocado.resultado.estado, "aplicado_simulado", JSON.stringify(trocado.resultado));
  assert.ok((await c.escritas())[1].startsWith(AUX_10));
  assert.equal(c.banco.acesso.revisaoAtual(), acl);
});

test("ACL-VOZ: músico e dirigente não alcançam a master, o perfil de administrador nem o phantom", async (t) => {
  const c = await cenario(t);
  await prepararPessoa(c.banco);
  for (const pessoa of ["musico", "operador"]) {
    const { corpos, resultado } = await c.falar("liga o phantom do canal 3", [operacao("duvida")], { pessoa });
    assert.notEqual(resultado.estado, "aplicado_simulado", pessoa);
    assert.equal(corpos.length, 1, pessoa);
    assert.doesNotMatch(JSON.stringify(corpos), /phantom_canal_mesa|master|"principal"/, pessoa);
  }
  // Uma resposta que cite o que não foi oferecido também não escreve.
  const forcado = await c.falar("liga o phantom do canal 3",
    [...acao("phantom_canal_mesa", { canal: "c2", ligado: "k1" }), ...FIM]);
  assert.notEqual(forcado.resultado.estado, "aplicado_simulado", JSON.stringify(forcado.resultado));
  assert.deepEqual(await c.escritas(), []);

  const documento = () => JSON.stringify([c.banco.pessoas.consultarPessoa("musico"),
    c.banco.eventos.consultarEvento(PADRAO)]);
  const antes = documento();
  const laco = criarLacoCadastroVoz({ banco: c.banco, abrirRegistro: async () => () => {},
    limites: limitesDeVozDoAmbiente(LIMITES_CADASTRO), limiteBytes: 65536 });
  c.banco.pessoas.cadastrarPapel({ id: "administrador-local", codigo: "adl", nome: "Outro" });
  c.banco.acesso.conceder({ papel: "dirigente", permissao: "gestao_pessoa_associar_papel",
    contexto: "todos-os-eventos", escopo: { alcance: "qualquer" } });
  const roteiro = ["pessoa_associar_papel", { id: "Músico Fictício", papel: "Administrador" }, "fim"];
  const { comando } = await laco.interpretar({
    config: PILOTO, pessoa: "operador", autorizarJev: true, prazoMs: 5000, pedidoId: "administrador",
    texto: "associa Administrador ao Músico Fictício",
  }, {
    obterCredencial: () => "credencial-de-teste",
    fetchImpl: async (_url, { body }) => Response.json(responder(JSON.parse(body), roteiro.shift())),
  });
  const recusa = await laco.executar(comando, undefined, undefined, async () => true);
  assert.deepEqual([recusa.estado, recusa.motivo, recusa.permissao],
    ["recusado", "acesso_negado", "atribuir_perfil_administrador"], JSON.stringify(recusa));
  assert.equal(documento(), antes);
});

test("ACL-VOZ: retirar o uso do fone depois da interpretação vale no efeito seguinte", async (t) => {
  const c = await cenario(t);
  await prepararPessoa(c.banco);
  const { laco, config, falha, encerrar } = await criarLacoVozMesa({ arquivo: c.config, banco: c.banco, ambiente: LIMITES });
  assert.equal(falha, undefined);
  t.after(encerrar);
  const respostas = aumentar();
  const escolha = await laco.interpretar(
    { config, pessoa: "musico", texto: AUMENTA, autorizarJev: true, prazoMs: 5000, pedidoId: "retirada" },
    { fetchImpl: async () => Response.json(respostas.shift()), obterCredencial: () => "credencial-de-teste" },
  );
  assert.ok(escolha.comando, JSON.stringify(escolha));
  const { usosEquipamento } = c.banco.eventos.consultarEvento(PADRAO);
  c.banco.eventos.removerUsoEquipamento(PADRAO, usosEquipamento[0].id);
  const resultado = await laco.executar(escolha.comando);
  assert.notEqual(resultado.estado, "aplicado_simulado", JSON.stringify(resultado));
  assert.deepEqual(await c.escritas(), []);
});

test("ACL-VOZ: vínculo de retorno de uma mesa não vale para o pedido identificado por outra", async (t) => {
  // Sem mesa cadastrada no endereço, o pedido identifica a mesa pelo endereço, e o vínculo é da mesa cadastrada.
  const c = await cenario(t, { mesaCadastrada: false });
  await prepararPessoa(c.banco);
  const { corpos, resultado } = await c.falar(AUMENTA, aumentar(), { pessoa: "musico" });
  assert.deepEqual([resultado.motivo, corpos.length], ["nada_concedido", 0], JSON.stringify(resultado));
  assert.deepEqual(await c.escritas(), []);
});
