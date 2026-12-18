import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import test from "node:test";
import { validarRelatoriosLeituraM1 } from "../../scripts/validar-leitura-m1.js";

const executar = promisify(execFile);
const script = fileURLToPath(new URL("../../scripts/validar-leitura-m1.js", import.meta.url));

function relatorios() {
  const comum = {
    formato: "soundcraft.leitura_m1.v1", versao: "a".repeat(40), firmware: "firmware-ficticio",
    mesa: "Ui24R fictícia", endereco: "mesa.invalid:1234", canal: 17, aux: 3,
  };
  const alvoCanal = { mesa: "cli-piloto", canal: "indice-16" };
  const alvoEnvio = { ...alvoCanal, saida: "indice-2" };
  const observada = (alvo, valor) => ({ situacao: "observado", alvo, valor });
  const disponivel = {
    ...comum, codigo_cli: 0, resultado: "leitura_confirmada",
    leitura: { status: "OPEN", encerramento: "confirmado", observacoes: {
      mute: observada(alvoCanal, false), fader: observada(alvoCanal, 0.25),
      muteEnvio: observada(alvoEnvio, false), nivelEnvio: observada(alvoEnvio, 0.5),
    } },
  };
  return [
    { ...structuredClone(disponivel), fase: "inicial" },
    { ...comum, fase: "indisponivel", codigo_cli: 1, resultado: "indisponibilidade_observada",
      leitura: { status: "CLOSE", encerramento: "incerto", motivo: "connect_rejeitado", observacoes: null } },
    { ...structuredClone(disponivel), fase: "restabelecida" },
  ];
}

const aprovado = {
  estado: "validada",
  fases: [
    { fase: "inicial", resultado: "leitura_confirmada", encerramento: "confirmado" },
    { fase: "indisponivel", resultado: "indisponibilidade_observada", encerramento: "incerto" },
    { fase: "restabelecida", resultado: "leitura_confirmada", encerramento: "confirmado" },
  ],
};

test("aceita os três relatórios fictícios em ordem diferente das fases", () => {
  assert.deepEqual(validarRelatoriosLeituraM1(relatorios().reverse()), aprovado);
});

test("recusa fase repetida ou inválida e conjunto incompleto", () => {
  const [inicial, indisponivel, restabelecida] = relatorios();
  assert.deepEqual(validarRelatoriosLeituraM1([inicial, indisponivel]), { estado: "recusada", motivo: "quantidade_invalida" });
  assert.deepEqual(validarRelatoriosLeituraM1([inicial, indisponivel, structuredClone(inicial)]), {
    estado: "recusada", motivo: "fase_repetida", fase: "inicial",
  });
  assert.deepEqual(validarRelatoriosLeituraM1([inicial, indisponivel, { ...restabelecida, fase: "final" }]), {
    estado: "recusada", motivo: "relatorio_invalido", arquivo: 3, campo: "fase",
  });
});

test("recusa divergência de revisão, firmware, modelo, endereço, canal ou AUX", () => {
  for (const [campo, valor] of Object.entries({
    versao: "b".repeat(40), firmware: "outro-firmware", mesa: "outra-mesa", endereco: "outra.invalid",
    canal: 19, aux: 4,
  })) {
    const dados = relatorios();
    dados[2][campo] = valor;
    assert.deepEqual(validarRelatoriosLeituraM1(dados.reverse()), {
      estado: "recusada", motivo: "metadados_divergentes", fase: "restabelecida", campo,
    });
  }
});

test("recusa formato ou metadados incompletos mesmo quando são iguais", () => {
  for (const [campo, valor] of Object.entries({
    formato: "soundcraft.leitura_m1.v2", versao: "abc1234", firmware: " ", mesa: null, endereco: "",
    canal: 0, aux: 11, codigo_cli: "0", leitura: null,
  })) {
    const dados = relatorios().map((relatorio) => ({ ...relatorio, [campo]: valor }));
    assert.deepEqual(validarRelatoriosLeituraM1(dados), { estado: "recusada", motivo: "relatorio_invalido", arquivo: 1, campo });
  }
});

