import assert from "node:assert/strict";
import test from "node:test";
import {
  etapaPublica, etapasSemPessoa, ID_ETAPA_PASSAGEM, mesmasConfiguracoes, recusaDaExclusao,
  transicaoDosProprios,
} from "../../../src/dominio/eventos/etapa.js";
import { papeisEfetivos } from "../../../src/dominio/eventos/perfil-da-etapa.js";

const perfil = { papel: "cantor", perfil: "tecnico" };
const cue = { posicao: 2, mesa: "mesa-1", tipo: "cue", show: "Culto", nome: "Palavra" };
const snapshot = { posicao: 1, mesa: "mesa-1", tipo: "snapshot", show: "Culto", nome: "Louvor" };
const louvor = { id: "louvor", evento: "culto", nome: "Louvor" };
const pedido = (id, dados) => ({ evento: "culto", id, ...dados });
const existe = { papeisExistem: true, mesaAtiva: true };

test("transição do perfil da etapa: recusa, repetição, troca e retirada", () => {
  const definir = (etapa, dados, contexto = existe) =>
    transicaoDosProprios("definir_perfil", etapa, pedido("louvor", dados), contexto);
  assert.deepEqual(definir(undefined, perfil), { motivo: "etapa_nao_encontrada" });
  assert.deepEqual(definir(louvor, perfil, { papeisExistem: false }), { motivo: "papel_nao_encontrado" });
  const nova = { ...louvor, perfis: [perfil] };
  assert.deepEqual(definir(louvor, perfil), { alterada: true, etapa: nova, gravar: nova });
  assert.deepEqual(definir(nova, perfil), { alterada: false, etapa: nova });
  assert.deepEqual(definir(nova, { papel: "cantor", perfil: "outro" }).etapa.perfis,
    [{ papel: "cantor", perfil: "outro" }]);
  const remover = (etapa) => transicaoDosProprios("remover_perfil", etapa, pedido("louvor", { papel: "cantor" }));
  assert.deepEqual(remover(nova), { alterada: true, etapa: louvor, gravar: louvor });
  assert.deepEqual(remover(louvor), { motivo: "perfil_nao_encontrado" });
});

test("o perfil da pessoa prevalece sobre o do papel e sai quando ela sai da escala", () => {
  const perfis = [perfil, { pessoa: "ana", perfil: "ouvinte" }];
  const etapa = { ...louvor, perfis };
  assert.deepEqual(papeisEfetivos(["cantor", "coral"], etapa, "ana"), ["ouvinte"]);
  assert.deepEqual(papeisEfetivos(["cantor", "coral"], etapa, "beto"), ["coral", "tecnico"]);
  assert.deepEqual(papeisEfetivos(["cantor"], louvor, "ana"), ["cantor"]);
  const definir = (dados, contexto) => transicaoDosProprios("definir_perfil", louvor, pedido("louvor", dados),
    { papeisExistem: true, pessoaExiste: true, naEscala: true, ...contexto });
  const daAna = { pessoa: "ana", perfil: "ouvinte" };
  assert.deepEqual(definir(daAna).etapa.perfis, [daAna]);
  assert.deepEqual(definir(daAna, { pessoaExiste: false }), { motivo: "pessoa_nao_encontrada" });
  assert.deepEqual(definir(daAna, { naEscala: false }), { motivo: "pessoa_fora_da_escala" });
  // A passagem de som que só tinha o perfil da pessoa deixa de ser gravada.
  const passagem = { id: ID_ETAPA_PASSAGEM, evento: "culto", nome: "Passagem de som", perfis: [daAna] };
  assert.deepEqual(etapasSemPessoa([etapa, passagem], "ana"), [{ ...louvor, perfis: [perfil] }]);
  assert.deepEqual(etapasSemPessoa([etapa], "beto"), [etapa]);
});

