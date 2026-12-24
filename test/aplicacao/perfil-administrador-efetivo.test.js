/** ACL-ADMINISTRADOR-EFETIVO: nenhuma operação do catálogo dá ou retira o perfil sem a permissão. */
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { criarCatalogoGestaoCadastros } from "../../src/aplicacao/operacoes/catalogo-gestao-cadastros.js";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { TERMINAL } from "../fixtures/terminal.js";

const PADRAO = "evento-padrao";
const PASSAGEM = "passagem-de-som";
const registros = criarCatalogoGestaoCadastros();
const sim = () => true;

async function preparar(t) {
  const pasta = await mkdtemp(join(tmpdir(), "soundcraft-adm-efetivo-"));
  t.after(() => rm(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = join(pasta, "cadastro.json");
  const banco = criarBancoJsonTeste(arquivo);
  for (const id of ["dirigente", "musico", "cantor", "tocador", "administrador"]) {
    banco.pessoas.cadastrarPapel({ id, codigo: id, nome: id });
  }
  for (const id of ["dora", "ana", "zeca"]) banco.pessoas.cadastrarPessoa({ id, nome: id });
  return { banco, arquivo };
}

function participar(banco, evento, pessoa, ...papeis) {
  banco.eventos.adicionarParticipante(evento, { id: `${evento}-${pessoa}`, pessoa, papeis });
}

function evento(banco, id = "ev") {
  banco.eventos.criarEvento({ id, nome: id });
  participar(banco, id, "dora", "dirigente");
}

function naEtapa(banco, idEvento, acao, dados) {
  const { encarnacao, contador } = banco.eventos.consultarEventoComRevisao(idEvento)?.revisao ?? {};
  return { evento: idEvento, id: PASSAGEM, ...dados, encarnacao, revisao: contador, acao };
}

function indicar(banco, idEvento, dados) {
  const { acao, ...pedido } = naEtapa(banco, idEvento, "definir_perfil", dados);
  const resposta = banco.etapas.executar(acao, pedido, sim, { podeAtribuirAdministrador: sim });
  assert.equal(resposta.estado, "alterada", JSON.stringify(resposta));
}

/** O evento padrão só tem revisão depois de gravar algo. */
function abrirPadrao(banco) {
  participar(banco, PADRAO, "dora", "dirigente");
}

async function executar(banco, id, valores, contexto) {
  let publicado;
  const codigo = await registros.find((registro) => registro.id === id)
    .executar(valores, { cadastros: banco, ...contexto, publicar: (resultado) => { publicado = resultado; } });
  return { codigo, ...publicado };
}

const semPermissao = { permitirCadastro: sim, podeAtribuirAdministrador: () => false };
const comPermissao = { permitirCadastro: sim, podeAtribuirAdministrador: sim };

const CANTOR_ADMINISTRA = { papel: "cantor", perfil: "administrador" };
const comMapa = (banco) => { evento(banco); indicar(banco, "ev", CANTOR_ADMINISTRA); };
const anaPorIndicacao = (banco) => {
  evento(banco);
  participar(banco, "ev", "ana", "musico");
  indicar(banco, "ev", { pessoa: "ana", perfil: "administrador" });
};
const anaRestrita = (banco) => {
  banco.pessoas.associarOpcaoPapel("ana", "administrador");
  participar(banco, PADRAO, "ana", "musico");
  indicar(banco, PADRAO, { pessoa: "ana", perfil: "musico" });
};

const CASOS = [
  ["A: participante com o papel indicado", comMapa,
    () => ["evento_adicionar_participante", { id: "ev", pessoa: "zeca", papel: "cantor" }]],
  ["A: definir papéis", (banco) => { comMapa(banco); participar(banco, "ev", "zeca", "musico"); },
    () => ["evento_definir_papeis", { evento: "ev", pessoa: "zeca", papeis: ["cantor"] }]],
  ["A: lote", (banco) => { comMapa(banco); banco.pessoas.associarOpcaoPapel("zeca", "cantor"); },
    () => ["evento_vincular_pessoas", { id: "ev", adicionar: ["zeca"], "papel-habitual": true }]],
  ["A: papel habitual no evento padrão", (banco) => { abrirPadrao(banco); indicar(banco, PADRAO, CANTOR_ADMINISTRA); },
    () => ["pessoa_associar_papel", { id: "zeca", papel: "cantor" }]],
  ["B: remover o participante", anaPorIndicacao,
    () => ["evento_remover_participante", { id: "ev", pessoa: "ana" }]],
  ["B: remover em lote", anaPorIndicacao,
    () => ["evento_vincular_pessoas", { id: "ev", remover: ["ana"] }]],
  ["C: remover devolve o perfil habitual", anaRestrita,
    () => ["evento_remover_participante", { id: PADRAO, pessoa: "ana" }]],
  ["D: indicar outro perfil para quem administra pelo papel",
    (banco) => { comMapa(banco); participar(banco, "ev", "zeca", "cantor"); },
    (banco) => {
      const { acao, ...pedido } = naEtapa(banco, "ev", "evento_etapa_definir_perfil",
        { pessoa: "zeca", perfil: "musico" });
      return [acao, pedido];
    }],
  ["D: retirar a restrição de quem administra pelo papel", (banco) => {
    comMapa(banco);
    participar(banco, "ev", "zeca", "cantor");
    indicar(banco, "ev", { pessoa: "zeca", perfil: "musico" });
  }, (banco) => {
    const { acao, ...pedido } = naEtapa(banco, "ev", "evento_etapa_remover_perfil", { pessoa: "zeca" });
    return [acao, pedido];
  }],
];

for (const [nome, montar, pedido] of CASOS) {
  test(`ACL-ADMINISTRADOR-EFETIVO ${nome}`, async (t) => {
    const { banco, arquivo } = await preparar(t);
    montar(banco);
    const antes = await readFile(arquivo);
    const recusado = await executar(banco, ...pedido(banco), semPermissao);
    assert.deepEqual([recusado.codigo, recusado.estado, recusado.motivo, recusado.permissao],
      [1, "recusado", "acesso_negado", "atribuir_perfil_administrador"], JSON.stringify(recusado));
    assert.ok(antes.equals(await readFile(arquivo)), "a recusa não grava");

    const permitido = await executar(banco, ...pedido(banco), comPermissao);
    assert.equal(permitido.codigo, 0, JSON.stringify(permitido));
    assert.ok(!antes.equals(await readFile(arquivo)));

    const local = await preparar(t);
    montar(local.banco);
    const gravado = await executar(local.banco, ...pedido(local.banco), { terminal: TERMINAL });
    assert.equal(gravado.codigo, 0, JSON.stringify(gravado));
  });
}

test("ACL-ADMINISTRADOR-EFETIVO o que não mexe no perfil passa sem a permissão", async (t) => {
  const { banco } = await preparar(t);
  comMapa(banco);
  participar(banco, "ev", "ana", "administrador");
  const revisao = () => banco.eventos.consultarEventoComRevisao("ev").revisao;
  for (const [operacao, valores] of [
    ["evento_adicionar_participante", { id: "ev", pessoa: "zeca", papel: "musico" }],
    ["evento_definir_papeis", { evento: "ev", pessoa: "zeca", papeis: ["tocador"] }],
    ["evento_etapa_criar", { evento: "ev", id: "ensaio", nome: "Ensaio" }],
    ["evento_remover_participante", { id: "ev", pessoa: "zeca" }],
    ["pessoa_inativar", { id: "zeca" }],
    ["evento_criar", { id: "outro", nome: "Outro" }],
  ]) {
    const { encarnacao, contador } = revisao();
    const etapa = operacao === "evento_etapa_criar" ? { encarnacao, revisao: contador } : {};
    const resposta = await executar(banco, operacao, { ...valores, ...etapa }, semPermissao);
    assert.equal(resposta.codigo, 0, `${operacao}: ${JSON.stringify(resposta)}`);
  }
});
