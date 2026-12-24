import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { criarComposicaoContextoAcl } from "../../src/aplicacao/operacoes/contexto-acl.js";
import { criarComposicaoOperacoesMesa } from "../../src/aplicacao/operacoes/acesso-operacoes-mesa.js";
import { criarBancoLocalJson } from "../../src/integracoes/banco-local-json.js";
import { criarRepositorioInstalacaoJson } from "../../src/integracoes/repositorio-instalacao-json.js";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";

const MESA = "mesa-topologia";

/** O mesmo arquivo de cadastro, contando cada vez que ele é lido para consultar ou alterar. */
function preparar(t, { canais, regras }) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "soundcraft-retrato-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = path.join(dir, "banco.json");
  const preparo = criarBancoJsonTeste(arquivo);
  preparo.pessoas.cadastrarPapel({ id: "tecnico", codigo: "tecnico", nome: "tecnico" });
  preparo.pessoas.cadastrarPessoa({ id: "ana", nome: "Ana" });
  preparo.eventos.criarEvento({ id: "ev", nome: "Evento", participantes: [
    { id: "p-ana", evento: "ev", pessoa: "ana", papeis: ["tecnico"] },
  ] });
  preparo.eventos.registrarUltimoEvento("ev");
  for (let numero = 1; numero <= regras; numero += 1) {
    for (const permissao of ["nivel_envio_mesa", "mute_envio_mesa"]) {
      preparo.acesso.conceder({ papel: "tecnico", permissao, contexto: "ev",
        escopo: { mesa: MESA, canal: `canal-${numero}`, saida: "aux-1" } });
    }
  }
  const repositorio = criarRepositorioInstalacaoJson(arquivo);
  const leituras = { total: 0 };
  const banco = criarBancoLocalJson({
    lerSincrono: () => { leituras.total += 1; return repositorio.lerSincrono(); },
    atualizarSincrono: (transformar) => { leituras.total += 1; return repositorio.atualizarSincrono(transformar); },
  });
  const operacoesMesa = criarComposicaoOperacoesMesa({ banco, operador: "ana" });
  const acl = criarComposicaoContextoAcl({ banco, operacoesMesa, processamentos: true, controles: true });
  const pedido = {
    pedido: "aumenta o violão", mesa: MESA, destinos: [{ id: "aux-1", rotulo: "retorno" }],
    canais: Array.from({ length: canais }, (_, i) => ({ id: `canal-${i + 1}`, rotulo: `instrumento ${i + 1}` })),
  };
  const medir = async (executar) => {
    leituras.total = 0;
    const resultado = await executar();
    return { resultado, leituras: leituras.total };
  };
  return { operacoesMesa, acl, pedido, medir };
}

test("ACL-RETRATO-UNICO: a projeção lê o banco um número fixo de vezes, que não cresce com canais, operações ou regras", async (t) => {
  for (const tamanho of [{ canais: 1, regras: 1 }, { canais: 20, regras: 20 }]) {
    const c = preparar(t, tamanho);
    const { resultado, leituras } = await c.medir(() => c.acl.projetar(c.pedido));
    assert.equal(resultado.valido, true, JSON.stringify(resultado));
    assert.equal(resultado.mapa.canais[`c${tamanho.canais}`], `canal-${tamanho.canais}`);
    // Um retrato para decidir tudo e outro para conferir que nada mudou enquanto se decidia.
    assert.equal(leituras, 2, JSON.stringify(tamanho));
  }
});

test("ACL-RETRATO-UNICO: cada efeito lê um retrato novo, e nenhum sobrevive ao pedido", async (t) => {
  const c = preparar(t, { canais: 1, regras: 1 });
  const acesso = c.operacoesMesa.fabricaAcesso();
  const alvo = { mesa: MESA, canal: "canal-1", saida: "aux-1" };
  for (let efeito = 0; efeito < 3; efeito += 1) {
    const { resultado, leituras } = await c.medir(() => acesso.permite({ ator: "ana", operacao: "nivel_envio_mesa", alvo }));
    assert.deepEqual([resultado, leituras], [true, 1]);
  }
});
