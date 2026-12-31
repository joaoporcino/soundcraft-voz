import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { executarAcaoCadastro, executarCadastroVoz, prepararDivulgacaoConsulta } from "../../src/aplicacao/casos-de-uso/voz/index.js";
import { prepararRegistroEvento } from "../fixtures/registro-evento.js";

// Instante recente: a retenção do histórico usa o relógio do sistema.
const INICIO = new Date().toISOString();
const proposta = (...acoes) => ({ estado: "proposta", acoes });
const acao = (operacao_id, parametros = {}) => ({ operacao_id, parametros });

test("VOZ-CONSULTA: divulgação falha fechada quando a verificação está ausente ou falha", () => {
  for (const verificarConsulta of [undefined, () => false, () => { throw new Error("indisponivel"); }]) {
    const saida = prepararDivulgacaoConsulta({ estado: "concluido", verificarConsulta,
      acoes: [{ operacao: "pessoa_listar", resultado: "concluido", consulta: { pessoas: [{ nome: "Privado" }] } }] });
    assert.deepEqual([saida.estado, saida.motivo], ["recusado", "consulta_nao_autorizada"]);
    assert.doesNotMatch(JSON.stringify(saida), /Privado|verificarConsulta/);
  }
});

test("VOZ-CONSULTA: mudança de contexto durante a leitura impede renovação e divulgação", async () => {
  const inicio = Promise.withResolvers();
  const liberar = Promise.withResolvers();
  let vigente = true;
  let renovacoes = 0;
  const portas = {
    vigente: () => vigente, permitido: () => true,
    atualizarRevisao: () => { renovacoes += 1; },
    despachar: async () => {
      inicio.resolve();
      await liberar.promise;
      return { sucesso: true, consulta: { pessoas: [{ id: "p1", nome: "Privado" }] } };
    },
  };
  const acao = { posicao: 1, operacao_id: "pessoa_listar", parametros: {} };
  const pendente = executarAcaoCadastro({ acao, criados: new Map() }, portas);
  await inicio.promise;
  vigente = false;
  liberar.resolve();
  const saida = await pendente;
  assert.deepEqual(saida, { estado: "recusado", motivo: "contexto_obsoleto" });
  assert.equal(renovacoes, 0);
  assert.doesNotMatch(JSON.stringify(saida), /Privado/);
});

function pedido(composicao, plano, respostas = [], extra = {}) {
  const chamadas = [];
  const resultado = executarCadastroVoz(
    { pedidoId: extra.pedidoId ?? "p1", iniciadoEm: INICIO, pessoa: "ana", plano, ciclos: extra.ciclos },
    {
      abrirRegistro: () => composicao.iniciarGravacaoCadastro(),
      executar: async (chamada) => {
        chamadas.push(chamada.operacao_id);
        const resposta = respostas[chamadas.length - 1] ?? { estado: "concluido" };
        if (resposta instanceof Error) throw resposta;
        return resposta;
      },
    },
  );
  return resultado.then((saida) => ({ saida, chamadas }));
}

