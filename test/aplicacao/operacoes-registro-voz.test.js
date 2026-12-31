import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { VERSAO_GRAVACAO } from "../../src/dominio/analise/gravacao-voz.js";
import { criarArmazemGravacoes } from "../../src/integracoes/gravacoes-voz-locais.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { criarRegistroOperacional } from "../../src/dominio/analise/registro-operacional.js";

import { TERMINAL } from "../fixtures/terminal.js";

const DIA = 24 * 60 * 60 * 1000;
const haDias = (dias) => new Date(Date.now() - dias * DIA).toISOString();

async function preparar(t) {
  const dir = await mkdtemp(join(tmpdir(), "soundcraft-registro-voz-"));
  t.after(() => rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const banco = criarBancoJsonTeste(join(dir, "cadastro.json"));
  for (const [id, nome] of [["ana", "Ana Fictícia"], ["bia", "Bia Fictícia"]]) banco.pessoas.cadastrarPessoa({ id, nome });
  const historico = join(dir, "historico.jsonl");
  const armazem = criarArmazemGravacoes({ pasta: join(dir, "gravacoes"), conferirPasta: () => undefined });
  async function cli(...argumentos) {
    const opcoes = argumentos.at(-1)?.terminal !== undefined ? argumentos.pop() : {};
    let stdout = "";
    let stderr = "";
    const codigo = await executarCli([...argumentos, "--json"], { cadastros: banco, terminal: TERMINAL, ...opcoes,
      ambiente: { SOUNDCRAFT_REGISTRO: historico, SOUNDCRAFT_GRAVACOES: join(dir, "gravacoes") },
      stdout: { write: (parte) => { stdout += parte; } }, stderr: { write: (parte) => { stderr += parte; } } });
    return { codigo, stdout, stderr, resposta: stdout ? JSON.parse(stdout) : undefined };
  }
  async function gravar(id, { pessoa = "ana", dias = 0, situacao = "completa", audio = true } = {}) {
    await armazem.abrir();
    const dados = { versao: VERSAO_GRAVACAO, gravacao_id: id, modo: audio ? "pedidos" : "texto", situacao: "em_curso",
      iniciado_em: haDias(dias), pessoa_id: pessoa, via: 1,
      pedidos: [{ pedido_id: `p-${id}`, desfecho: { estado: "aplicado" }, frase: { transcricao: "segredo falado", texto: "falado" },
        contexto: { plano: [] } }] };
    await armazem.criar(dados);
    if (audio) {
      const arquivo = await armazem.abrirAudio(id, { taxa: 16_000 });
      await arquivo.escrever(Buffer.alloc(3200, 1));
      await arquivo.encerrar();
    }
    if (situacao !== "em_curso") await armazem.salvar({ ...dados, situacao });
    return id;
  }
  const linha = (id, { pessoa = "ana", dias = 0, tipo = "comando_voz", ...extras } = {}) => JSON.stringify(criarRegistroOperacional({ tipo,
    pedido_id: id, iniciado_em: haDias(dias), evento_id: "culto", pessoa_id: pessoa, via: 1, tipo_pedido: "som", etapa_final: "execucao",
    resultado: "aplicado", tempos_ms: { total: 1 }, sinal: {}, acoes: [], chamadas: [], ...extras }));
  const ids = async () => (await armazem.listar()).gravacoes.map(({ dados }) => dados.gravacao_id).sort();
  return { dir, banco, historico, armazem, cli, gravar, linha, ids };
}

test("REGISTRO-ESCOLHAS: a CLI consulta e salva as escolhas, e revisão velha não grava", async (t) => {
  const c = await preparar(t);
  const { resposta } = await c.cli("registro", "escolhas", "consultar");
  assert.deepEqual(resposta.escolhas, { revisao: 0, resultado: true, frase: false, contexto: false, acompanhar: true });
  const salva = await c.cli("registro", "escolhas", "definir", "--revisao", "0", "--frase", "true");
  assert.deepEqual([salva.codigo, salva.resposta.escolhas.frase, salva.resposta.escolhas.revisao], [0, true, 1], salva.stderr);
  const velha = await c.cli("registro", "escolhas", "definir", "--revisao", "0", "--contexto", "true");
  assert.notEqual(velha.codigo, 0);
  assert.deepEqual([c.banco.registroVoz.consultar().contexto, c.banco.registroVoz.consultar().revisao], [false, 1]);
  assert.equal(existsSync(join(c.dir, "gravacoes")), false);
});

test("REGISTRO-ESCOLHAS: só o terminal local consulta, limpa ou consente", async (t) => {
  const c = await preparar(t);
  await c.gravar("gravacao-a");
  const outro = { terminal: { ator: "terminal-local" } };
  for (const argumentos of [["registro", "escolhas", "consultar"], ["voz", "gravacoes", "listar"],
    ["registro", "limpar", "--tipo", "tudo", "--pessoa", "ana"],
    ["voz", "gravacoes", "consentir", "--pessoa", "ana", "--modos", "texto", "--maior-de-idade", "true"]]) {
    const { codigo, stdout } = await c.cli(...argumentos, { ...outro });
    assert.deepEqual([codigo === 0, stdout], [false, ""], argumentos.join(" "));
  }
  assert.deepEqual([c.banco.registroVoz.consentimentos(), await c.ids()], [[], ["gravacao-a"]]);
});

test("REGISTRO-LIMPEZA: a prévia não apaga, o código apaga só o período, a pessoa e o tipo, e o resto fica idêntico", async (t) => {
  const c = await preparar(t);
  const ficam = [c.linha("novo"), c.linha("da-bia", { pessoa: "bia", dias: 20 })];
  await writeFile(c.historico, `${[c.linha("velho", { dias: 20 }), ...ficam].join("\n")}\n`);
  await c.gravar("gravacao-velha", { dias: 20 });
  await c.gravar("gravacao-nova");
  await c.gravar("gravacao-bia", { pessoa: "bia", dias: 20 });
  const filtro = ["registro", "limpar", "--tipo", "tudo", "--ate", haDias(7), "--pessoa", "ana"];
  const antes = await readFile(c.historico, "utf8");
  const { resposta: previa, stderr } = await c.cli(...filtro);
  assert.deepEqual([previa?.estado, previa?.registros, previa?.gravacoes], ["previa", 1, 1], stderr);
  assert.deepEqual([await readFile(c.historico, "utf8"), (await c.ids()).length], [antes, 3]);
  const errada = await c.cli(...filtro, "--confirmar", "00000000");
  assert.deepEqual([errada.codigo, await readFile(c.historico, "utf8"), (await c.ids()).length], [1, antes, 3]);
  const feita = await c.cli(...filtro, "--confirmar", previa.codigo);
  assert.deepEqual([feita.codigo, feita.resposta.registros, feita.resposta.gravacoes], [0, 1, 1]);
  assert.equal(await readFile(c.historico, "utf8"), `${ficam.join("\n")}\n`);
  assert.deepEqual(await c.ids(), ["gravacao-bia", "gravacao-nova"]);
  const comIlegivel = `${ficam[1]}\nlinha ilegível\n`;
  await writeFile(c.historico, comIlegivel);
  const recusada = await c.cli("registro", "limpar", "--tipo", "tudo", "--pessoa", "bia");
  assert.match(recusada.stdout + recusada.stderr, /falha_registro/);
  assert.deepEqual([await readFile(c.historico, "utf8"), (await c.ids()).length], [comIlegivel, 2]);
});

test("REGISTRO-LIMPEZA: o que mudou depois da prévia, a falta de filtro e a gravação em curso não apagam", async (t) => {
  const c = await preparar(t);
  await writeFile(c.historico, "");
  const semFiltro = await c.cli("registro", "limpar", "--tipo", "tudo");
  assert.match(semFiltro.stdout + semFiltro.stderr, /filtro_obrigatorio/);
  await c.gravar("gravacao-a");
  const filtro = ["registro", "limpar", "--tipo", "audio", "--pessoa", "ana"];
  const { resposta: previa } = await c.cli(...filtro);
  await c.gravar("gravacao-b");
  const vencida = await c.cli(...filtro, "--confirmar", previa.codigo);
  assert.match(vencida.stdout + vencida.stderr, /previa_vencida/);
  assert.deepEqual(await c.ids(), ["gravacao-a", "gravacao-b"]);
  await c.gravar("gravacao-c", { situacao: "em_curso" });
  const nova = (await c.cli(...filtro)).resposta;
  assert.deepEqual([nova.gravacoes, nova.em_uso], [2, ["gravacao-c"]]);
  await c.cli(...filtro, "--confirmar", nova.codigo);
  assert.deepEqual((await c.armazem.listar()).gravacoes.map(({ dados, audio }) => [dados.gravacao_id, audio !== null]).sort(),
    [["gravacao-a", false], ["gravacao-b", false], ["gravacao-c", true]]);
});

test("REGISTRO-LIMPEZA: apagar a frase tira também o complemento da revisão e mantém o áudio", async (t) => {
  const c = await preparar(t);
  await writeFile(c.historico, "");
  await c.gravar("gravacao-a");
  const revisada = await c.cli("voz", "gravacoes", "revisar", "--gravacao", "gravacao-a", "--marcacao", "ouviu_errado", "--complemento", "segredo certo");
  assert.equal(revisada.codigo, 0, revisada.stderr);
  const filtro = ["registro", "limpar", "--tipo", "frase", "--gravacao", "gravacao-a"];
  await c.cli(...filtro, "--confirmar", (await c.cli(...filtro)).resposta.codigo);
  const { dados, revisao, audio } = await c.armazem.ler("gravacao-a");
  assert.doesNotMatch(JSON.stringify([dados, revisao]), /segredo|falado/);
  assert.deepEqual([revisao.marcacoes[0].marcacao, audio !== null, dados.pedidos[0].contexto !== undefined], ["ouviu_errado", true, true]);
});

test("GRAVACAO-CONSENTIMENTO: exige maior de idade e pessoa ativa, e revogar apaga só as gravações dela", async (t) => {
  const c = await preparar(t);
  const consentir = (pessoa, maior) => c.cli("voz", "gravacoes", "consentir", "--pessoa", pessoa, "--modos", "texto,pedidos", "--maior-de-idade", maior);
  assert.notEqual((await consentir("ana", "false")).codigo, 0);
  assert.notEqual((await consentir("ninguem", "true")).codigo, 0);
  assert.deepEqual(c.banco.registroVoz.consentimentos(), []);
  const feito = await consentir("ana", "true");
  assert.equal(feito.codigo, 0, feito.stderr);
  assert.deepEqual([c.banco.registroVoz.situacao("ana", "pedidos"), c.banco.registroVoz.situacao("ana", "sessao")], ["permitido", "suspenso"]);
  await c.gravar("gravacao-ana");
  await c.gravar("gravacao-bia", { pessoa: "bia" });
  const revogado = await c.cli("voz", "gravacoes", "revogar", "--pessoa", "ana");
  assert.deepEqual([revogado.codigo, revogado.resposta.apagadas, await c.ids()], [0, 1, ["gravacao-bia"]]);
  assert.equal(c.banco.registroVoz.situacao("ana", "pedidos"), "revogado");
});

test("GRAVACAO-REVISAO: a CLI mostra a pasta e o desfecho sem a frase, e o caso promovido não substitui arquivo", async (t) => {
  const c = await preparar(t);
  await c.gravar("gravacao-a");
  const mostrada = await c.cli("voz", "gravacoes", "mostrar", "--gravacao", "gravacao-a");
  assert.equal(mostrada.codigo, 0, mostrada.stderr);
  assert.doesNotMatch(mostrada.stdout, /segredo|falado/);
  assert.ok(existsSync(join(mostrada.resposta.gravacao.pasta, "audio.wav")));
  const sem = await c.cli("voz", "gravacoes", "promover", "--gravacao", "gravacao-a");
  assert.notEqual(sem.codigo, 0);
  const destino = join(c.dir, "caso.json");
  await writeFile(destino, "meu");
  await c.cli("voz", "gravacoes", "revisar", "--gravacao", "gravacao-a", "--marcacao", "certo");
  const existente = await c.cli("voz", "gravacoes", "promover", "--gravacao", "gravacao-a", "--arquivo", destino);
  assert.notEqual(existente.codigo, 0);
  assert.equal(await readFile(destino, "utf8"), "meu");
});

test("GRAVACAO-TEXTO: a consulta dos comandos diz quando a gravação citada não está mais lá", async (t) => {
  const c = await preparar(t);
  await c.gravar("gravacao-a");
  const linhas = [c.linha("com", { gravacao_id: "gravacao-a" }), c.linha("sem", { gravacao_id: "gravacao-z" }), c.linha("nenhuma")];
  await writeFile(c.historico, `${linhas.join("\n")}\n`);
  const { resposta, stderr } = await c.cli("registro", "comandos", "consultar", "--evento", "culto");
  assert.deepEqual(resposta?.registros.map(({ pedido_id, gravacao }) => [pedido_id, gravacao]).sort(),
    [["com", undefined], ["nenhuma", undefined], ["sem", "ausente"]], stderr);
});

test("REGISTRO-LIMPEZA: o complemento sem transcrição sai com a frase, e limpar tira as vencidas", async (t) => {
  const c = await preparar(t);
  await writeFile(c.historico, "");
  await c.gravar("gravacao-a");
  await c.gravar("gravacao-vencida", { pessoa: "bia", dias: 31 });
  const filtro = ["registro", "limpar", "--tipo", "frase", "--gravacao", "gravacao-a"];
  await c.cli(...filtro, "--confirmar", (await c.cli(...filtro)).resposta.codigo);
  assert.deepEqual(await c.ids(), ["gravacao-a"]);
  await c.cli("voz", "gravacoes", "revisar", "--gravacao", "gravacao-a", "--marcacao", "ouviu_errado", "--complemento", "segredo certo");
  const { resposta: previa } = await c.cli(...filtro);
  assert.equal(previa.gravacoes, 1);
  await c.cli(...filtro, "--confirmar", previa.codigo);
  assert.doesNotMatch(JSON.stringify(await c.armazem.ler("gravacao-a")), /segredo/);
});
