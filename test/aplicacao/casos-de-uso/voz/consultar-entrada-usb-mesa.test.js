import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { eventoEmUso } from "../../../../src/aplicacao/casos-de-uso/eventos/index.js";
import { consultarEntradaUsbMesa, resolverEntradaDaPessoa } from "../../../../src/aplicacao/casos-de-uso/voz/index.js";
import { criarBancoLocalJson } from "../../../../src/integracoes/banco-local-json.js";
import { criarRepositorioInstalacaoJson } from "../../../../src/integracoes/repositorio-instalacao-json.js";
import { criarBancoJsonTeste } from "../../../fixtures/banco-local-json.js";

const usb = { mesa: "mesa-topologia", dispositivo: "Mesa USB", api: "ASIO" };

function preparar(t) {
  const pasta = mkdtempSync(join(tmpdir(), "soundcraft-origens-"));
  t.after(() => rmSync(pasta, { recursive: true, force: true }));
  const arquivo = join(pasta, "banco.json");
  criarBancoJsonTeste(arquivo);
  const documento = JSON.parse(readFileSync(arquivo, "utf8"));
  documento.mesa.modelo = "Ui24R";
  writeFileSync(arquivo, JSON.stringify(documento));
  const repo = criarRepositorioInstalacaoJson(arquivo);
  let leituras = 0;
  const banco = criarBancoLocalJson({ ...repo, lerSincrono() {
    leituras += 1;
    return repo.lerSincrono();
  } });
  for (const id of ["ana", "bia"]) banco.pessoas.cadastrarPessoa({ id, nome: id });
  banco.equipamentos.cadastrarEquipamento({
    id: "mic", nome: "Verde", tipo: "microfone_sem_fio", portas: [{ codigo: "p", nome: "p", funcaoAudio: "saida" }],
  });
  banco.vinculosEntrada.definir({ mesa: usb.mesa, equipamento: "mic", porta: "p", canal: 4, revisao: 0 });
  banco.conexaoMesa.salvar({ mesa: usb.mesa, endereco: "127.0.0.1:1", adapter: "fork-fixado", revisao: 0 });
  banco.patchMesa.salvar({ mesa: usb.mesa, revisao: 0, revisaoConexao: 1,
    rotas: [{ tipo: "entrada", destino: 4, origem: 19 }] });
  const consultar = async (canais) => {
    leituras = 0;
    const resposta = await consultarEntradaUsbMesa({
      banco, eventoAtual: () => eventoEmUso(banco),
      descoberta: { listar: async () => ({ estado: "ok", entradas: [{ nome: usb.dispositivo, api: usb.api, canais }] }) },
    });
    assert.equal(leituras, 1);
    return resposta;
  };
  return { banco, consultar };
}

test("ORIGEM-SEGUE-MICROFONE: a consulta lê um documento e segue o uso do evento padrão e do selecionado", async (t) => {
  const { banco, consultar } = preparar(t);
  banco.entradasComputador.definirUsbMesa({ ...usb, revisao: 0 });
  const uso = { id: "uso", equipamento: "mic", participante: "p" };
  banco.eventos.adicionarParticipante("evento-padrao", { id: "p", pessoa: "ana" });
  banco.eventos.adicionarUsoEquipamento("evento-padrao", uso);
  const primeira = await consultar(30);
  assert.deepEqual(primeira.origens, [{
    microfone: "mic", entradaFisica: 19, via: 29, canalMesa: 4, pessoa: "ana", situacao: "disponivel", situacaoDispositivo: "disponivel",
  }]);
  banco.eventos.criarEvento({ id: "ensaio", nome: "Ensaio", participantes: [{ id: "p", pessoa: "bia" }], usosEquipamento: [uso] });
  banco.eventos.registrarUltimoEvento("ensaio");
  const segunda = await consultar(28);
  assert.deepEqual(segunda.origens, [{ ...primeira.origens[0], pessoa: "bia", situacaoDispositivo: "via_indisponivel" }]);
  assert.equal(segunda.revisao, primeira.revisao);
});

test("ORIGEM-FIXA: a entrada substituída é recusada antes da descoberta e volta após a remoção", async (t) => {
  const { banco } = preparar(t);
  const vinculos = banco.entradasComputador;
  vinculos.definir({ pessoa: "ana", dispositivo: usb.dispositivo, api: usb.api, via: 1, revisao: 0 });
  vinculos.definirUsbMesa({ ...usb, revisao: 1 });
  let chamadas = 0;
  const descoberta = { listar: async () => {
    chamadas += 1;
    return { estado: "ok", entradas: [{ identificador: "d1", nome: usb.dispositivo, api: usb.api, canais: 30 }] };
  } };
  const resolver = () => resolverEntradaDaPessoa({ pessoa: "ana" }, { vinculos, descoberta });
  assert.deepEqual(await resolver(), { estado: "recusado", motivo: "dispositivo_da_mesa" });
  assert.equal(chamadas, 0);
  vinculos.removerUsbMesa({ mesa: usb.mesa, revisao: 2 });
  assert.equal((await resolver()).estado, "disponivel");
  assert.equal(chamadas, 1);
});