test("VOZ-CADASTROS C4: cada desfecho é consultável pelo registro com a ACL do evento", async (t) => {
  const c = prepararRegistroEvento(t);
  c.banco.eventos.registrarUltimoEvento("culto");
  const composicao = c.compor();
  const equipamento = acao("equipamento_cadastrar", { id: "eq-1", nome: "Microfone da Michele", canal: 7 });
  const casos = [
    ["concluido", proposta(equipamento), [], undefined],
    ["recusado", proposta(equipamento, acao("evento_adicionar_participante", { pessoa: "bia" }), equipamento),
      [{ estado: "concluido" }, { estado: "recusado", motivo: "nome_duplicado" }], "nome_duplicado"],
    ["duvida", { estado: "duvida", motivo: "referencia_ambigua" }, [], "referencia_ambigua"],
    ["falha", proposta(equipamento), [new Error("Microfone da Michele")], "resultado_desconhecido"],
  ];
  for (const [resultado, plano, respostas, motivo] of casos) {
    const { saida } = await pedido(composicao, plano, respostas, { pedidoId: `p-${resultado}` });
    assert.equal(saida.estado, resultado);
    assert.equal(saida.registro, undefined);
    const consulta = await composicao.consultar({ resultado });
    assert.equal(consulta.estado, "consultado");
    const [registro] = consulta.registros.filter((item) => item.tipo === "cadastro_voz");
    assert.deepEqual([registro.pedido_id, registro.motivo, registro.evento_id, registro.pessoa_id, registro.papeis],
      [`p-${resultado}`, motivo, "culto", "ana", ["administrador"]]);
  }
  const [parcial] = (await composicao.consultar({ pedido: "p-recusado" })).registros;
  assert.deepEqual(parcial.acoes, [
    { posicao: 1, operacao: "equipamento_cadastrar", resultado: "concluido", referencias: {} },
    { posicao: 2, operacao: "evento_adicionar_participante", resultado: "recusado", motivo: "nome_duplicado",
      referencias: {} },
  ]);
  assert.doesNotMatch(readFileSync(c.historico, "utf8"), /Michele|eq-1|"bia"/);
});

test("VOZ-CADASTROS C4: sem registro disponível nada é executado nem gravado", async (t) => {
  const c = prepararRegistroEvento(t);
  const plano = proposta(acao("equipamento_cadastrar", { id: "eq-1" }));
  const recusado = { estado: "recusado", motivo: "registro_indisponivel" };
  const conferir = async (composicao) => {
    const { saida, chamadas } = await pedido(composicao, plano);
    assert.deepEqual([saida, chamadas], [recusado, []]);
  };
  c.banco.eventos.registrarUltimoEvento("culto");
  await conferir({ iniciarGravacaoCadastro: () => { throw new Error("sem_registro"); } });
  await conferir({ iniciarGravacaoCadastro: async () => undefined });
  await conferir(c.compor(path.join(c.dir, "pasta-ausente", "h.jsonl")));
  const ocupado = path.join(c.dir, "ocupado.jsonl");
  writeFileSync(ocupado + ".lock", "");
  await conferir(c.compor(ocupado));
  const diretorio = path.join(c.dir, "diretorio.jsonl");
  mkdirSync(diretorio);
  await conferir(c.compor(diretorio));
  assert.deepEqual(c.linhas(), []);
});

test("VOZ-CADASTROS C4: falha ao gravar o desfecho é publicada sem repetir a execução", async () => {
  const { saida, chamadas } = await pedido(
    { iniciarGravacaoCadastro: async () => async () => { throw new Error("disco"); } },
    proposta(acao("equipamento_cadastrar", { id: "eq-1" })),
  );
  assert.deepEqual([saida.estado, saida.registro, chamadas], ["concluido", "falha_registro", ["equipamento_cadastrar"]]);
});

const registroEmMemoria = { iniciarGravacaoCadastro: async () => async () => {} };
const pessoa = (nome) => acao("pessoa_cadastrar", { nome });
const equipe = (nome) => acao("equipe_criar", { nome });
test("VOZ-CADASTROS: após recusa sem efeito tenta independentes e deixa dependentes pendentes", async () => {
  const plano = proposta(equipe("Coral"), pessoa("Bia"),
    acao("equipe_adicionar_integrante", { id: { tipo: "modelo.equipe", acao: 1 }, pessoa: { tipo: "modelo.pessoa", acao: 2 } }),
    acao("pessoa_atualizar", { id: { tipo: "modelo.pessoa", acao: 2 }, nome: "Beatriz" }));
  const { saida, chamadas } = await pedido(registroEmMemoria, plano, [
    { estado: "recusado", motivo: "nome_duplicado", semEfeito: true }, { estado: "concluido" }, { estado: "concluido" },
  ]);
  assert.deepEqual(chamadas, ["equipe_criar", "pessoa_cadastrar", "pessoa_atualizar"]);
  assert.deepEqual([saida.estado, saida.motivo], ["recusado", "nome_duplicado"]);
  assert.deepEqual(saida.acoes.map(({ posicao, resultado }) => [posicao, resultado]), [[1, "recusado"], [2, "concluido"], [4, "concluido"]]);
  assert.deepEqual(saida.pendentes, [{ posicao: 3, operacao: "equipe_adicionar_integrante", motivo: "dependencia_nao_concluida" }]);
});