test("dar ou retirar o perfil de administrador por etapa exige a permissão própria", () => {
  const acao = (nome, etapa, dados, contexto) => transicaoDosProprios(nome, etapa, pedido("louvor", dados),
    { papeisExistem: true, pessoaExiste: true, naEscala: true, ...contexto });
  const comAdministrador = { ...louvor, perfis: [{ papel: "cantor", perfil: "administrador" }] };
  const doAdministrador = { ...louvor, perfis: [{ pessoa: "ana", perfil: "ouvinte" }] };
  for (const [nome, etapa, dados, extra] of [
    ["definir_perfil", louvor, { papel: "cantor", perfil: "administrador" }],
    ["definir_perfil", louvor, { papel: "administrador", perfil: "cantor" }],
    ["definir_perfil", comAdministrador, { papel: "cantor", perfil: "tecnico" }],
    ["remover_perfil", comAdministrador, { papel: "cantor" }],
    ["definir_perfil", louvor, { pessoa: "ana", perfil: "administrador" }],
    ["definir_perfil", louvor, { pessoa: "ana", perfil: "ouvinte" }, { pessoaAdministradora: true }],
    ["remover_perfil", doAdministrador, { pessoa: "ana" }, { pessoaAdministradora: true }],
  ]) {
    for (const podeAtribuirAdministrador of [undefined, () => false]) {
      assert.deepEqual(acao(nome, etapa, dados, { ...extra, podeAtribuirAdministrador }), { motivo: "acesso_negado", permissao: "atribuir_perfil_administrador" });
    }
    assert.equal(acao(nome, etapa, dados, { ...extra, podeAtribuirAdministrador: () => true }).alterada, true);
  }
});

test("o acesso gravado antes é ignorado e não volta a ser gravado", () => {
  const antiga = { ...louvor, acesso: "restrito", perfis: [perfil] };
  assert.deepEqual(etapaPublica("culto", antiga), { ...louvor, perfis: [perfil] });
  assert.deepEqual(transicaoDosProprios("vincular_configuracao", antiga, pedido("louvor", cue), existe).gravar,
    { ...louvor, perfis: [perfil], configuracoes: [cue] });
});

test("transição da configuração da etapa: mesa inativa, posição ocupada e ordem", () => {
  const vincular = (etapa, dados, contexto = existe) =>
    transicaoDosProprios("vincular_configuracao", etapa, pedido("louvor", dados), contexto);
  assert.deepEqual(vincular(louvor, cue, { mesaAtiva: false }), { motivo: "mesa_nao_encontrada_ou_inativa" });
  const comCue = vincular(louvor, cue).etapa;
  assert.deepEqual(vincular(comCue, snapshot).etapa.configuracoes, [snapshot, cue]);
  assert.equal(vincular(comCue, cue).alterada, false);
  assert.deepEqual(vincular(comCue, { ...cue, nome: "Outra" }), { motivo: "posicao_ocupada" });
  const desvincular = (etapa, posicao) =>
    transicaoDosProprios("desvincular_configuracao", etapa, pedido("louvor", { posicao }));
  assert.deepEqual(desvincular(comCue, 2), { alterada: true, etapa: louvor, gravar: louvor });
  assert.deepEqual(desvincular(comCue, 9), { motivo: "configuracao_nao_encontrada" });
});

test("a passagem de som só fica gravada enquanto tiver perfil ou configuração", () => {
  const passagem = pedido(ID_ETAPA_PASSAGEM, perfil);
  const definida = transicaoDosProprios("definir_perfil", undefined, passagem, existe);
  assert.deepEqual(definida.gravar, definida.etapa);
  assert.deepEqual(definida.etapa.perfis, [perfil]);
  const comAmbos = transicaoDosProprios("vincular_configuracao", definida.gravar,
    pedido(ID_ETAPA_PASSAGEM, cue), existe).gravar;
  const semPerfil = transicaoDosProprios("remover_perfil", comAmbos, passagem).gravar;
  assert.deepEqual(semPerfil.configuracoes, [cue]);
  const vazia = transicaoDosProprios("desvincular_configuracao", semPerfil,
    pedido(ID_ETAPA_PASSAGEM, { posicao: 2 }));
  assert.equal(vazia.alterada, true);
  assert.equal(vazia.gravar, undefined);
});

test("exclusão com vínculos é recusada e a troca compara a lista carregada", () => {
  assert.equal(recusaDaExclusao(louvor), undefined);
  assert.deepEqual(recusaDaExclusao({ ...louvor, perfis: [perfil], configuracoes: [snapshot, cue] }),
    { motivo: "etapa_com_vinculos", perfis: 1, configuracoes: 2 });
  assert.equal(mesmasConfiguracoes(undefined, []), true);
  assert.equal(mesmasConfiguracoes([cue, snapshot], [snapshot, cue]), true);
  assert.equal(mesmasConfiguracoes([snapshot], []), false);
  assert.equal(mesmasConfiguracoes([{ ...snapshot, show: "Outro" }], [snapshot]), false);
});
