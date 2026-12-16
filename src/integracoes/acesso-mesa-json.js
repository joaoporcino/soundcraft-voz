import { ehEquipamentoMesa, validarParametrosConexaoMesa } from "../dominio/instalacao/conexao-mesa.js";
import { normalizarRotasPatch } from "../dominio/mesa/patch-mesa.js";
import { validarFiltro, validarRegra } from "../dominio/acesso/regras-acl.js";
import { buscar, catalogoEquipamentos, incrementar } from "./cadastros-json.js";

function regrasDoFiltro(acl, filtro) {
  const { papeis, contexto } = validarFiltro(filtro);
  return acl.regras.map(validarRegra).filter((regra) => regra.contexto === contexto && papeis.includes(regra.papel))
    .sort((a, b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : Number(JSON.stringify(a) > JSON.stringify(b)));
}

function alterarRegra(acl, acao, regra) {
  const validada = validarRegra(regra);
  const chave = JSON.stringify(validada);
  const presente = acl.regras.some((item) => JSON.stringify(validarRegra(item)) === chave);
  if (acao === "conceder" && !presente) acl.regras.push(validada);
  else if (acao === "revogar" && presente) acl.regras = acl.regras.filter((item) => JSON.stringify(validarRegra(item)) !== chave);
  else return false;
  acl.revisao = incrementar(acl.revisao);
  return true;
}

function mesaAtiva(banco, documento, mesa) {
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

export function criarAcessoEMesaJson(ler, alterar) {
  const acesso = {
    administrar(acao, resolverPedido) {
      if (!["consultar", "conceder", "revogar"].includes(acao)) throw new TypeError("ação inválida");
      return (acao === "consultar" ? ler : alterar)(({ acl }) => {
        const pedido = resolverPedido();
        if (pedido.estado) return pedido;
        if (acao === "consultar") return { estado: "consultado", evento: pedido.filtro.contexto,
          revisao: acl.revisao, regras: regrasDoFiltro(acl, pedido.filtro) };
        if (pedido.revisao !== acl.revisao) return { estado: "recusado", motivo: "conflito_revisao" };
        const mudou = alterarRegra(acl, acao, pedido.regra);
        return { estado: mudou ? "alterada" : "inalterada", revisao: acl.revisao };
      });
    },
    conceder: (regra) => alterar(({ acl }) => alterarRegra(acl, "conceder", regra)),
    revogar: (regra) => alterar(({ acl }) => alterarRegra(acl, "revogar", regra)),
    listar: (filtro) => ler(({ acl }) => regrasDoFiltro(acl, filtro)),
    listarComRevisao: (filtro) => ler(({ acl }) => ({ revisao: acl.revisao, regras: regrasDoFiltro(acl, filtro) })),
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

  return { acesso, conexaoMesa, patchMesa };
}
