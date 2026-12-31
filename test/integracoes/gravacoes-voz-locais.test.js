import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, readFile, rm, stat, symlink, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { VERSAO_GRAVACAO, VERSAO_REVISAO } from "../../src/dominio/analise/gravacao-voz.js";
import { criarArmazemGravacoes, motivoDaPasta } from "../../src/integracoes/gravacoes-voz-locais.js";

const DIA_MS = 24 * 60 * 60 * 1000;
const AGORA = Date.parse("2026-12-31T12:00:00.000Z");
const RECUSA = "pasta_gravacao_nao_local";
const limites = { prazoMs: 30 * DIA_MS, totalBytes: 10_000, livreBytes: 1000 };

const dados = (gravacao_id, extras = {}) => ({
  versao: VERSAO_GRAVACAO, gravacao_id, modo: "pedidos", situacao: "completa", iniciado_em: new Date(AGORA).toISOString(),
  pessoa_id: "pessoa-1", via: 1, pedidos: [{ pedido_id: "p1", desfecho: { estado: "concluido" } }], ...extras,
});
const revisao = (gravacao_id) => ({
  versao: VERSAO_REVISAO, gravacao_id, marcacoes: [{ marcacao: "certo", pedido_id: "p1", revisado_em: new Date(AGORA).toISOString() }],
});
const haDias = (dias) => ({ iniciado_em: new Date(AGORA - dias * DIA_MS).toISOString() });

