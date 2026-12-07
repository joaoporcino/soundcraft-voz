import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, rmdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { criarComposicaoInstalacao } from "../../src/aplicacao/composicao-instalacao.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";

const executarProcesso = promisify(execFile);
const CLI = fileURLToPath(new URL("../../src/interfaces/cli-leitura.js", import.meta.url));

function exemplo(nome = "Fonte fictícia") {
  return {
    formato: "soundcraft.cadastro_instalacao.v1",
    estado: "levantamento",
    mesa: {
      id: "mesa-teste", tipo: "mesa_digital", marca: "Fabricante fictício", modelo: "Modelo fictício",
      portas: [{ id: "entrada-01", tipo: "entrada" }],
      saidasLogicas: [{ id: "aux-1", tipo: "aux" }],
    },
    equipamentos: [
      { id: "fonte-teste", tipo: "instrumento", nome, portas: [{ id: "saida" }] },
      {
        id: "medusa-teste", tipo: "multicabo", nome: "Medusa fictícia",
        portas: [{ id: "palco-01" }, { id: "mesa-01" }],
        vias: [{ numero: 1, pontoPalco: "palco-01", pontoLadoMesa: "mesa-01" }],
      },
    ],
    conexoesPortas: [{
      extremidadeA: { equipamento: "fonte-teste", porta: "saida" },
      extremidadeB: { equipamento: "mesa-teste", porta: "entrada-01" },
      sentidoSinal: "A_para_B",
    }],
    fontesNoMixer: [{ equipamento: "fonte-teste", canaisMesaInformados: [1] }],
    retornosDeOuvido: [{ medusa: "medusa-teste", via: 1, saidaLogicaMesa: null, portaFisicaMesa: null }],
    pendencias: [{ assunto: "retorno", confirmar: "Confirmar a saída utilizada." }],
  };
}

async function preparar(t) {
  const pasta = await mkdtemp(join(tmpdir(), "soundcraft-instalacao-"));
  const arquivos = new Set();
  t.after(async () => {
    for (const arquivo of arquivos) await rm(arquivo, { force: true });
    await rmdir(pasta);
  });
  return {
    pasta,
    caminho(nome) {
      const arquivo = join(pasta, nome);
      arquivos.add(arquivo);
      return arquivo;
    },
  };
}

async function rodar(...args) {
  return rodarComInstalacao(undefined, ...args);
}

async function rodarComInstalacao(instalacao, ...args) {
  let stdout = "";
  let stderr = "";
  const codigo = await executarCli(["instalacao", ...args, "--json"], {
    stdout: { write: (saida) => { stdout += saida; } },
    stderr: { write: (saida) => { stderr += saida; } },
    instalacao,
  });
  assert.equal(stderr, "");
  return { codigo, resultado: JSON.parse(stdout) };
}

test("executável registra e lê o cadastro em JSON por processos distintos", { timeout: 20_000 }, async (t) => {
  const { caminho } = await preparar(t);
  const arquivo = caminho("origem.json");
  const repositorio = caminho("repositorio.json");
  await writeFile(arquivo, JSON.stringify(exemplo()));
  const exec = (...args) => executarProcesso(process.execPath, [CLI, "instalacao", ...args], {
    encoding: "utf8", timeout: 8000, windowsHide: true,
  });
  const ajuda = await exec("--help");
  assert.match(ajuda.stdout, /registrar/);
  assert.match(ajuda.stdout, /\bler\b/);
  assert.match(ajuda.stdout, /opcoes-retorno/);
  const registro = await exec("registrar", "--arquivo", arquivo, "--repositorio", repositorio, "--json");
  assert.deepEqual(JSON.parse(registro.stdout), { estado: "registrado", mesa: "mesa-teste" });
  const consulta = await exec("ler", "--repositorio", repositorio, "--json");
  assert.deepEqual(JSON.parse(consulta.stdout), { estado: "lido", cadastro: exemplo() });
  assert.deepEqual(JSON.parse(await readFile(repositorio, "utf8")), exemplo());
});

