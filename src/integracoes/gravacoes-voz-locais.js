/**
 * Pasta local das gravações de voz: recusa de pasta não local, escrita atômica, áudio WAV, prazo e limites.
 * Contrato: docs/especificacoes/aplicacao/avaliacao-comandos-voz.md#onde-fica.
 */
import { randomUUID } from "node:crypto";
import { lstatSync, realpathSync } from "node:fs";
import { lstat, mkdir, open, readdir, readFile, rename, rmdir, statfs, unlink } from "node:fs/promises";
import { dirname, join, posix, win32 } from "node:path";
import { setTimeout as aguardar } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { idGravacaoValido, LIMITES_GRAVACAO, lerGravacao, lerRevisao } from "../dominio/analise/gravacao-voz.js";

const RECUSA = "pasta_gravacao_nao_local";
const RAIZ = fileURLToPath(new URL("../../", import.meta.url));
const SINCRONIZADA = /^(onedrive|dropbox|google ?drive|meu drive|my drive|icloud ?drive)/i;
const NUVENS = ["OneDrive", "OneDriveCommercial", "OneDriveConsumer"];
const DIA = /^\d{4}-\d{2}-\d{2}$/;
const TEMPORARIO = /^(dados|revisao)\.json\.[0-9a-f-]{36}\.tmp$/;
const DIA_MS = 24 * 60 * 60 * 1000;
const ABANDONO_MS = 60_000;
const CABECALHO = 44;

export function motivoDaPasta(pasta, {
  ambiente = process.env, raizRepositorio = RAIZ, plataforma = process.platform, resolverReal = realpathSync.native,
} = {}) {
  const caminhos = plataforma === "win32" ? win32 : posix;
  const simples = (caminho) => (plataforma === "win32"
    ? caminho.replace(/^[\\/]{2}\?[\\/]UNC[\\/]/i, "\\\\").replace(/^[\\/]{2}\?[\\/](?=[a-z]:)/i, "")
    : caminho);
  const deRede = (caminho) => /^[\\/]{2}/.test(caminho);
  const absoluto = (caminho) => (plataforma === "win32" ? /^[a-z]:[\\/]/i.test(caminho) : caminho.startsWith("/"));
  const comparavel = (caminho) => (plataforma === "win32" ? caminho.toLowerCase() : caminho);
  const dentro = (pai, filho) => {
    const relativo = caminhos.relative(comparavel(pai), comparavel(filho));
    return relativo !== ".." && !relativo.startsWith(".." + caminhos.sep) && !caminhos.isAbsolute(relativo);
  };
  /** Caminho real pelo ancestral existente mais próximo; junções e links contam. */
  const real = (caminho) => {
    const resto = [];
    for (let atual = caminho; ;) {
      try {
        return caminhos.join(simples(resolverReal(atual)), ...resto);
      } catch (erro) {
        if (erro.code !== "ENOENT" && erro.code !== "ENOTDIR") throw erro;
        // Link sem destino: não dá para saber aonde a escrita iria.
        if (lstatSync(atual, { throwIfNoEntry: false })?.isSymbolicLink()) throw erro;
      }
      const acima = caminhos.dirname(atual);
      if (acima === atual) return caminho;
      resto.unshift(caminhos.basename(atual));
      atual = acima;
    }
  };

  if (typeof pasta !== "string" || deRede(simples(pasta)) || !absoluto(simples(pasta))) return RECUSA;
  try {
    const pedida = caminhos.normalize(simples(pasta));
    const proibidas = [raizRepositorio, ...NUVENS.map((nome) => ambiente[nome])]
      .filter((item) => item && absoluto(simples(item)))
      .flatMap((item) => [caminhos.normalize(simples(item)), real(caminhos.normalize(simples(item)))]);
    const recusada = [pedida, real(pedida)].some((caminho) => deRede(caminho)
      || caminho.split(/[\\/]/).some((segmento) => SINCRONIZADA.test(segmento))
      || proibidas.some((pai) => dentro(pai, caminho)));
    return recusada ? RECUSA : undefined;
  } catch {
    return RECUSA;
  }
}

const ausente = (erro) => {
  if (erro.code !== "ENOENT" && erro.code !== "ENOTDIR") throw erro;
};
const informacao = (caminho) => lstat(caminho).catch(ausente);
const entradas = async (caminho) => (await readdir(caminho).catch(ausente)) ?? [];
const tamanho = async (caminho) => {
  const info = await informacao(caminho);
  return info?.isFile() ? info.size : 0;
};