async function temporaria(t) {
  const dir = await mkdtemp(join(tmpdir(), "soundcraft-gravacoes-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

async function preparar(t, opcoes = {}) {
  const pasta = join(await temporaria(t), "gravacoes");
  const novo = (extras) => criarArmazemGravacoes({ pasta, agora: () => AGORA, limites, espacoLivre: () => 1e9, ...opcoes, ...extras });
  return { pasta, armazem: novo(), novo };
}

const existe = (caminho) => stat(caminho).then(() => true, () => false);
const ligar = (alvo, caminho) => symlink(alvo, caminho, process.platform === "win32" ? "junction" : "dir");

test("GRAVACAO-LIMITES: grava, lê, revisa, lista e mede sem perder o áudio", async (t) => {
  const { pasta, armazem } = await preparar(t);
  assert.deepEqual(await armazem.listar(), { gravacoes: [], ilegiveis: [] });
  assert.deepEqual(await armazem.uso(), { audio: 0, conteudo: 0, livre: 1e9 });
  assert.equal(await armazem.ler("gravacao-01"), undefined);
  assert.equal(await existe(pasta), false);
  assert.deepEqual(await armazem.abrir(), { estado: "pronto" });

  await armazem.criar(dados("gravacao-01", haDias(1)));
  await armazem.criar(dados("gravacao-02", { pessoa_id: "pessoa-2" }));
  await assert.rejects(armazem.criar(dados("gravacao-01")), /gravacao_ja_existe/);
  const audio = await armazem.abrirAudio("gravacao-01", { taxa: 16_000 });
  const amostras = Buffer.alloc(3200, 7);
  const escritas = [audio.escrever(amostras), audio.escrever(amostras)];
  amostras.fill(0);
  await Promise.all(escritas);
  const fim = await audio.encerrar();
  assert.deepEqual(fim, { bytes: 6400, duracao_ms: 200 });
  assert.equal(await audio.encerrar(), fim);
  await assert.rejects(audio.escrever(amostras), /audio_encerrado/);

  await armazem.salvar(dados("gravacao-01", { ...haDias(1), duracao_ms: 200 }));
  await armazem.salvarRevisao("gravacao-01", revisao("gravacao-01"));
  const lida = await armazem.ler("gravacao-01");
  assert.equal(lida.dados.duracao_ms, 200);
  assert.equal(lida.revisao.marcacoes[0].marcacao, "certo");
  assert.deepEqual(lida.audio, { taxa: 16_000, bytes: 6400 });
  assert.equal(lida.pasta, join(pasta, "2026-12-30", "gravacao-01"));
  const wav = await readFile(join(lida.pasta, "audio.wav"));
  assert.equal(wav.readUInt32LE(4), 36 + 6400);
  assert.equal(wav.readUInt32LE(40), 6400);
  const { taxa, pcm } = await armazem.lerAudio("gravacao-01");
  assert.equal(taxa, 16_000);
  assert.deepEqual(pcm, Buffer.alloc(6400, 7));

  const ids = async (filtros) => (await armazem.listar(filtros)).gravacoes.map(({ dados: item }) => item.gravacao_id);
  assert.deepEqual(await ids(), ["gravacao-02", "gravacao-01"]);
  assert.deepEqual(await ids({ de: AGORA - DIA_MS, ate: AGORA - DIA_MS }), ["gravacao-01"]);
  assert.deepEqual(await ids({ pessoa: "pessoa-2" }), ["gravacao-02"]);
  const uso = await armazem.uso();
  assert.equal(uso.audio, 6444);
  assert.equal(uso.audio + uso.conteudo, (await armazem.listar()).gravacoes.reduce((soma, item) => soma + item.bytes, 0));
  assert.deepEqual((await readdir(lida.pasta)).sort(), ["audio.wav", "dados.json", "revisao.json"]);

  assert.equal(await armazem.paradaPedidaEm(), undefined);
  await armazem.pedirParada();
  assert.equal(await armazem.paradaPedidaEm(), AGORA);
});

test("GRAVACAO-LIMITES: o prazo apaga só o vencido, inclusive a ilegível pela data da pasta", async (t) => {
  const { pasta, armazem } = await preparar(t);
  await armazem.criar(dados("vencida-01", haDias(31)));
  await armazem.criar(dados("no-limite-1", haDias(30)));
  await armazem.criar(dados("recente-01", haDias(1)));
  const antiga = join(pasta, "2026-11-30", "ilegivel-1");
  const nova = join(pasta, "2026-12-30", "ilegivel-2");
  for (const caminho of [antiga, nova]) {
    await mkdir(caminho, { recursive: true });
    await writeFile(join(caminho, "dados.json"), "{quebrado");
  }
  await mkdir(join(pasta, "outra-coisa", "gravacao-99"), { recursive: true });

  assert.equal((await armazem.listar()).ilegiveis.length, 2);
  assert.equal(await armazem.expurgar(), 2);
  assert.equal(await armazem.ler("vencida-01"), undefined);
  assert.ok(await armazem.ler("no-limite-1"));
  assert.ok(await armazem.ler("recente-01"));
  assert.equal(await existe(antiga), false);
  assert.equal(await existe(nova), true);
  assert.equal(await existe(join(pasta, "outra-coisa", "gravacao-99")), true);
});

test("GRAVACAO-LIMITES: total e espaço livre recusam sem apagar nada antes do prazo", async (t) => {
  let disponivel = 5000;
  let consultas = 0;
  const { armazem, novo } = await preparar(t, { espacoLivre: () => { consultas += 1; return disponivel; } });
  assert.deepEqual(await armazem.abrir(), { estado: "pronto" });
  await armazem.criar(dados("gravacao-01"));
  const audio = await armazem.abrirAudio("gravacao-01", { taxa: 16_000 });
  assert.equal(await armazem.motivoDoEspaco(4000), undefined);
  assert.equal(await armazem.motivoDoEspaco(4001), "sem_espaco");
  await audio.escrever(Buffer.alloc(8000));
  disponivel = 1e9;
  assert.equal(await armazem.motivoDoEspaco(3000), "limite_gravacoes");
  await audio.escrever(Buffer.alloc(3000));
  assert.equal(await armazem.motivoDoEspaco(), "limite_gravacoes");
  await audio.encerrar();
  assert.deepEqual(await novo().abrir(), { estado: "recusado", motivo: "limite_gravacoes" });
  assert.ok(await armazem.ler("gravacao-01"));
  disponivel = 999;
  assert.deepEqual(await novo().abrir(), { estado: "recusado", motivo: "sem_espaco" });
  assert.ok(consultas > 0);
  assert.equal(await armazem.apagarAudio("gravacao-01"), true);
  disponivel = 1e9;
  assert.equal(await armazem.motivoDoEspaco(5000), undefined);
  const semDisco = novo({ espacoLivre: () => { throw new Error("sem_leitura"); } });
  assert.equal(await semDisco.motivoDoEspaco(), "sem_espaco");
  assert.equal((await semDisco.uso()).livre, null);
});

test("GRAVACAO-LIMITES: queda deixa áudio recuperável, fechado como incompleta só quando abandonado", async (t) => {
  const { pasta, armazem, novo } = await preparar(t);
  await armazem.criar(dados("gravacao-01", { situacao: "em_curso" }));
  const audio = await armazem.abrirAudio("gravacao-01", { taxa: 16_000 });
  await audio.escrever(Buffer.alloc(3201, 1));
  const dir = join(pasta, "2026-12-31", "gravacao-01");
  const datar = async (instante) => {
    for (const nome of await readdir(dir)) await utimes(join(dir, nome), new Date(instante), new Date(instante));
  };

  await datar(AGORA - 30_000);
  await novo().abrir();
  assert.equal((await armazem.ler("gravacao-01")).dados.situacao, "em_curso");

  // Encerra o descritor do processo "caído" e devolve ao cabeçalho o estado anterior à queda.
  await audio.encerrar();
  const wav = await readFile(join(dir, "audio.wav"));
  wav.writeUInt32LE(36, 4);
  wav.writeUInt32LE(0, 40);
  await writeFile(join(dir, "audio.wav"), Buffer.concat([wav, Buffer.from([9])]));
  await datar(AGORA - 61_000);
  assert.deepEqual(await novo().abrir(), { estado: "pronto" });

  const { dados: fechada, audio: faixa } = await armazem.ler("gravacao-01");
  assert.deepEqual([fechada.situacao, fechada.motivo, fechada.duracao_ms], ["incompleta", "interrompida", 100]);
  assert.equal(faixa.bytes, 3200);
  const corrigido = await readFile(join(dir, "audio.wav"));
  assert.equal(corrigido.length, 44 + 3200);
  assert.equal(corrigido.readUInt32LE(40), 3200);
});

test("GRAVACAO-LIMITES: apaga só o que o adapter escreveu e nunca recria gravação apagada", async (t) => {
  const { pasta, armazem } = await preparar(t);
  const fora = join(await temporaria(t), "fora");
  await mkdir(fora);
  await writeFile(join(fora, "dados.json"), "intocado");

  await armazem.criar(dados("gravacao-01"));
  await armazem.criar(dados("gravacao-02"));
  const dir = join(pasta, "2026-12-31", "gravacao-02");
  await writeFile(join(dir, "anotacao.txt"), "da pessoa");
  await ligar(fora, join(pasta, "2026-12-31", "gravacao-03"));

  assert.equal(await armazem.apagar("gravacao-02"), false);
  assert.deepEqual(await readdir(dir), ["anotacao.txt"]);
  assert.equal(await armazem.apagar("gravacao-03"), false);
  assert.equal(await armazem.apagarAudio("gravacao-03"), false);
  assert.equal(await armazem.ler("gravacao-03"), undefined);
  assert.equal(await readFile(join(fora, "dados.json"), "utf8"), "intocado");

  assert.equal(await armazem.apagar("gravacao-01"), true);
  assert.equal(await armazem.apagar("gravacao-01"), true);
  await assert.rejects(armazem.salvar(dados("gravacao-01")), /gravacao_nao_encontrada/);
  await assert.rejects(armazem.salvarRevisao("gravacao-01", revisao("gravacao-01")), /gravacao_nao_encontrada/);
  await assert.rejects(armazem.abrirAudio("gravacao-01", { taxa: 16_000 }), /gravacao_nao_encontrada/);
  assert.equal(await existe(join(pasta, "2026-12-31", "gravacao-01")), false);

  await armazem.criar(dados("sozinha-01", haDias(2)));
  assert.equal(await armazem.apagar("sozinha-01"), true);
  assert.equal(await existe(join(pasta, "2026-12-29")), false);
});

test("GRAVACAO-LOCAL: recusa repositório, rede e sincronização em caminhos Windows e posix", () => {
  const mesmo = (caminho) => caminho;
  const windows = (pasta, extras = {}) => motivoDaPasta(pasta, {
    plataforma: "win32", raizRepositorio: "C:\\repo", ambiente: { OneDriveCommercial: "D:\\Empresa" }, resolverReal: mesmo, ...extras,
  });
  assert.equal(windows("C:\\Users\\a\\AppData\\Local\\soundcraft-voz\\gravacoes"), undefined);
  assert.equal(windows("\\\\?\\C:\\dados\\gravacoes"), undefined);
  assert.equal(windows("C:\\repo-ao-lado"), undefined);
  for (const pasta of [
    "gravacoes", "\\gravacoes", "C:gravacoes", "\\\\servidor\\pasta", "//servidor/pasta", "\\\\?\\UNC\\servidor\\pasta",
    "C:\\repo", "c:\\REPO\\dados", "\\\\?\\C:\\repo\\dados", "d:\\empresa\\x", "C:\\Users\\a\\OneDrive - CBM\\x", "C:\\a\\dropbox\\x",
    "C:\\a\\Google Drive\\x", "C:\\a\\GoogleDrive", "G:\\Meu Drive\\x", "G:\\My Drive", "C:\\a\\iCloudDrive", "C:\\a\\iCloud Drive\\x",
  ]) assert.equal(windows(pasta), RECUSA, pasta);
  for (const destino of ["\\\\servidor\\pasta", "C:\\repo\\x", "D:\\Empresa\\x", "C:\\a\\OneDrive\\x"]) {
    assert.equal(windows("Z:\\gravacoes", { resolverReal: () => destino }), RECUSA, destino);
  }

  const posixo = (pasta) => motivoDaPasta(pasta, { plataforma: "linux", raizRepositorio: "/srv/repo", ambiente: {}, resolverReal: mesmo });
  assert.equal(posixo("/home/a/.local/share/soundcraft-voz/gravacoes"), undefined);
  for (const pasta of ["dados", "//servidor/pasta", "/srv/repo/dados", "/home/a/Dropbox/x"]) assert.equal(posixo(pasta), RECUSA, pasta);
});

test("GRAVACAO-LOCAL: link para pasta recusada não passa e a pasta recusada não é criada", async (t) => {
  const base = await temporaria(t);
  const repositorio = join(base, "repo");
  const nuvem = join(base, "OneDrive");
  await mkdir(repositorio);
  await mkdir(nuvem);
  const opcoes = { raizRepositorio: repositorio, ambiente: {} };
  assert.equal(motivoDaPasta(join(base, "livre", "gravacoes"), opcoes), undefined);
  for (const [nome, alvo] of [["para-repo", repositorio], ["para-nuvem", nuvem]]) {
    await ligar(alvo, join(base, nome));
    assert.equal(motivoDaPasta(join(base, nome, "gravacoes"), opcoes), RECUSA, nome);
  }
  await ligar(join(base, "sumiu"), join(base, "quebrado"));
  assert.equal(motivoDaPasta(join(base, "quebrado", "gravacoes"), opcoes), RECUSA);
  assert.equal(motivoDaPasta(fileURLToPath(new URL("../../dados", import.meta.url)), { ambiente: {} }), RECUSA);

  const pasta = join(base, "para-repo", "gravacoes");
  const armazem = criarArmazemGravacoes({ pasta, conferirPasta: (caminho) => motivoDaPasta(caminho, opcoes) });
  assert.deepEqual(await armazem.abrir(), { estado: "recusado", motivo: RECUSA });
  await assert.rejects(armazem.criar(dados("gravacao-01")), new RegExp(RECUSA));
  assert.deepEqual(await readdir(repositorio), []);
});

test("GRAVACAO-LOCAL: id que sai da pasta é recusado sem tocar o disco", async (t) => {
  const { pasta, armazem } = await preparar(t);
  await mkdir(join(pasta, "2026-12-31"), { recursive: true });
  const alvo = join(pasta, "dados.json");
  await writeFile(alvo, "intocado");
  for (const id of ["..", "../..", "..\\..\\x", "2026-12-31/../..", "a/b/c/d/e"]) {
    assert.equal(await armazem.apagar(id), false, id);
    assert.equal(await armazem.apagarAudio(id), false, id);
    assert.equal(await armazem.ler(id), undefined, id);
    assert.equal(await armazem.lerAudio(id), undefined, id);
    await assert.rejects(armazem.abrirAudio(id, { taxa: 16_000 }), /gravacao_nao_encontrada/);
    await assert.rejects(armazem.criar(dados(id)), /registro_invalido/);
    await assert.rejects(armazem.salvarRevisao(id, revisao(id)), /registro_invalido/);
  }
  assert.equal(await readFile(alvo, "utf8"), "intocado");
});