test("a composição usa o mesmo repositório padrão para registrar, ler e resolver as opções do retorno", async (t) => {
  const { caminho } = await preparar(t);
  const arquivo = caminho("origem.json");
  const repositorio = caminho("instalacao.local.json");
  const cadastro = exemplo();
  cadastro.mesa.portas.push({ id: "porta-aux-1", tipo: "saida_aux" });
  cadastro.equipamentos[1].portas.push({ id: "palco-02" }, { id: "mesa-02" });
  cadastro.equipamentos[1].vias.push({ numero: 2, pontoPalco: "palco-02", pontoLadoMesa: "mesa-02" });
  cadastro.retornosDeOuvido.push({
    medusa: "medusa-teste", via: 2, saidaLogicaMesa: "aux-1", portaFisicaMesa: "porta-aux-1",
  });
  await writeFile(arquivo, JSON.stringify(cadastro));
  const instalacao = criarComposicaoInstalacao({ caminhoPadrao: repositorio });
  const rodarPadrao = (...args) => rodarComInstalacao(instalacao, ...args);
  assert.deepEqual(await rodarPadrao("opcoes-retorno"), {
    codigo: 1, resultado: { estado: "cadastro_ausente" },
  });
  assert.deepEqual(await rodarPadrao("registrar", "--arquivo", arquivo), {
    codigo: 0, resultado: { estado: "registrado", mesa: "mesa-teste" },
  });
  assert.deepEqual(await rodarPadrao("ler"), { codigo: 0, resultado: { estado: "lido", cadastro } });
  assert.deepEqual(await rodarPadrao("opcoes-retorno"), {
    codigo: 0,
    resultado: {
      estado: "lido",
      mesa: "mesa-teste",
      equipamentos: [
        { id: "fonte-teste", nome: "Fonte fictícia", tipo: "instrumento" },
        { id: "medusa-teste", nome: "Medusa fictícia", tipo: "multicabo" },
      ],
      fontes: [{ equipamento: "fonte-teste", nome: "Fonte fictícia", canaisMesaInformados: [1] }],
      retornos: [
        {
          medusa: "medusa-teste", via: 1, saidaLogicaMesa: null, portaFisicaMesa: null,
          situacao: "mapeamento_pendente",
        },
        {
          medusa: "medusa-teste", via: 2, saidaLogicaMesa: "aux-1", portaFisicaMesa: "porta-aux-1",
          situacao: "mapeado",
        },
      ],
    },
  });
  const outro = caminho("outro.json");
  await writeFile(outro, JSON.stringify(exemplo("Outra instalação")));
  const consulta = await rodarPadrao("opcoes-retorno", "--repositorio", outro);
  assert.equal(consulta.codigo, 0);
  assert.equal(consulta.resultado.fontes[0].nome, "Outra instalação");
});

test("CLI distingue ausência, JSON inválido e referência incorreta antes de registrar", async (t) => {
  const { caminho, pasta } = await preparar(t);
  const arquivo = caminho("origem.json");
  const repositorio = caminho("repositorio.json");
  const registrar = () => rodar("registrar", "--arquivo", arquivo, "--repositorio", repositorio);
  assert.deepEqual(await rodar("ler", "--repositorio", repositorio), {
    codigo: 1, resultado: { estado: "cadastro_ausente" },
  });
  await writeFile(arquivo, "{]");
  assert.deepEqual(await registrar(), { codigo: 1, resultado: { estado: "json_invalido" } });
  const cadastro = exemplo();
  cadastro.conexoesPortas[0].extremidadeB.porta = "porta-inexistente";
  await writeFile(arquivo, JSON.stringify(cadastro));
  assert.deepEqual(await registrar(), {
    codigo: 1, resultado: { estado: "cadastro_invalido", campo: "conexoesPortas[0].extremidadeB" },
  });
  assert.deepEqual(await readdir(pasta), ["origem.json"]);
  await writeFile(repositorio, JSON.stringify(cadastro));
  assert.deepEqual(await rodar("ler", "--repositorio", repositorio), {
    codigo: 1, resultado: { estado: "cadastro_invalido", campo: "conexoesPortas[0].extremidadeB" },
  });
});

test("dois registros concorrentes publicam um documento completo e preservam o primeiro", async (t) => {
  const { caminho, pasta } = await preparar(t);
  const a = caminho("a.json");
  const b = caminho("b.json");
  const repositorio = caminho("repositorio.json");
  const documentos = [exemplo("Opção A"), exemplo("Opção B")];
  await Promise.all([writeFile(a, JSON.stringify(documentos[0])), writeFile(b, JSON.stringify(documentos[1]))]);
  const registrar = (arquivo) => rodar("registrar", "--arquivo", arquivo, "--repositorio", repositorio);
  const resultados = await Promise.all([registrar(a), registrar(b)]);
  const vencedor = resultados.findIndex((saida) => saida.codigo === 0);
  assert.ok(vencedor >= 0);
  assert.deepEqual(resultados[1 - vencedor], { codigo: 1, resultado: { estado: "cadastro_ja_existe" } });
  assert.deepEqual(await rodar("ler", "--repositorio", repositorio), {
    codigo: 0, resultado: { estado: "lido", cadastro: documentos[vencedor] },
  });
  assert.deepEqual((await readdir(pasta)).sort(), ["a.json", "b.json", "repositorio.json"]);
});
