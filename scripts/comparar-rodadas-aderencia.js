import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

function conferirFormato(relatorio, modo) {
  const medicao = relatorio?.medicao;
  if (relatorio?.formato !== "soundcraft.aderencia.v1" || medicao?.modo !== modo
    || !/^[a-f0-9]{64}$/.test(medicao.arvore ?? "") || !Array.isArray(relatorio.criterios)
    || relatorio.criterios.some((criterio) => !Array.isArray(criterio.testes))) {
    throw new Error("Relatório de rodada inválido ou sem identificação da árvore: " + modo);
  }
}

function resultadoSemTempo(teste) {
  const resultado = { ...teste };
  delete resultado.duracao_ms;
  delete resultado.reutilizado;
  return resultado;
}

function semMedicao(relatorio) {
  const resultado = { ...relatorio,
    criterios: relatorio.criterios.map((criterio) => ({ ...criterio, testes: criterio.testes.map(resultadoSemTempo) })) };
  delete resultado.medicao;
  return resultado;
}

function alternancias(relatorio) {
  const resultados = new Map();
  const variacoes = new Map();
  for (const { testes } of relatorio.criterios) {
    for (const teste of testes) {
      const { arquivo, cenario } = teste;
      const chave = JSON.stringify([arquivo, cenario]);
      const resultado = resultadoSemTempo(teste);
      if (!resultados.has(chave)) resultados.set(chave, resultado);
      else if (!isDeepStrictEqual(resultados.get(chave), resultado)) variacoes.set(chave, { arquivo, cenario });
    }
  }
  return [...variacoes.values()];
}

export function compararRodadas(isolada, reutilizada) {
  conferirFormato(isolada, "isolado");
  conferirFormato(reutilizada, "reutilizado");
  const campos = ["sistema", "arquitetura", "versao_node", "revisao", "arvore", "todos", "referencias", "pares_unicos"];
  const mesmaEntrada = isolada.base === reutilizada.base
    && !isolada.medicao.arvore_alterada && !reutilizada.medicao.arvore_alterada
    && campos.every((campo) => isolada.medicao[campo] !== undefined && isolada.medicao[campo] === reutilizada.medicao[campo]);
  const instabilidades = alternancias(isolada);
  const resultados_iguais = isDeepStrictEqual(semMedicao(isolada), semMedicao(reutilizada));
  const motivos = [];
  if (!mesmaEntrada) motivos.push("entrada_incompativel");
  if (!resultados_iguais) motivos.push("resultado_alterado");
  if (instabilidades.length) motivos.push("instabilidade_na_rodada_isolada");
  if (isolada.estado !== "ok" || reutilizada.estado !== "ok") motivos.push("checagem_com_pendencias");
  return { estado: motivos.length ? "recusada" : "equivalente", motivos, resultados_iguais, instabilidades,
    isolada: isolada.medicao, reutilizada: reutilizada.medicao };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const arquivos = process.argv.slice(2);
    if (arquivos.length !== 2) throw new Error("Uso: node scripts/comparar-rodadas-aderencia.js ISOLADA.json REUTILIZADA.json");
    const resultado = compararRodadas(...arquivos.map((arquivo) => JSON.parse(readFileSync(arquivo, "utf8"))));
    console.log(JSON.stringify(resultado));
    process.exitCode = resultado.estado === "equivalente" ? 0 : 1;
  } catch (erro) {
    console.error("Erro na comparação de rodadas: " + (erro instanceof SyntaxError ? "JSON inválido" : erro.message));
    process.exitCode = 2;
  }
}