test("VOZ-CADASTROS: cancelamento, confirmação negada ou contexto obsoleto interrompem mesmo sem efeito", async () => {
  for (const motivo of ["cancelado", "confirmacao_negada", "confirmacao_nao_obtida", "contexto_obsoleto", "origem_alterada"]) {
    const { saida, chamadas } = await pedido(registroEmMemoria, proposta(pessoa("A"), equipe("B")),
      [{ estado: "recusado", motivo, semEfeito: true }]);
    assert.deepEqual(chamadas, ["pessoa_cadastrar"]);
    assert.deepEqual([saida.estado, saida.motivo], ["recusado", motivo]);
    assert.deepEqual(saida.pendentes, [{ posicao: 2, operacao: "equipe_criar" }]);
  }
});

test("VOZ-CADASTROS: recusa interrompe o plano mesmo com alvos distintos e lista as posições pendentes", async () => {
  const gravados = [];
  const composicao = { iniciarGravacaoCadastro: async () => async (item) => gravados.push(item) };
  // "Crie a equipe e, se funcionar, cadastre Bia." O plano não conserva a condição da fala.
  const plano = proposta(
    equipe("Coral"), pessoa("Bia"),
    acao("equipe_adicionar_integrante", {
      id: { tipo: "modelo.equipe", acao: 1 }, pessoa: { tipo: "modelo.pessoa", acao: 2 },
    }),
  );
  const { saida, chamadas } = await pedido(composicao, plano, [{ estado: "recusado", motivo: "nome_duplicado" }]);
  assert.deepEqual(chamadas, ["equipe_criar"]);
  assert.deepEqual([saida.estado, saida.motivo], ["recusado", "nome_duplicado"]);
  assert.deepEqual(saida.acoes.map(({ posicao, resultado }) => [posicao, resultado]), [[1, "recusado"]]);
  assert.deepEqual(saida.pendentes, [
    { posicao: 2, operacao: "pessoa_cadastrar" },
    { posicao: 3, operacao: "equipe_adicionar_integrante" },
  ]);
  assert.equal(gravados.length, 1);
  assert.deepEqual(gravados[0].acoes, saida.acoes);
  assert.equal(gravados[0].pendentes, undefined);
  assert.doesNotMatch(JSON.stringify([saida, gravados]), /Coral|Bia/);
});

test("VOZ-CADASTROS: preserva tentativas e interrompe na primeira falha, recusa ou dúvida", async () => {
  const plano = proposta(pessoa("A"), equipe("B"), pessoa("C"), equipe("D"));
  for (const [resposta, estado, motivo] of [
    [{ estado: "recusado", motivo: "contexto_obsoleto" }, "recusado", "contexto_obsoleto"],
    [{ estado: "recusado", motivo: "cancelado" }, "recusado", "cancelado"],
    [{ estado: "duvida", motivo: "referencia_ambigua" }, "duvida", "referencia_ambigua"],
    [{ estado: "falha", motivo: "troca_nao_confirmada" }, "falha", "troca_nao_confirmada"],
    [new Error("texto privado"), "falha", "resultado_desconhecido"],
  ]) {
    const { saida, chamadas } = await pedido(registroEmMemoria, plano, [{ estado: "concluido" }, resposta]);
    assert.deepEqual(chamadas, ["pessoa_cadastrar", "equipe_criar"]);
    assert.deepEqual(saida.acoes.map(({ posicao, resultado }) => [posicao, resultado]), [[1, "concluido"], [2, estado]]);
    assert.deepEqual(saida.pendentes, [
      { posicao: 3, operacao: "pessoa_cadastrar" },
      { posicao: 4, operacao: "equipe_criar" },
    ]);
    assert.deepEqual([saida.estado, saida.motivo], [estado, motivo]);
    assert.doesNotMatch(JSON.stringify(saida), /texto privado/);
  }
});

