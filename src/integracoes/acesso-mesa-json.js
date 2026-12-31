import { ehEquipamentoMesa, validarParametrosConexaoMesa } from "../dominio/instalacao/conexao-mesa.js";
import {
  camposVinculo, definirVinculo, portaVinculavel, proximaRevisaoVinculos, removerVinculo, situacaoVinculo,
} from "../dominio/instalacao/vinculo-entrada.js";
import {
  camposVinculoRetorno, definirVinculoRetorno, equipamentoRecebeAudio, removerVinculoRetorno,
} from "../dominio/instalacao/vinculo-retorno.js";
import { normalizarRotasPatch } from "../dominio/mesa/patch-mesa.js";
import { iniciaisPendentes } from "../dominio/acesso/acl-inicial.js";
import { TODOS_OS_EVENTOS } from "../dominio/acesso/alcances.js";
import { validarFiltro, validarRegra } from "../dominio/acesso/regras-acl.js";
import { entradasAdministrativasValidas, mesmoDispositivo } from "../dominio/voz/vinculo-entrada-computador.js";
import { buscar, catalogoEquipamentos, incrementar } from "./cadastros-json.js";

export function regrasVigentes(acl) {
  return [...acl.regras.map(validarRegra), ...iniciaisPendentes(acl.regras, acl.inicializada)];
}

