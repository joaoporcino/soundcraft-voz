import { normalizarRotasPatch } from "../dominio/mesa/patch-mesa.js";
import { ehEquipamentoMesa } from "../dominio/instalacao/conexao-mesa.js";
import { TABELA_EQUIPAMENTO } from "./persistencia-equipamentos-sqlite.js";

export const TABELA_PATCH_MESA = "patch_mesa_local";
const SQL = `CREATE TABLE ${TABELA_PATCH_MESA} (
  mesa TEXT PRIMARY KEY NOT NULL REFERENCES ${TABELA_EQUIPAMENTO}(id) ON DELETE RESTRICT,
  revisao INTEGER NOT NULL CHECK (revisao > 0),
  rotas TEXT NOT NULL CHECK (json_valid(rotas) AND json_type(rotas) = 'array')
)`;

export function criarTabelaPatchMesa(db) { db.exec(SQL); }

export function verificarTabelaPatchMesa(db) {
  const tabela = db.prepare("SELECT sql FROM sqlite_schema WHERE type = 'table' AND name = ?").get(TABELA_PATCH_MESA);
  if (tabela?.sql !== SQL) throw new Error("schema do patch da mesa incompatível");
}

export function criarRepositorioPatchMesa({ db, esquemaDisponivel, migrar, consultarConexao, equipamentos }) {
  function ler(mesa) {
    const linha = esquemaDisponivel() && db.prepare(`SELECT revisao, rotas FROM ${TABELA_PATCH_MESA} WHERE mesa = ?`).get(mesa);
    if (!linha) return { mesa, revisao: 0, rotas: [] };
    if (!Number.isSafeInteger(linha.revisao) || linha.revisao < 1) throw new Error("revisao_patch_invalida");
    return { mesa, revisao: linha.revisao, rotas: normalizarRotasPatch(JSON.parse(linha.rotas)) };
  }

  return Object.freeze({
    consultar(mesa) {
      return ehEquipamentoMesa(equipamentos.consultarEquipamento(mesa)) && equipamentos.estaAtivo(mesa)
        ? ler(mesa) : undefined;
    },
    salvar({ mesa, revisao, revisaoConexao, rotas }) {
      const patch = normalizarRotasPatch(rotas);
      db.exec("BEGIN IMMEDIATE");
      try {
        const conexao = consultarConexao(mesa);
        if (!conexao || conexao.revisao !== revisaoConexao) throw new RangeError("conflito_conexao");
        const atual = ler(mesa);
        if (atual.revisao !== revisao || revisao === Number.MAX_SAFE_INTEGER) throw new RangeError("conflito_revisao");
        const nova = revisao + 1;
        if (!esquemaDisponivel()) migrar();
        db.prepare(`INSERT INTO ${TABELA_PATCH_MESA} (mesa, revisao, rotas) VALUES (?, ?, ?)
          ON CONFLICT (mesa) DO UPDATE SET revisao = excluded.revisao, rotas = excluded.rotas`)
          .run(mesa, nova, JSON.stringify(patch));
        db.exec("COMMIT");
        return { mesa, revisao: nova, rotas: patch };
      } catch (erro) {
        db.exec("ROLLBACK");
        throw erro;
      }
    },
  });
}