test("VOZ-CADASTROS: revalida autorização por ação e interrompe o plano na primeira negativa", async () => {
  const plano = proposta(pessoa("Ana"), equipe("Instrumentistas"), pessoa("Bia"));
  const verificacoes = [];
  const despachos = [];
  const criados = new Map();
  const portas = {
    vigente: () => { verificacoes.push("vigencia"); return true; },
    permitido: (operacao) => {
      verificacoes.push(operacao);
      return operacao === "pessoa_cadastrar";
    },
    existentes: () => [],
    despachar: (operacao) => { despachos.push(operacao); return { sucesso: true }; },
  };
  const saida = await executarCadastroVoz({ pedidoId: "p1", iniciadoEm: INICIO, pessoa: "ana", plano }, {
    abrirRegistro: registroEmMemoria.iniciarGravacaoCadastro,
    executar: (acao) => executarAcaoCadastro({ acao, criados }, portas),
  });
  assert.deepEqual(verificacoes, ["vigencia", "pessoa_cadastrar", "vigencia", "equipe_criar"]);
  assert.deepEqual(despachos, ["pessoa_cadastrar"]);
  assert.deepEqual(saida.acoes.map(({ posicao, motivo }) => [posicao, motivo]), [[1, undefined], [2, "negado"]]);
  assert.deepEqual(saida.pendentes, [{ posicao: 3, operacao: "pessoa_cadastrar" }]);
});

test("VOZ-ACL-PENDENTE: operação bloqueada não é despachada e ações independentes continuam", async () => {
  const plano = proposta(pessoa("Ana"), { operacao_id: "papel_cadastrar", parametros: { nome: "Técnico" } });
  let despachos = 0;
  const saida = await executarCadastroVoz({ pedidoId: "bloqueado", iniciadoEm: INICIO, pessoa: "ana", plano }, {
    abrirRegistro: registroEmMemoria.iniciarGravacaoCadastro,
    executar: () => { despachos += 1; return { estado: "concluido" }; },
  });
  assert.deepEqual([saida.estado, saida.motivo], ["recusado", "politica_acl_pendente"]);
  assert.deepEqual(saida.acoes.map(({ posicao, resultado, motivo }) => [posicao, resultado, motivo]),
    [[1, "concluido", undefined], [2, "recusado", "politica_acl_pendente"]]);
  assert.equal(despachos, 1);
});

test("VOZ-CONEXAO: alteração concluída interrompe o plano e conserva as ações pendentes", async () => {
  const plano = proposta({ operacao_id: "conexao_mesa_salvar", parametros: {} }, pessoa("Ana"));
  const chamadas = [];
  const saida = await executarCadastroVoz({ pedidoId: "conexao", iniciadoEm: INICIO, pessoa: "ana", plano }, {
    abrirRegistro: registroEmMemoria.iniciarGravacaoCadastro,
    executar: (acao) => { chamadas.push(acao.operacao_id); return { estado: "concluido" }; },
  });
  assert.deepEqual(chamadas, ["conexao_mesa_salvar"]);
  assert.deepEqual([saida.estado, saida.motivo], ["recusado", "conexao_alterada"]);
  assert.deepEqual(saida.acoes.map(({ operacao, resultado }) => [operacao, resultado]), [["conexao_mesa_salvar", "concluido"]]);
  assert.deepEqual(saida.pendentes, [{ posicao: 2, operacao: "pessoa_cadastrar" }]);
});