function regrasDoFiltro(acl, filtro) {
  const { papeis, contexto } = validarFiltro(filtro);
  return regrasVigentes(acl).filter((regra) => papeis.includes(regra.papel)
    && (regra.contexto === contexto || regra.contexto === TODOS_OS_EVENTOS))
    .sort((a, b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : Number(JSON.stringify(a) > JSON.stringify(b)));
}

export function gravarAcl(acl, regras) {
  acl.inicializada = true;
  acl.regras = regras;
  acl.revisao = incrementar(acl.revisao);
}

function alterarRegra(acl, acao, regra) {
  const validada = validarRegra(regra);
  const chave = JSON.stringify(validada);
  const regras = regrasVigentes(acl);
  const presente = regras.some((item) => JSON.stringify(item) === chave);
  if (acao === "conceder" && !presente) gravarAcl(acl, [...regras, validada]);
  else if (acao === "revogar" && presente) gravarAcl(acl, regras.filter((item) => JSON.stringify(item) !== chave));
  else return false;
  return true;
}

/** Tudo ou nada: valida o lote inteiro antes de mudar o documento; uma revisão para o lote. */
function concederRegras(acl, regras) {
  if (!Array.isArray(regras)) throw new TypeError("regras deve ser lista");
  const validadas = regras.map(validarRegra);
  const vigentes = regrasVigentes(acl);
  const presentes = new Set(vigentes.map((item) => JSON.stringify(item)));
  let novas = 0;
  for (const regra of validadas) {
    const chave = JSON.stringify(regra);
    if (presentes.has(chave)) continue;
    presentes.add(chave);
    vigentes.push(regra);
    novas += 1;
  }
  if (novas > 0) gravarAcl(acl, vigentes);
  return novas;
}

export function mesaAtiva(banco, documento, mesa) {
  return !banco.equipamentosInativos.includes(mesa) && ehEquipamentoMesa(buscar(catalogoEquipamentos(documento), mesa));
}

function conexaoAtual(banco, documento, mesa) {
  if (!mesaAtiva(banco, documento, mesa)) return undefined;
  const conexao = banco.conexoesMesa.find((item) => item.mesa === mesa);
  if (!conexao) return undefined;
  const validada = validarParametrosConexaoMesa(conexao);
  if (validada.revisao < 1) throw new RangeError("revisao_invalida");
  return validada;
}

function patchAtual(banco, mesa) {
  const patch = banco.patchesMesa.find((item) => item.mesa === mesa);
  if (!patch) return { mesa, revisao: 0, rotas: [] };
  if (!Number.isSafeInteger(patch.revisao) || patch.revisao < 1) throw new RangeError("revisao_patch_invalida");
  return { mesa, revisao: patch.revisao, rotas: normalizarRotasPatch(patch.rotas) };
}

const recusado = (motivo, dados) => ({ estado: "recusado", motivo, ...dados });
/** Os vínculos pertencem à mesa do documento. */
const mesaDosVinculos = (banco, documento, mesa) => documento.mesa.id === mesa && mesaAtiva(banco, documento, mesa);

function rotasConfirmadas(banco, mesa) {
  const { revisao, rotas } = patchAtual(banco, mesa);
  return revisao === 0 ? null : rotas;
}

/** Escrita de vínculo, de entrada ou de retorno: mesa e revisão conferidas sob a trava do documento. */
const escritaDeVinculos = (alterar) => ({ mesa, revisao }, executar) => alterar((banco, documento) => {
  if (!mesaDosVinculos(banco, documento, mesa)) return recusado("mesa_nao_encontrada_ou_inativa");
  if ((documento.revisaoVinculos ?? 0) !== revisao) return recusado("conflito_revisao");
  return executar(banco, documento);
});

/** As duas coleções de vínculos usam a mesma revisão. */
function publicarVinculos(documento, colecao, itens) {
  documento[colecao] = itens;
  documento.revisaoVinculos = proximaRevisaoVinculos(documento.revisaoVinculos);
  return documento.revisaoVinculos;
}

/** Vínculos equipamento e entrada: validação e escrita sob a mesma trava do documento. */
function criarVinculosJson(ler, alterar) {
  const escrever = escritaDeVinculos(alterar);
  const publicar = (documento, fontes) => publicarVinculos(documento, "fontesNoMixer", fontes);

  return {
    /** ID da única mesa do documento, preenchida localmente pela voz. */
    mesa: () => ler((_banco, documento) => documento.mesa.id),
    consultar: (mesa) => ler((banco, documento) => {
      if (!mesaDosVinculos(banco, documento, mesa)) return recusado("mesa_nao_encontrada_ou_inativa");
      const rotas = rotasConfirmadas(banco, mesa);
      return { mesa, revisao: documento.revisaoVinculos ?? 0, vinculos: documento.fontesNoMixer
        .map((item) => ({ ...camposVinculo(item), ...situacaoVinculo(item, rotas) })) };
    }),
    definir: (pedido) => escrever(pedido, (banco, documento) => {
      const equipamento = buscar(documento.equipamentos, pedido.equipamento);
      if (!equipamento || banco.equipamentosInativos.includes(equipamento.id)) return recusado("equipamento_invalido");
      if (!portaVinculavel(equipamento, pedido.porta)) return recusado("porta_invalida");
      const mudanca = definirVinculo(documento.fontesNoMixer, pedido);
      if (mudanca.recusa) return { estado: "recusado", ...mudanca.recusa };
      const vinculo = { ...mudanca.vinculo, ...situacaoVinculo(mudanca.vinculo, rotasConfirmadas(banco, pedido.mesa)) };
      if (mudanca.inalterado) return { estado: "inalterado", revisao: pedido.revisao, vinculo };
      return { revisao: publicar(documento, mudanca.fontes), vinculo };
    }),
    remover: (pedido) => escrever(pedido, (_banco, documento) => {
      const mudanca = removerVinculo(documento.fontesNoMixer, pedido, documento.escolhasRetorno);
      if (!mudanca) return undefined;
      if (mudanca.recusa) return { estado: "recusado", ...mudanca.recusa };
      return { revisao: publicar(documento, mudanca.fontes) };
    }),
  };
}

/** Vínculos equipamento e auxiliar; a coleção não existe em arquivo anterior. */
function criarRetornosJson(ler, alterar) {
  const escrever = escritaDeVinculos(alterar);
  return {
    consultar: (mesa) => ler((banco, documento) => {
      if (!mesaDosVinculos(banco, documento, mesa)) return recusado("mesa_nao_encontrada_ou_inativa");
      return { mesa, revisao: documento.revisaoVinculos ?? 0,
        vinculos: (documento.retornosNoMixer ?? []).map(camposVinculoRetorno) };
    }),
    definir: (pedido) => escrever(pedido, (banco, documento) => {
      const equipamento = buscar(documento.equipamentos, pedido.equipamento);
      if (!equipamento || banco.equipamentosInativos.includes(equipamento.id) || !equipamentoRecebeAudio(equipamento)) {
        return recusado("equipamento_invalido");
      }
      const mudanca = definirVinculoRetorno(documento.retornosNoMixer ?? [], pedido);
      if (mudanca.recusa) return { estado: "recusado", ...mudanca.recusa };
      if (mudanca.inalterado) return { estado: "inalterado", revisao: pedido.revisao, vinculo: mudanca.vinculo };
      return { revisao: publicarVinculos(documento, "retornosNoMixer", mudanca.retornos), vinculo: mudanca.vinculo };
    }),
    remover: (pedido) => escrever(pedido, (_banco, documento) => {
      const mudanca = removerVinculoRetorno(documento.retornosNoMixer ?? [], pedido);
      return mudanca && { revisao: publicarVinculos(documento, "retornosNoMixer", mudanca.retornos) };
    }),
  };
}

export function criarAcessoEMesaJson(ler, alterar) {
  const acesso = {
    administrar(acao, resolverPedido) {
      if (!["consultar", "conceder", "revogar"].includes(acao)) throw new TypeError("ação inválida");
      return (acao === "consultar" ? ler : alterar)(({ acl }) => {
        const pedido = resolverPedido();
        if (pedido.estado) return pedido;
        if (acao === "consultar") {
          const { papeis } = pedido.filtro;
          return { estado: "consultado", revisao: acl.revisao,
            regras: regrasVigentes(acl).filter((regra) => papeis.includes(regra.papel)) };
        }
        if (pedido.revisao !== acl.revisao) return { estado: "recusado", motivo: "conflito_revisao" };
        const mudou = alterarRegra(acl, acao, pedido.regra);
        return { estado: mudou ? "alterada" : "inalterada", revisao: acl.revisao };
      });
    },
    conceder: (regra) => alterar(({ acl }) => alterarRegra(acl, "conceder", regra)),
    concederLote: (regras) => alterar(({ acl }) => concederRegras(acl, regras)),
    revogar: (regra) => alterar(({ acl }) => alterarRegra(acl, "revogar", regra)),
    listar: (filtro) => ler(({ acl }) => regrasDoFiltro(acl, filtro)),
    listarComRevisao: (filtro) => ler(({ acl }) => ({ revisao: acl.revisao, regras: regrasDoFiltro(acl, filtro) })),
    consultarPoliticaEntradaPadrao: () => ler(({ acl }) => ({
      papel: acl.politicaEntradaPadrao ?? null, configurada: Object.hasOwn(acl, "politicaEntradaPadrao"), revisao: acl.revisao,
      entradas: structuredClone(acl.entradasAdministrativas ?? []),
    })),
    definirEntradasAdministrativas: ({ entradas, revisao } = {}) => alterar(({ acl }) => {
      if (!Number.isSafeInteger(revisao) || revisao < 0 || revisao !== acl.revisao) return recusado("conflito_revisao");
      if (!entradasAdministrativasValidas(entradas)) return recusado("entradas_invalidas");
      if (JSON.stringify(acl.entradasAdministrativas ?? []) === JSON.stringify(entradas)) return { estado: "inalterada", revisao };
      acl.entradasAdministrativas = structuredClone(entradas);
      acl.revisao = incrementar(acl.revisao);
      return { estado: "alterada", revisao: acl.revisao };
    }),
    definirEntradaAdministrativa: ({ dispositivo, api, via, papel, revisao } = {}) => alterar((banco) => {
      const { acl } = banco;
      if (!Number.isSafeInteger(revisao) || revisao < 0 || revisao !== acl.revisao) return recusado("conflito_revisao");
      if (typeof papel !== "string" || !papel.trim() || papel.trim() !== papel || !buscar(banco.papeis, papel)) return recusado("papel_invalido");
      const entrada = { dispositivo, api, via };
      if (!entradasAdministrativasValidas([entrada])) return recusado("entradas_invalidas");
      const anteriores = acl.entradasAdministrativas ?? [];
      const presente = anteriores.some((item) => item.via === via && mesmoDispositivo(item, entrada));
      if (presente && acl.politicaEntradaPadrao === papel) return { estado: "inalterada", revisao };
      acl.entradasAdministrativas = presente ? anteriores : [...anteriores, entrada];
      acl.politicaEntradaPadrao = papel;
      acl.revisao = incrementar(acl.revisao);
      return { estado: "alterada", revisao: acl.revisao };
    }),
    removerEntradaAdministrativa: ({ dispositivo, api, via, revisao } = {}) => alterar(({ acl }) => {
      if (!Number.isSafeInteger(revisao) || revisao < 0 || revisao !== acl.revisao) return recusado("conflito_revisao");
      const entrada = { dispositivo, api, via };
      if (!entradasAdministrativasValidas([entrada])) return recusado("entradas_invalidas");
      const anteriores = acl.entradasAdministrativas ?? [];
      const restantes = anteriores.filter((item) => item.via !== via || !mesmoDispositivo(item, entrada));
      if (restantes.length === anteriores.length) return { estado: "inalterada", revisao };
      acl.entradasAdministrativas = restantes;
      acl.revisao = incrementar(acl.revisao);
      return { estado: "alterada", revisao: acl.revisao };
    }),
    inicializarPoliticaEntradaPadrao: ({ papel } = {}) => alterar((banco) => {
      const { acl } = banco;
      if (Object.hasOwn(acl, "politicaEntradaPadrao")) return { estado: "inalterada", revisao: acl.revisao };
      if (typeof papel !== "string" || !papel.trim() || papel.trim() !== papel || !buscar(banco.papeis, papel)) {
        return recusado("papel_invalido");
      }
      acl.politicaEntradaPadrao = papel;
      acl.revisao = incrementar(acl.revisao);
      return { estado: "alterada", revisao: acl.revisao };
    }),
    definirPoliticaEntradaPadrao: ({ papel, revisao } = {}) => alterar((banco) => {
      const { acl } = banco;
      if (!Number.isSafeInteger(revisao) || revisao < 0 || revisao !== acl.revisao) return recusado("conflito_revisao");
      if (papel !== null && (typeof papel !== "string" || !papel.trim() || papel.trim() !== papel
        || !buscar(banco.papeis, papel))) return recusado("papel_invalido");
      if (Object.hasOwn(acl, "politicaEntradaPadrao") && acl.politicaEntradaPadrao === papel) {
        return { estado: "inalterada", revisao: acl.revisao };
      }
      acl.politicaEntradaPadrao = papel;
      acl.revisao = incrementar(acl.revisao);
      return { estado: "alterada", revisao: acl.revisao };
    }),
    revisaoAtual: () => ler(({ acl }) => acl.revisao),
    estaAtualizada: (revisao) => ler(({ acl }) => acl.revisao === revisao),
  };

  const conexaoMesa = {
    consultar: (mesa) => ler((banco, documento) => conexaoAtual(banco, documento, mesa)),
    salvar: (dados) => alterar((banco, documento) => {
      const nova = validarParametrosConexaoMesa(dados);
      if (!mesaAtiva(banco, documento, nova.mesa)) throw new RangeError("mesa_nao_encontrada_ou_inativa");
      const atual = conexaoAtual(banco, documento, nova.mesa);
      if ((atual?.revisao ?? 0) !== nova.revisao || nova.revisao === Number.MAX_SAFE_INTEGER) throw new RangeError("conflito_revisao");
      nova.revisao = incrementar(nova.revisao);
      banco.conexoesMesa = [...banco.conexoesMesa.filter((item) => item.mesa !== nova.mesa), nova];
      return nova;
    }),
  };

  const patchMesa = {
    consultar: (mesa) => ler((banco, documento) => mesaAtiva(banco, documento, mesa) ? patchAtual(banco, mesa) : undefined),
    salvar: ({ mesa, revisao, revisaoConexao, rotas }) => alterar((banco, documento) => {
      const conexao = conexaoAtual(banco, documento, mesa);
      if (!conexao || conexao.revisao !== revisaoConexao) throw new RangeError("conflito_conexao");
      if (patchAtual(banco, mesa).revisao !== revisao || revisao === Number.MAX_SAFE_INTEGER) throw new RangeError("conflito_revisao");
      const patch = { mesa, revisao: incrementar(revisao), rotas: normalizarRotasPatch(rotas) };
      banco.patchesMesa = [...banco.patchesMesa.filter((item) => item.mesa !== mesa), patch];
      return patch;
    }),
  };

  return { acesso, conexaoMesa, patchMesa, vinculosEntrada: criarVinculosJson(ler, alterar),
    vinculosRetorno: criarRetornosJson(ler, alterar) };
}