async function espacoDoDisco(pasta) {
  try {
    const { bavail, bsize } = await statfs(pasta);
    return bavail * bsize;
  } catch (erro) {
    if (erro.code !== "ENOENT" || dirname(pasta) === pasta) throw erro;
    return espacoDoDisco(dirname(pasta));
  }
}

function cabecalhoWav(taxa, bytes) {
  const cabecalho = Buffer.alloc(CABECALHO);
  cabecalho.write("RIFF", 0, "ascii");
  cabecalho.writeUInt32LE(36 + bytes, 4);
  cabecalho.write("WAVEfmt ", 8, "ascii");
  cabecalho.writeUInt32LE(16, 16);
  cabecalho.writeUInt16LE(1, 20); // PCM
  cabecalho.writeUInt16LE(1, 22); // mono
  cabecalho.writeUInt32LE(taxa, 24);
  cabecalho.writeUInt32LE(taxa * 2, 28);
  cabecalho.writeUInt16LE(2, 32);
  cabecalho.writeUInt16LE(16, 34);
  cabecalho.write("data", 36, "ascii");
  cabecalho.writeUInt32LE(bytes, 40);
  return cabecalho;
}

async function escreverTudo(arquivo, buffer, posicao) {
  for (let feito = 0; feito < buffer.length;) {
    feito += (await arquivo.write(buffer, feito, buffer.length - feito, posicao + feito)).bytesWritten;
  }
}

/** Taxa e bytes de PCM pelo tamanho real, mesmo com o cabeçalho ainda sem os tamanhos. */
async function lerCabecalho(caminho) {
  const info = await informacao(caminho);
  if (!info?.isFile() || info.size < CABECALHO) return null;
  const arquivo = await open(caminho, "r");
  try {
    const cabecalho = Buffer.alloc(CABECALHO);
    await arquivo.read(cabecalho, 0, CABECALHO, 0);
    const taxa = cabecalho.readUInt32LE(24);
    if (cabecalho.toString("ascii", 0, 4) !== "RIFF" || taxa === 0) return null;
    const dados = info.size - CABECALHO;
    return { taxa, bytes: dados - (dados % 2) };
  } finally { await arquivo.close(); }
}

/** Regrava os tamanhos no cabeçalho e descarta meia amostra no fim. */
async function fecharWav(arquivo, taxa) {
  const { size } = await arquivo.stat();
  const bytes = Math.max(0, size - CABECALHO - ((size - CABECALHO) % 2));
  await arquivo.truncate(CABECALHO + bytes);
  await escreverTudo(arquivo, cabecalhoWav(taxa, bytes), 0);
  await arquivo.sync();
  return { bytes, duracao_ms: Math.round((bytes / (taxa * 2)) * 1000) };
}

async function renomear(origem, destino) {
  for (let tentativa = 1; ; tentativa += 1) {
    try {
      return await rename(origem, destino);
    } catch (erro) {
      // No Windows, antivírus ou um leitor pode segurar o destino por instantes.
      if (!["EPERM", "EBUSY", "EACCES"].includes(erro.code) || tentativa === 8) throw erro;
      await aguardar(25);
    }
  }
}

async function substituirJson(destino, valor) {
  const temporario = destino + "." + randomUUID() + ".tmp";
  const conteudo = JSON.stringify(valor);
  const arquivo = await open(temporario, "wx", 0o600);
  try {
    try {
      await arquivo.writeFile(conteudo, "utf8");
      await arquivo.sync();
    } finally { await arquivo.close(); }
    await renomear(temporario, destino);
  } finally {
    await unlink(temporario).catch(ausente);
  }
  return Buffer.byteLength(conteudo);
}

async function lerJson(caminho, ler, id) {
  try {
    const dados = ler(JSON.parse(await readFile(caminho, "utf8")));
    return dados.gravacao_id === id ? dados : null;
  } catch {
    return null;
  }
}

