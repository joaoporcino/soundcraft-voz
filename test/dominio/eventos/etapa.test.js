import assert from "node:assert/strict";
import test from "node:test";
import {
  ID_ETAPA_PASSAGEM, mesmasConfiguracoes, recusaDaExclusao, transicaoDosProprios,
} from "../../../src/dominio/eventos/etapa.js";

const perfil = { papel: "cantor", perfil: "tecnico" };
const cue = { posicao: 2, mesa: "mesa-1", tipo: "cue", show: "Culto", nome: "Palavra" };
const snapshot = { posicao: 1, mesa: "mesa-1", tipo: "snapshot", show: "Culto", nome: "Louvor" };
const louvor = { id: "louvor", evento: "culto", nome: "Louvor", acesso: "liberado" };
const pedido = (id, dados) => ({ evento: "culto", id, ...dados });
const existe = { papeisExistem: true, mesaAtiva: true };

test("transição do perfil da etapa: recusa, repetição, troca e retirada", () => {
  const definir = (etapa, dados, contexto = existe) =>
    transicaoDosProprios("definir_perfil", etapa, pedido("louvor", dados), contexto);
  assert.deepEqual(definir(undefined, perfil), { motivo: "etapa_nao_encontrada" });
  assert.deepEqual(definir(louvor, { papel: "administrador", perfil: "tecnico" }), { motivo: "privilegio_protegido" });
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
