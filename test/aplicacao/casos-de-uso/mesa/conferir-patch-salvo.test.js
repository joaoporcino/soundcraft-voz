import assert from "node:assert/strict";
import test from "node:test";
import { criarConferenciaPatchSalvo, criarSessaoEstadoMesa } from "../../../../src/aplicacao/casos-de-uso/mesa/index.js";

const rota = (destino, origem, tipo = "entrada") => ({ tipo, destino, origem });

/** Relógio manual: nada depende do tempo real. */
function montar({ rotas = [], revisao = 1 } = {}) {
  const conexao = { mesa: "mesa", endereco: "127.0.0.1:1", adapter: "fork-fixado", revisao: 1 };
  const c = { patch: { mesa: "mesa", revisao, rotas }, conexaoAtual: { ...conexao }, publicados: [] };
  let agora = 0;
  const timers = new Set();
  const estado = criarSessaoEstadoMesa({ mesa: "mesa", publicar() {} });
  c.conferencia = criarConferenciaPatchSalvo({
    conexao, consultarPatchSalvo: () => { if (c.falha) throw new Error("x"); return c.patch; },
    consultarConexao: () => c.conexaoAtual, consultarObservacoes: estado.consultarPatch,
    agendar(executar, prazo) {
      const timer = { executar, em: agora + prazo };
      timers.add(timer);
      return () => timers.delete(timer);
    },
    publicar: (resultado, { avisar }) => c.publicados.push([resultado, avisar]),
  });
  c.avancar = (ms) => {
    const fim = agora + ms;
    for (;;) {
      const [proximo] = [...timers].filter(({ em }) => em <= fim).sort((a, b) => a.em - b.em);
      if (!proximo) break;
      timers.delete(proximo);
      agora = proximo.em;
      proximo.executar();
    }
    agora = fim;
  };
  c.enviar = (evento) => { estado.receber(evento); c.conferencia.aoEvento(evento); };
  c.abrir = (geracao = "g1") => c.enviar({ tipo: "geracao_aberta", geracao });
  c.fechar = (geracao = "g1") => c.enviar({ tipo: "geracao_encerrada", geracao });
  c.rota = (destino, origem, { classe = "entrada", geracao = "g1" } = {}) => c.enviar({
    tipo: "rota", geracao, classe, destino, recebidoEm: 1, ...(origem !== undefined && { origem }) });
  c.ultimo = () => c.publicados.at(-1);
  c.estados = () => c.publicados.map(([{ estado, motivo }]) => motivo ?? estado);
  return c;
}

test("PATCH-CONFERENCIA-RESULTADO: cada situação da rota produz a classificação do contrato", () => {
  const casos = [
    { nome: "igual", salvas: [rota(1, 3)], mesa: [[1, 3]], estado: "conferido" },
    { nome: "desligada nos dois", salvas: [rota(1, null)], mesa: [[1, null]], estado: "conferido" },
    { nome: "outra origem", salvas: [rota(1, 3)], mesa: [[1, 4]], estado: "divergente",
      mudancas: [{ anterior: rota(1, 3), nova: rota(1, 4) }] },
    { nome: "desligada na mesa", salvas: [rota(1, 3)], mesa: [[1, null]], estado: "divergente",
      mudancas: [{ anterior: rota(1, 3), nova: rota(1, null) }] },
    { nome: "sem rota salva", salvas: [rota(1, 3)], mesa: [[1, 3], [2, null]], estado: "divergente",
      mudancas: [{ anterior: null, nova: rota(2, null) }] },
    { nome: "origem não reconhecida", salvas: [rota(1, 3)], mesa: [[1, undefined]], estado: "parcial",
      naoReconhecidas: [{ tipo: "entrada", destino: 1 }] },
    { nome: "não recebida", salvas: [rota(1, 3), rota(2, 5)], mesa: [[1, 3]], estado: "parcial",
      naoRecebidas: [{ tipo: "entrada", destino: 2 }] },
    { nome: "não reconhecida sem rota salva", salvas: [rota(1, 3)], mesa: [[1, 3], [2, undefined]], estado: "conferido" },
    { nome: "diferença prevalece sobre parcial", salvas: [rota(1, 3), rota(2, 5)], mesa: [[1, 4]], estado: "divergente",
      mudancas: [{ anterior: rota(1, 3), nova: rota(1, 4) }], naoRecebidas: [{ tipo: "entrada", destino: 2 }] },
  ];
  for (const { nome, salvas, mesa, estado, mudancas = [], naoReconhecidas = [], naoRecebidas = [] } of casos) {
    const c = montar({ rotas: salvas });
    c.conferencia.iniciar();
    c.abrir();
    for (const [destino, origem] of mesa) c.rota(destino, origem);
    assert.deepEqual(c.estados(), ["conferindo"], nome);
    c.avancar(1000);
    assert.deepEqual(c.ultimo(), [{ estado, mesa: "mesa", revisao: 1, mudancas, naoReconhecidas, naoRecebidas },
      estado !== "conferido"], nome);
  }
});