export function criarArmazemGravacoes({
  pasta, conferirPasta = () => undefined, agora = Date.now, limites = LIMITES_GRAVACAO, espacoLivre = espacoDoDisco,
}) {
  const filas = new Map();
  let usado;

  const somar = (bytes) => {
    if (usado !== undefined) usado = Math.max(0, usado + bytes);
  };

  async function emFila(id, trabalho) {
    const operacao = (filas.get(id) ?? Promise.resolve()).then(trabalho);
    const fim = operacao.catch(() => {});
    filas.set(id, fim);
    try {
      return await operacao;
    } finally {
      if (filas.get(id) === fim) filas.delete(id);
    }
  }

  /** Só AAAA-MM-DD/<id> em diretórios de verdade; link ou junção não é seguido. */
  async function varrer() {
    const achadas = [];
    for (const dia of await entradas(pasta)) {
      if (!DIA.test(dia) || !(await informacao(join(pasta, dia)))?.isDirectory()) continue;
      for (const id of await entradas(join(pasta, dia))) {
        const caminho = join(pasta, dia, id);
        if (idGravacaoValido(id) && (await informacao(caminho))?.isDirectory()) achadas.push({ dia, id, caminho });
      }
    }
    return achadas;
  }

  /** Tudo o que ocupa o nome da gravação, inclusive o que não é diretório. */
  async function ocupantes(id) {
    const achados = [];
    for (const dia of await entradas(pasta)) {
      if (!DIA.test(dia) || !(await informacao(join(pasta, dia)))?.isDirectory()) continue;
      const caminho = join(pasta, dia, id);
      const info = await informacao(caminho);
      if (info) achados.push({ dia, id, caminho, diretorio: info.isDirectory() });
    }
    return achados;
  }

  async function localizar(id) {
    if (!idGravacaoValido(id)) return undefined;
    return (await ocupantes(id)).find(({ diretorio }) => diretorio);
  }

  async function exigirGravacao(id) {
    const gravacao = await localizar(id);
    if (!gravacao) throw new Error("gravacao_nao_encontrada");
    return gravacao;
  }

  async function medir({ caminho }) {
    const [audio, dados, revisao] = await Promise.all(
      ["audio.wav", "dados.json", "revisao.json"].map((nome) => tamanho(join(caminho, nome))));
    return { audio, conteudo: dados + revisao };
  }

  async function somarUso() {
    let audio = 0;
    let conteudo = 0;
    for (const gravacao of await varrer()) {
      const medida = await medir(gravacao);
      audio += medida.audio;
      conteudo += medida.conteudo;
    }
    usado = audio + conteudo;
    return { audio, conteudo };
  }

  async function livre() {
    try {
      const bytes = await espacoLivre(pasta);
      return Number.isFinite(bytes) ? bytes : null;
    } catch {
      return null;
    }
  }

  async function motivoDoEspaco(bytes = 0) {
    if (usado === undefined) await somarUso();
    const disponivel = await livre();
    // Sem saber o espaço livre, não grava.
    if (disponivel === null || disponivel - bytes < limites.livreBytes) return "sem_espaco";
    // Outra tela pode ter limpado a pasta desde a última soma.
    if (usado + bytes > limites.totalBytes) await somarUso();
    return usado + bytes > limites.totalBytes ? "limite_gravacoes" : undefined;
  }

  async function lerGravada({ id, caminho }) {
    const dados = await lerJson(join(caminho, "dados.json"), lerGravacao, id);
    if (!dados) return undefined;
    const [revisao, audio, medida] = await Promise.all([
      lerJson(join(caminho, "revisao.json"), lerRevisao, id),
      lerCabecalho(join(caminho, "audio.wav")),
      medir({ caminho }),
    ]);
    return { dados, revisao, audio, bytes: medida.audio + medida.conteudo, pasta: caminho };
  }

  async function removerArquivo(caminho) {
    const bytes = await tamanho(caminho);
    try {
      await unlink(caminho);
      somar(-bytes);
    } catch (erro) {
      if (erro.code !== "ENOENT") return false;
    }
    return true;
  }

  /** Apaga só o que o adapter escreve; arquivo estranho mantém a pasta e o resultado é false. */
  async function remover({ dia, caminho }) {
    const nomes = (await entradas(caminho)).filter((nome) => TEMPORARIO.test(nome));
    // dados.json por último: se algo falhar antes, a gravação continua legível.
    for (const nome of [...nomes, "audio.wav", "revisao.json", "dados.json"]) {
      if (!await removerArquivo(join(caminho, nome))) return false;
    }
    await rmdir(caminho).catch(() => {});
    await rmdir(join(pasta, dia)).catch(() => {});
    return !await informacao(caminho);
  }

  async function expurgar() {
    const limite = agora() - limites.prazoMs;
    let apagadas = 0;
    for (const gravacao of await varrer()) {
      const dados = await lerJson(join(gravacao.caminho, "dados.json"), lerGravacao, gravacao.id);
      // Ilegível: conta o fim do dia da pasta, para nunca apagar antes do prazo.
      const vencida = dados ? Date.parse(dados.iniciado_em) < limite : Date.parse(gravacao.dia + "T00:00:00Z") + DIA_MS <= limite;
      if (!vencida) await emFila(gravacao.id, () => fecharAbandonada(gravacao)).catch(() => {});
      else if (await emFila(gravacao.id, () => remover(gravacao))) apagadas += 1;
    }
    return apagadas;
  }

  async function fecharAbandonada({ id, caminho }) {
    const dados = await lerJson(join(caminho, "dados.json"), lerGravacao, id);
    if (dados?.situacao !== "em_curso") return;
    for (const nome of await entradas(caminho)) {
      const info = await informacao(join(caminho, nome));
      if (info && agora() - info.mtimeMs < ABANDONO_MS) return;
    }
    const audio = join(caminho, "audio.wav");
    const cabecalho = await lerCabecalho(audio);
    let duracao;
    if (cabecalho) {
      const arquivo = await open(audio, "r+");
      try {
        duracao = (await fecharWav(arquivo, cabecalho.taxa)).duracao_ms;
      } finally { await arquivo.close(); }
    }
    await substituirJson(join(caminho, "dados.json"), lerGravacao({
      ...dados, situacao: "incompleta", motivo: "interrompida",
      ...(cabecalho && { taxa: cabecalho.taxa, duracao_ms: duracao }),
    }));
  }

  async function abrir() {
    try {
      const motivo = await conferirPasta(pasta);
      if (motivo) return { estado: "recusado", motivo };
      await mkdir(pasta, { recursive: true, mode: 0o700 });
      await expurgar();
      await somarUso();
      const semLugar = await motivoDoEspaco();
      return semLugar ? { estado: "recusado", motivo: semLugar } : { estado: "pronto" };
    } catch {
      return { estado: "recusado", motivo: "falha_gravacao" };
    }
  }

  async function criar(dados) {
    const gravacao = lerGravacao(dados);
    const motivo = await conferirPasta(pasta);
    if (motivo) throw new Error(motivo);
    const id = gravacao.gravacao_id;
    return emFila(id, async () => {
      if ((await ocupantes(id)).length) throw new Error("gravacao_ja_existe");
      const dia = join(pasta, new Date(gravacao.iniciado_em).toISOString().slice(0, 10));
      const caminho = join(dia, id);
      await mkdir(pasta, { recursive: true, mode: 0o700 });
      for (let tentativa = 1; ; tentativa += 1) {
        await mkdir(dia, { mode: 0o700 }).catch((erro) => { if (erro.code !== "EEXIST") throw erro; });
        if (!(await informacao(dia))?.isDirectory()) throw new Error("pasta_gravacao_invalida");
        try {
          await mkdir(caminho, { mode: 0o700 });
          break;
        } catch (erro) {
          // Outra limpeza pode ter removido o dia vazio entre os dois passos.
          if (erro.code !== "ENOENT" || tentativa === 3) throw erro;
        }
      }
      try {
        somar(await substituirJson(join(caminho, "dados.json"), gravacao));
      } catch (erro) {
        await rmdir(caminho).catch(() => {});
        throw erro;
      }
      return caminho;
    });
  }

  async function substituirNaGravacao(id, nome, valor) {
    return emFila(id, async () => {
      const destino = join((await exigirGravacao(id)).caminho, nome);
      const antes = await tamanho(destino);
      try {
        somar(await substituirJson(destino, valor) - antes);
      } catch (erro) {
        if (erro.code === "ENOENT") throw new Error("gravacao_nao_encontrada", { cause: erro });
        throw erro;
      }
    });
  }

  async function salvar(dados) {
    const gravacao = lerGravacao(dados);
    await substituirNaGravacao(gravacao.gravacao_id, "dados.json", gravacao);
  }

  async function salvarRevisao(id, revisao) {
    const conferida = lerRevisao(revisao);
    if (conferida.gravacao_id !== id) throw new TypeError("registro_invalido");
    await substituirNaGravacao(id, "revisao.json", conferida);
  }

  async function abrirAudio(id, { taxa }) {
    if (!Number.isSafeInteger(taxa) || taxa <= 0 || taxa > 384_000) throw new TypeError("taxa_invalida");
    const arquivo = await emFila(id, async () => open(join((await exigirGravacao(id)).caminho, "audio.wav"), "wx", 0o600));
    let posicao = CABECALHO;
    try {
      await escreverTudo(arquivo, cabecalhoWav(taxa, 0), 0);
    } catch (erro) {
      await arquivo.close();
      throw erro;
    }
    somar(CABECALHO);
    let fila = Promise.resolve();
    let falha;
    let fim;
    return Object.freeze({
      async escrever(buffer) {
        if (fim) throw new Error("audio_encerrado");
        const copia = Buffer.from(buffer);
        const escrita = fila.then(async () => {
          if (falha) throw falha;
          try {
            await escreverTudo(arquivo, copia, posicao);
          } catch (erro) {
            falha = erro;
            throw erro;
          }
          posicao += copia.length;
          somar(copia.length);
        });
        fila = escrita.catch(() => {});
        return escrita;
      },
      encerrar() {
        fim ??= fila.then(async () => {
          try {
            return await fecharWav(arquivo, taxa);
          } finally { await arquivo.close(); }
        });
        return fim;
      },
    });
  }

  async function ler(id) {
    const gravacao = await localizar(id);
    return gravacao && lerGravada(gravacao);
  }

  async function lerAudio(id) {
    const gravacao = await localizar(id);
    if (!gravacao) return undefined;
    const caminho = join(gravacao.caminho, "audio.wav");
    const cabecalho = await lerCabecalho(caminho);
    if (!cabecalho) return undefined;
    const conteudo = await readFile(caminho);
    return { taxa: cabecalho.taxa, pcm: conteudo.subarray(CABECALHO, CABECALHO + cabecalho.bytes) };
  }

  async function listar({ de = -Infinity, ate = Infinity, pessoa } = {}) {
    const gravacoes = [];
    const ilegiveis = [];
    for (const achada of await varrer()) {
      const gravacao = await lerGravada(achada);
      if (!gravacao) {
        ilegiveis.push(achada.id);
        continue;
      }
      const inicio = Date.parse(gravacao.dados.iniciado_em);
      if (inicio >= de && inicio <= ate && (pessoa === undefined || gravacao.dados.pessoa_id === pessoa)) gravacoes.push(gravacao);
    }
    gravacoes.sort((a, b) => Date.parse(b.dados.iniciado_em) - Date.parse(a.dados.iniciado_em));
    return { gravacoes, ilegiveis };
  }

  async function apagar(id) {
    if (!idGravacaoValido(id)) return false;
    return emFila(id, async () => {
      let apagada = true;
      for (const ocupante of await ocupantes(id)) apagada = ocupante.diretorio && await remover(ocupante) && apagada;
      return apagada;
    });
  }

  async function apagarAudio(id) {
    if (!idGravacaoValido(id)) return false;
    return emFila(id, async () => {
      let apagado = true;
      for (const { caminho, diretorio } of await ocupantes(id)) {
        apagado = diretorio && await removerArquivo(join(caminho, "audio.wav")) && apagado;
      }
      return apagado;
    });
  }

  async function uso() {
    return { ...await somarUso(), livre: await livre() };
  }

  async function pedirParada() {
    await mkdir(pasta, { recursive: true, mode: 0o700 });
    await substituirJson(join(pasta, "parada.json"), { instante: agora() });
  }

  async function paradaPedidaEm() {
    try {
      const { instante } = JSON.parse(await readFile(join(pasta, "parada.json"), "utf8"));
      return Number.isFinite(instante) ? instante : undefined;
    } catch {
      return undefined;
    }
  }

  return Object.freeze({
    abrir, motivoDoEspaco, criar, salvar, abrirAudio, ler, lerAudio, listar, salvarRevisao, apagar, apagarAudio, uso,
    pedirParada, paradaPedidaEm, expurgar,
  });
}