test("recalcula a classificação e recusa a ausência de observação ou recuperação", () => {
  const dados = relatorios();
  dados[1].leitura.motivo = "prazo_inicializacao";
  assert.deepEqual(validarRelatoriosLeituraM1(dados), { estado: "recusada", motivo: "resultado_divergente", fase: "indisponivel" });
  dados[1].resultado = "fase_nao_comprovada";
  assert.deepEqual(validarRelatoriosLeituraM1(dados), { estado: "recusada", motivo: "fase_nao_comprovada", fase: "indisponivel" });

  const semRecuperacao = relatorios();
  semRecuperacao[2].leitura.observacoes.fader = { situacao: "desatualizado" };
  semRecuperacao[2].resultado = "fase_nao_comprovada";
  assert.deepEqual(validarRelatoriosLeituraM1(semRecuperacao), { estado: "recusada", motivo: "fase_nao_comprovada", fase: "restabelecida" });
});

test("recusa dado observado sem valor ou com alvo diferente do relatório", () => {
  const dados = relatorios();
  dados[0].leitura.observacoes.nivelEnvio = { ...dados[0].leitura.observacoes.nivelEnvio, valor: undefined };
  assert.deepEqual(validarRelatoriosLeituraM1(dados), {
    estado: "recusada", motivo: "observacao_invalida", fase: "inicial", campo: "leitura.observacoes.nivelEnvio.valor",
  });

  const outroAlvo = relatorios();
  outroAlvo[2].leitura.observacoes.muteEnvio.alvo.saida = "indice-3";
  assert.deepEqual(validarRelatoriosLeituraM1(outroAlvo), {
    estado: "recusada", motivo: "observacao_invalida", fase: "restabelecida", campo: "leitura.observacoes.muteEnvio.alvo",
  });
});

test("CLI verifica arquivos locais e distingue inconsistência, JSON inválido e erro de uso", async (t) => {
  const pasta = await mkdtemp(join(tmpdir(), "soundcraft-valida-leitura-"));
  t.after(() => rm(pasta, { recursive: true, force: true }));
  const caminhos = ["inicial", "indisponivel", "restabelecida"].map((fase) => join(pasta, `${fase}.json`));
  for (const [i, dados] of relatorios().entries()) {
    await writeFile(caminhos[i], JSON.stringify(dados));
  }
  async function invocar(...args) {
    try {
      const { stdout, stderr } = await executar(process.execPath, [script, ...args], { windowsHide: true });
      assert.equal(stderr, "");
      return [0, JSON.parse(stdout)];
    } catch (erro) {
      assert.ok(Number.isInteger(erro.code));
      assert.equal(erro.stderr, "");
      assert.doesNotMatch(erro.stdout, /mesa\.invalid|firmware-ficticio/);
      return [erro.code, JSON.parse(erro.stdout)];
    }
  }

  assert.deepEqual(await invocar(...caminhos.toReversed()), [0, aprovado]);
  assert.deepEqual(await invocar(caminhos[0], caminhos[1], caminhos[0]), [
    1, { estado: "recusada", motivo: "fase_repetida", fase: "inicial" },
  ]);
  assert.deepEqual(await invocar(caminhos[0], join(pasta, "ausente.json"), caminhos[2]), [
    2, { estado: "erro", motivo: "arquivo_ilegivel", arquivo: 2 },
  ]);
  await writeFile(caminhos[1], '{"relatorio":');
  assert.deepEqual(await invocar(...caminhos), [2, { estado: "erro", motivo: "json_invalido", arquivo: 2 }]);
  assert.deepEqual(await invocar(caminhos[0]), [2, { estado: "erro", motivo: "argumentos_invalidos" }]);
  assert.deepEqual(await invocar("--desconhecido", ...caminhos), [2, { estado: "erro", motivo: "argumentos_invalidos" }]);
});