test("VOZ-CONFIRMACAO: ação administrativa espera aprovação vinculada aos parâmetros resolvidos e revalida", async () => {
  const chamadas = [];
  const acaoExcluir = { posicao: 2, operacao_id: "equipe_excluir", parametros: { id: { tipo: "modelo.equipe", acao: 1 } } };
  const portas = {
    vigente: () => { chamadas.push("vigencia"); return true; },
    permitido: (id) => { chamadas.push(["permitido", id]); return true; },
    confirmar: (desafio) => {
      chamadas.push(structuredClone(desafio));
      desafio.parametros.id = "outro";
      return true;
    },
    despachar: (id, parametros) => { chamadas.push(["despachar", id, parametros]); return { sucesso: true }; },
  };
  const resultado = await executarAcaoCadastro({ acao: acaoExcluir, criados: new Map([[1, "coral"]]) }, portas);
  assert.equal(resultado.estado, "concluido");
  assert.deepEqual(chamadas, [
    "vigencia", ["permitido", "equipe_excluir"],
    { posicao: 2, operacao: "equipe_excluir", parametros: { id: "coral" } },
    "vigencia", ["permitido", "equipe_excluir"], ["despachar", "equipe_excluir", { id: "coral" }],
  ]);
});

test("VOZ-CONFIRMACAO: ausência, negação, erro, cancelamento ou revogação nunca despacham", async () => {
  const acaoExcluir = { posicao: 1, operacao_id: "equipe_excluir", parametros: { id: { tipo: "modelo.equipe", id: "coral" } } };
  for (const caso of ["ausente", "negada", "erro", "origem", "permissao", "cancelado"]) {
    const controle = new AbortController();
    let vigente = true;
    let permitido = true;
    let despachos = 0;
    const portas = {
      sinal: controle.signal,
      vigente: () => vigente,
      permitido: () => permitido,
      despachar: () => { despachos += 1; return { sucesso: true }; },
    };
    if (caso !== "ausente") portas.confirmar = () => {
      if (caso === "negada") return false;
      if (caso === "erro") throw new Error("texto privado");
      if (caso === "origem") vigente = false;
      if (caso === "permissao") permitido = false;
      if (caso === "cancelado") controle.abort();
      return true;
    };
    const resultado = await executarAcaoCadastro({ acao: acaoExcluir, criados: new Map() }, portas);
    const motivos = { ausente: "confirmacao_ausente", negada: "confirmacao_negada", erro: "confirmacao_nao_obtida",
      origem: "contexto_obsoleto", permissao: "negado", cancelado: "cancelado" };
    assert.deepEqual(resultado, { estado: "recusado", motivo: motivos[caso] }, caso);
    assert.equal(despachos, 0, caso);
  }
});

test("VOZ-CONFIRMACAO: cancelamento encerra uma confirmação pendente e a resposta tardia não despacha", async () => {
  const controle = new AbortController();
  const inicio = Promise.withResolvers();
  const resposta = Promise.withResolvers();
  let despachos = 0;
  const portas = {
    sinal: controle.signal, vigente: () => true, permitido: () => true,
    confirmar: () => { inicio.resolve(); return resposta.promise; },
    despachar: () => { despachos += 1; return { sucesso: true }; },
  };
  const acaoExcluir = { posicao: 1, operacao_id: "equipe_excluir", parametros: { id: { tipo: "modelo.equipe", id: "coral" } } };
  const resultado = executarAcaoCadastro({ acao: acaoExcluir, criados: new Map() }, portas);
  await inicio.promise;
  controle.abort();
  assert.deepEqual(await resultado, { estado: "recusado", motivo: "cancelado" });
  resposta.resolve(true);
  await Promise.resolve();
  assert.equal(despachos, 0);
});