test("PATCH-CONFERENCIA-RESULTADO: AUX é comparado à parte e patch ausente orienta a salvar", () => {
  const c = montar({ rotas: [rota(1, 1), rota(1, 2, "aux")] });
  c.conferencia.iniciar();
  c.abrir();
  c.rota(1, 1);
  c.rota(1, 5, { classe: "aux" });
  c.avancar(1000);
  assert.deepEqual(c.ultimo()[0].mudancas, [{ anterior: rota(1, 2, "aux"), nova: rota(1, 5, "aux") }]);
  const vazio = montar({ revisao: 0 });
  vazio.conferencia.iniciar();
  vazio.abrir();
  vazio.rota(1, 1);
  vazio.avancar(1000);
  assert.deepEqual(vazio.ultimo(), [{ estado: "sem_patch_salvo", mesa: "mesa", revisao: 0 }, true]);
});

test("PATCH-CONFERENCIA-NAO-BLOQUEIA: mesa ausente, conexão alterada e porta que falha viram não conferido", () => {
  const ausente = montar();
  ausente.conferencia.iniciar();
  ausente.avancar(5999);
  assert.deepEqual(ausente.estados(), ["conferindo"]);
  ausente.avancar(1);
  assert.deepEqual(ausente.ultimo(), [{ estado: "nao_conferido", mesa: "mesa", motivo: "mesa_indisponivel" }, true]);
  // Voltar ao início antes de a mesa responder não cancela o limite.
  const relida = montar();
  relida.conferencia.iniciar();
  relida.avancar(3000);
  relida.conferencia.conferir();
  relida.avancar(3000);
  assert.deepEqual(relida.estados(), ["conferindo", "mesa_indisponivel"]);
  for (const [mudar, motivo] of [
    [(c) => { c.conexaoAtual.revisao = 2; }, "conexao_alterada"], [(c) => { c.conexaoAtual = undefined; }, "conexao_alterada"],
    [(c) => { c.falha = true; }, "falha_consulta"], [(c) => { c.patch = undefined; }, "falha_consulta"],
  ]) {
    const c = montar({ rotas: [rota(1, 3)] });
    c.conferencia.iniciar();
    c.abrir();
    mudar(c);
    c.avancar(1000);
    assert.deepEqual(c.ultimo(), [{ estado: "nao_conferido", mesa: "mesa", motivo }, true]);
  }
});

test("PATCH-CONFERENCIA-ACOMPANHA: rota contínua respeita o limite, e o mesmo aviso não se repete", () => {
  const c = montar({ rotas: [rota(1, 3)] });
  c.conferencia.iniciar();
  c.abrir();
  for (let i = 0; i < 11; i += 1) { c.rota(1, 4); c.avancar(500); }
  assert.deepEqual(c.estados(), ["conferindo"]);
  c.avancar(500);
  assert.deepEqual(c.ultimo().at(1), true);
  assert.equal(c.ultimo()[0].estado, "divergente");
  const quantos = c.publicados.length;
  c.rota(1, 4);
  c.avancar(1000);
  assert.equal(c.publicados.length, quantos);
  // Reconexão com a mesma diferença: o resultado volta, sem novo aviso.
  c.fechar();
  assert.deepEqual(c.ultimo(), [{ estado: "nao_conferido", mesa: "mesa", motivo: "mesa_indisponivel" }, true]);
  c.abrir("g2");
  c.rota(1, 4, { geracao: "g2" });
  c.avancar(1000);
  assert.deepEqual([c.ultimo()[0].estado, c.ultimo()[1]], ["divergente", false]);
  // Evento da geração anterior não reabre nem encerra a atual.
  const antes = c.publicados.length;
  c.rota(1, 3);
  c.fechar();
  c.avancar(7000);
  assert.equal(c.publicados.length, antes);
  c.rota(1, 5, { geracao: "g2" });
  c.avancar(1000);
  assert.deepEqual([c.ultimo()[0].mudancas[0].nova.origem, c.ultimo()[1]], [5, true]);
  c.rota(1, 3, { geracao: "g2" });
  c.conferencia.encerrar();
  const final = c.publicados.length;
  c.avancar(7000);
  c.fechar("g2");
  assert.equal(c.publicados.length, final);
});
