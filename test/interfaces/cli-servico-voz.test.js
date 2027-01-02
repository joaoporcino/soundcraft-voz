import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { criarBancoLocalSQLite } from "../../src/integracoes/banco-local-sqlite.js";
import { executarCli, criarFachadaPiloto } from "../../src/interfaces/cli-leitura.js";
import { abrirBancoJsonTeste, criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { TERMINAL } from "../fixtures/terminal.js";

function preparar(t) {
  const pasta = mkdtempSync("cli-servico-");
  t.after(() => rmSync(pasta, { recursive: true, force: true }));
  const arquivo = join(pasta, "cadastro.json");
  const banco = criarBancoJsonTeste(arquivo);
  const ambiente = { get TYPESAFE_API_KEY() { throw new Error("leitura da chave"); } };
  async function rodar(args, terminal = TERMINAL, cadastros = banco) {
    let saida = "";
    const escrever = { write: (parte) => { saida += parte; } };
    const codigo = await executarCli([...args, "--json"], {
      ambiente, cadastros, terminal, stdout: escrever, stderr: { write() {} },
    });
    return { codigo, resposta: saida && JSON.parse(saida) };
  }
  return { pasta, arquivo, banco, rodar, ambiente };
}

test("a CLI consulta a instalação, define e limpa o serviço de voz e recusa quem não administra", async (t) => {
  const { pasta, arquivo, banco, rodar: executar, ambiente } = preparar(t);
  const rodar = (args, ...opcoes) => executar(["instalacao", ...args], ...opcoes);
  const definir = ["servico-voz", "definir", "--revisao", "0", "--python", "python-ficticio",
    "--confianca-minima", "0.3", "--maximo-acoes", "4", "--passo", "1"];
  const consultar = ["servico-voz", "consultar"];
  const conjunto = ["configuracoes", "consultar"];
  const antes = readFileSync(arquivo, "utf8");
  const chamadas = [];
  const vigiar = (porta, metodo) => (...args) => {
    chamadas.push(metodo);
    return porta[metodo](...args);
  };
  const cadastros = {
    ...banco,
    servicoVoz: { consultar: vigiar(banco.servicoVoz, "consultar"), definir: vigiar(banco.servicoVoz, "definir") },
    calendario: { ...banco.calendario, iniciarPedido: vigiar(banco.calendario, "iniciarPedido"),
      consultarLimite: vigiar(banco.calendario, "consultarLimite") },
    palavraDeAviso: { consultar: vigiar(banco.palavraDeAviso, "consultar") },
    equipamentos: { ...banco.equipamentos, listarEquipamentos: vigiar(banco.equipamentos, "listarEquipamentos") },
    conexaoMesa: { ...banco.conexaoMesa, consultar: vigiar(banco.conexaoMesa, "consultar") },
    relacoesCadastro: { ler: vigiar(banco.relacoesCadastro, "ler") },
  };
  for (const args of [definir, consultar, conjunto]) {
    assert.equal((await rodar(args, {}, cadastros)).codigo, 1);
    assert.deepEqual(chamadas, []);
    assert.equal(readFileSync(arquivo, "utf8"), antes);
  }
  const sqlite = criarBancoLocalSQLite(join(pasta, "experimental.sqlite"), { criar: true });
  try {
    for (const args of [definir, consultar, conjunto]) {
      const { codigo, resposta } = await rodar(args, TERMINAL, sqlite);
      assert.equal(codigo, 1);
      assert.equal(resposta.motivo, "armazenamento_sem_suporte");
    }
  } finally {
    sqlite.fechar();
  }
  for (const args of [["--passo", "101"], ["--limiar-sim", "0.4", "--limiar-nao", "0.4"], ["--limpar", "adapter"]]) {
    assert.notEqual((await rodar(["servico-voz", "definir", "--revisao", "0", ...args])).codigo, 0);
    assert.equal(readFileSync(arquivo, "utf8"), antes);
  }
  assert.equal((await rodar(definir)).codigo, 0);
  const { servico } = (await rodar(consultar)).resposta;
  assert.deepEqual(servico.faltam, { escutar: ["modelo"], cadastrar: ["modelo", "limiarSim", "limiarNao"] });
  assert.equal(servico.credencialJev, "presente");
  assert.equal(servico.interpretacao.maximoAcoes, 4);
  assert.deepEqual(servico.efetiva, {
    transcricao: servico.transcricao, interpretacao: { adapter: "jev", confiancaMinima: 0.3, passo: 1 },
  });
  assert.equal((await rodar(definir)).resposta.motivo, "conflito_revisao");
  const { configuracoes } = (await rodar(conjunto)).resposta;
  assert.deepEqual(configuracoes.servico, servico);
  assert.equal(configuracoes.aviso.palavra, "mesa de som");
  assert.equal(configuracoes.limite.revisao, 0);
  assert.equal(configuracoes.conexoes[0].mesa, "mesa-topologia");
  assert.equal(configuracoes.conexoes[0].rotulo, "Mesa base");
  ambiente.SOUNDCRAFT_PARAKEET_MODELO = "modelo-efetivo";
  ambiente.SOUNDCRAFT_VOZ_NOUL_SIM = "0.1";
  ambiente.SOUNDCRAFT_VOZ_NOUL_NAO = "0.2";
  const efetiva = (await rodar(consultar)).resposta.servico;
  assert.equal(efetiva.efetiva.transcricao.modelo, "modelo-efetivo");
  assert.equal(efetiva.transcricao.modelo, undefined);
  assert.deepEqual(efetiva.faltam, { escutar: [], cadastrar: [] });
  assert.deepEqual(efetiva.invalidos, ["limiarSim", "limiarNao"]);
  assert.deepEqual((await rodar(conjunto)).resposta.configuracoes.servico, efetiva);
  const limpar = ["servico-voz", "definir", "--revisao", "1", "--limpar", "python,confianca-minima"];
  assert.equal((await rodar(limpar)).codigo, 0);
  assert.deepEqual(banco.servicoVoz.consultar().interpretacao, { adapter: "jev", maximoAcoes: 4, passo: 1 });
  assert.equal(banco.servicoVoz.consultar().transcricao.python, undefined);
  assert.doesNotMatch(readFileSync(arquivo, "utf8"), /credencialJev|TYPESAFE_API_KEY/);
  assert.equal(criarFachadaPiloto().listar("harness").some(({ id }) => id.startsWith("instalacao_servico_voz")), false);
});

test("LIMITES-VOZ: a CLI define e limpa os limites, com a exceção por auxiliar, e recusa o texto inválido", async (t) => {
  const { banco, rodar } = preparar(t);
  const definir = (revisao, ...args) => rodar(["instalacao", "servico-voz", "definir", "--revisao", String(revisao), ...args]);
  assert.equal((await definir(0, "--nivel-master", "75", "--excecoes-auxiliares", "3=80/15, 5=60", "--duracao-maxima-s", "90")).codigo, 0);
  assert.deepEqual(banco.servicoVoz.consultar().limites,
    { nivelMaster: 75, excecoesAuxiliares: "3=80/15, 5=60", duracaoMaximaS: 90 });
  assert.notEqual((await definir(1, "--excecoes-auxiliares", "aux3=80")).codigo, 0);
  assert.equal((await definir(1, "--limpar", "excecoes-auxiliares")).codigo, 0);
  assert.deepEqual(banco.servicoVoz.consultar().limites, { nivelMaster: 75, duracaoMaximaS: 90 });
});

test("a ACL recusa as três operações da instalação e o cadastro reabre com uma concessão antiga", async (t) => {
  const { arquivo, banco, rodar } = preparar(t);
  banco.pessoas.cadastrarPapel({ id: "dirigente", codigo: "d", nome: "Dirigente" });
  const permissoes = ["gestao_instalacao_configuracoes_consultar", "gestao_instalacao_servico_voz_consultar",
    "gestao_instalacao_servico_voz_definir"];
  const antes = readFileSync(arquivo, "utf8");
  for (const permissao of permissoes) {
    const { codigo } = await rodar(["acl", "conceder", "--papel", "dirigente", "--permissao", permissao,
      "--alcance", "qualquer", "--revisao", "0"]);
    assert.equal(codigo, 2, permissao);
    assert.equal(readFileSync(arquivo, "utf8"), antes);
  }
  const antiga = { papel: "dirigente", permissao: permissoes[0], contexto: "todos-os-eventos", escopo: { alcance: "qualquer" } };
  banco.acesso.concederLote([antiga]);
  const reaberto = abrirBancoJsonTeste(arquivo);
  const { resposta } = await rodar(["acl", "consultar", "--papel", "dirigente"], TERMINAL, reaberto);
  assert.ok(resposta.regras.some(({ permissao }) => permissao === antiga.permissao));
  const lista = await rodar(["acl", "permissoes"], TERMINAL, reaberto);
  assert.equal(lista.resposta.permissoes.some(({ permissao }) => permissoes.includes(permissao)), false);
});