test("VOZ-CONFIRMACAO: mudança de evento durante a aprovação invalida mesmo ação fora da escala", async () => {
  let mudouEvento = false;
  let despachos = 0;
  const portas = {
    vigente: (estrito) => !estrito || !mudouEvento,
    permitido: () => true,
    confirmar: () => { mudouEvento = true; return true; },
    despachar: () => { despachos += 1; return { sucesso: true }; },
  };
  const acao = { posicao: 1, operacao_id: "equipe_excluir", parametros: { id: { tipo: "modelo.equipe", id: "coral" } } };
  assert.deepEqual(await executarAcaoCadastro({ acao, criados: new Map() }, portas),
    { estado: "recusado", motivo: "contexto_obsoleto" });
  assert.equal(despachos, 0);
});

test("VOZ-CONFIRMACAO: cada ação administrativa exige confirmação própria", async () => {
  const confirmacoes = [];
  const despachos = [];
  const portas = {
    vigente: () => true, permitido: () => true,
    confirmar: (desafio) => { confirmacoes.push(desafio); return confirmacoes.length === 1; },
    despachar: (id, parametros) => { despachos.push([id, parametros]); return { sucesso: true }; },
  };
  const acoes = ["coral", "tecnico"].map((id, i) => ({ posicao: i + 1, operacao_id: "equipe_excluir",
    parametros: { id: { tipo: "modelo.equipe", id } } }));
  const saida = await executarCadastroVoz({ pedidoId: "p2", iniciadoEm: INICIO, pessoa: "ana", plano: proposta(...acoes) }, {
    abrirRegistro: registroEmMemoria.iniciarGravacaoCadastro,
    executar: (item) => executarAcaoCadastro({ acao: item, criados: new Map() }, portas),
  });
  assert.deepEqual(confirmacoes.map(({ posicao, parametros }) => [posicao, parametros.id]), [[1, "coral"], [2, "tecnico"]]);
  assert.deepEqual(despachos, [["equipe_excluir", { id: "coral" }]]);
  assert.deepEqual([saida.estado, saida.motivo], ["recusado", "confirmacao_negada"]);
});

test("VOZ-CONFIRMACAO: concessão de qualquer papel e remoção de integrante exigem confirmação", async () => {
  const ref = (tipo, id) => ({ tipo, id });
  const pessoa = ref("modelo.pessoa", "bia");
  const admin = ref("modelo.papel", "administrador");
  // Um papel comum também pode receber a concessão ampla `todas`.
  const diretor = ref("modelo.papel", "diretor");
  const equipe = ref("modelo.equipe", "louvor");
  const evento = ref("modelo.evento", "culto");
  const casos = [
    ["pessoa_associar_papel", { id: pessoa, papel: admin }],
    ["pessoa_remover_papel", { id: pessoa, papel: admin }],
    ["equipe_adicionar_integrante", { id: equipe, pessoa, papel: admin }],
    ["evento_adicionar_participante", { id: evento, pessoa, papel: admin }],
    ["pessoa_associar_papel", { id: pessoa, papel: diretor }],
    ["pessoa_remover_papel", { id: pessoa, papel: diretor }],
    ["equipe_adicionar_integrante", { id: equipe, pessoa, papel: diretor }],
    ["evento_adicionar_participante", { id: evento, pessoa, papel: diretor }],
    ["equipe_remover_integrante", { id: equipe, pessoa }],
    ["evento_remover_participante", { id: evento, pessoa }],
    ["papel_atualizar", { id: admin, nome: "Gestor" }],
  ];
  for (const [operacao_id, parametros] of casos) {
    let despachos = 0;
    const portas = {
      vigente: () => true, permitido: () => true, existentes: () => [],
      evento: () => ({ participantes: operacao_id === "evento_remover_participante" ? [{ pessoa: "bia" }] : [] }),
      despachar: () => { despachos += 1; return { sucesso: true }; },
    };
    const resultado = await executarAcaoCadastro({ acao: { posicao: 1, operacao_id, parametros }, criados: new Map() }, portas);
    assert.deepEqual(resultado, { estado: "recusado", motivo: "confirmacao_ausente" }, operacao_id);
    assert.equal(despachos, 0, operacao_id);
  }
});
