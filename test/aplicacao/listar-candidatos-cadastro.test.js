import test from "node:test";
import assert from "node:assert/strict";
import { FILTROS_CANDIDATO, listarCandidatosCadastro } from "../../src/aplicacao/casos-de-uso/voz/listar-candidatos-cadastro.js";

test("VOZ-CANDIDATOS: sem campo autorizado não consulta nenhuma porta", () => {
  const portas = new Proxy({}, { get() { throw new Error("porta não deveria ser consultada"); } });
  const listar = listarCandidatosCadastro(portas);
  for (const campos of [undefined, null, [], new Set(), new Set(["cor"])]) {
    assert.deepEqual(listar("modelo.equipamento", campos), []);
  }
  assert.deepEqual(listar("modelo.desconhecido", new Set(["nome"])), []);
});

test("VOZ-CANDIDATOS: rótulos usam só nome e id autorizados e mesa só entra na consulta", () => {
  const equipamentos = [
    { id: "mesa", nome: "Mesa principal", tipo: "mesa", ativo: true, cor: "Preta" },
    { id: "mic", nome: "Microfone", tipo: "microfone", ativo: true, fabricante: "Segredo" },
    { id: "antigo", nome: "Antigo", tipo: "microfone", ativo: false },
  ];
  const portas = {
    mesa: () => "mesa",
    equipamentos: {
      listarEquipamentos: ({ incluirInativos } = {}) => equipamentos.filter(({ ativo }) => incluirInativos || ativo),
      consultarEquipamento() { throw new Error("não deve ler atributos ou relações"); },
    },
  };
  const listar = listarCandidatosCadastro(portas);
  assert.deepEqual(listar("modelo.equipamento", new Set(["nome", "equipamento.ativo", "equipamento.modelo", "instalacao.mesa"])), [{ id: "mic", rotulo: "Microfone" }]);
  assert.deepEqual(listar("modelo.equipamento_consultavel", new Set(["nome", "equipamento.ativo", "equipamento.modelo"])), [
    { id: "mesa", rotulo: "Mesa principal" }, { id: "mic", rotulo: "Microfone" },
  ]);
  assert.deepEqual(listar("modelo.equipamento_consultavel", new Set(["id", "equipamento.ativo"])), [
    { id: "mesa", rotulo: "mesa" }, { id: "mic", rotulo: "mic" },
  ]);
  assert.deepEqual(listar("modelo.equipamento_mesa", new Set(["nome", "id", "equipamento.modelo", "equipamento.ativo", "equipamento.tipo"])), [
    { id: "mesa", rotulo: "Mesa principal mesa" },
  ]);
  assert.deepEqual(listar("modelo.equipamento_inativo", new Set(["id", "equipamento.ativo"])), [{ id: "antigo", rotulo: "antigo" }]);
});

test("VOZ-CANDIDATOS: etapas e pessoas também respeitam os campos autorizados", () => {
  const listar = listarCandidatosCadastro({
    pessoas: { listarPessoas: () => [{ id: "ana", nome: "Ana Silva", ativa: true }] },
    eventoAtual: () => "evento",
    etapas: () => [{ id: "som", nome: "Passagem de som" }],
  });
  assert.deepEqual(listar("modelo.pessoa", new Set(["id", "pessoa.ativa"])), [{ id: "ana", rotulo: "ana" }]);
  assert.deepEqual(listar("modelo.etapa_evento", new Set(["nome", "etapa.evento"])), [{ id: "som", rotulo: "Passagem de som" }]);
  assert.deepEqual(listar("modelo.etapa_evento", new Set(["id", "etapa.evento"])), [{ id: "som", rotulo: "som" }]);
});

test("VOZ-CANDIDATOS: sem permissão de filtro ou modelo não lê os cadastros", () => {
  const portas = new Proxy({}, { get() { throw new Error("filtro não autorizado não pode consultar"); } });
  const listar = listarCandidatosCadastro(portas);
  for (const [tipo, campos] of [
    ["modelo.pessoa", ["nome"]], ["modelo.pessoa_inativa", ["id"]],
    ["modelo.equipamento", ["nome", "equipamento.ativo", "equipamento.modelo"]],
    ["modelo.equipamento_mesa", ["nome", "equipamento.ativo", "equipamento.modelo"]],
    ["modelo.equipamento_consultavel", ["nome", "equipamento.ativo"]],
    ["modelo.evento", ["nome"]], ["modelo.etapa_evento", ["nome"]],
  ]) assert.deepEqual(listar(tipo, new Set(campos)), [], tipo);
});

test("VOZ-CANDIDATOS: nome legado derivado do modelo exige leitura do modelo", () => {
  let leituras = 0;
  const listar = listarCandidatosCadastro({ equipamentos: { listarEquipamentos() {
    leituras += 1;
    return [{ id: "legado", nome: "Modelo secreto", tipo: "microfone", ativo: true }];
  } } });
  assert.deepEqual(listar("modelo.equipamento_consultavel", new Set(["nome", "equipamento.ativo"])), []);
  assert.equal(leituras, 0);
  assert.deepEqual(listar("modelo.equipamento_consultavel",
    new Set(["nome", "equipamento.ativo", "equipamento.modelo"])), [{ id: "legado", rotulo: "Modelo secreto" }]);
});

test("VOZ-CANDIDATOS: cada filtro declarado impede leitura quando sua concessão falta", () => {
  const portas = new Proxy({}, { get() { throw new Error("filtro sem concessão consultou uma porta"); } });
  const listar = listarCandidatosCadastro(portas);
  for (const [tipo, filtros] of Object.entries(FILTROS_CANDIDATO)) {
    for (const ausente of filtros) {
      const permitidos = new Set(["nome", "equipamento.modelo", ...filtros].filter((campo) => campo !== ausente));
      assert.deepEqual(listar(tipo, permitidos), [], `${tipo}: ${ausente}`);
    }
  }
});

test("VOZ-PORTAS: consulta somente equipamentos ativos e projeta apenas código e nome autorizado", () => {
  const lidos = [];
  const listar = listarCandidatosCadastro({ equipamentos: {
    listarEquipamentos: () => [
      { id: "mesa-interno", nome: "Mesa principal", ativo: true },
      { id: "velho", nome: "Antigo", ativo: false },
    ],
    consultarEquipamento: (id) => {
      lidos.push(id);
      return { portas: [{ codigo: "AUX1", nome: "Segredo", funcaoAudio: "saida" }] };
    },
  } });
  assert.deepEqual(listar("modelo.porta_equipamento", new Set(FILTROS_CANDIDATO["modelo.porta_equipamento"])), [{
    id: "AUX1", escopo: "mesa-interno", rotulo: "AUX1 — Mesa principal",
    rotuloPorta: "AUX1", rotuloEquipamento: "Mesa principal",
  }]);
  assert.deepEqual(lidos, ["mesa-interno"]);
});
