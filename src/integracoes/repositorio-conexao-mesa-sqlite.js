import { ehEquipamentoMesa, validarParametrosConexaoMesa } from "../dominio/instalacao/conexao-mesa.js";
import { TABELA_EQUIPAMENTO } from "./persistencia-equipamentos-sqlite.js";

export const TABELA_CONEXAO_MESA = "conexao_mesa_local";
const schema = `CREATE TABLE ${TABELA_CONEXAO_MESA} (
  mesa TEXT NOT NULL PRIMARY KEY,
  endereco TEXT NOT NULL,
  adapter TEXT NOT NULL,
  revisao INTEGER NOT NULL CHECK (revisao BETWEEN 1 AND 9007199254740991),
  FOREIGN KEY (mesa) REFERENCES ${TABELA_EQUIPAMENTO} (id)
)`;
const normalizar = (sql) => sql?.replace(/\s+/g, " ").trim();

export function criarTabelaConexaoMesa(db) {
  db.exec(schema);
}

export function verificarTabelaConexaoMesa(db) {
  const tabela = db.prepare("SELECT sql FROM sqlite_schema WHERE type = 'table' AND name = ?").get(TABELA_CONEXAO_MESA);
  if (normalizar(tabela?.sql) !== normalizar(schema)) throw new Error("schema_conexao_mesa_invalido");
}

export function criarRepositorioConexaoMesa({ db, equipamentos, esquemaDisponivel, migrar }) {
  function ler(mesa) {
    if (!esquemaDisponivel()) return undefined;
    const row = db.prepare(`SELECT mesa, endereco, adapter, revisao FROM ${TABELA_CONEXAO_MESA} WHERE mesa = ?`).get(mesa);
    if (!row) return undefined;
    const conexao = validarParametrosConexaoMesa(row);
    if (conexao.revisao < 1) throw new Error("conexao_mesa_invalida");
    return conexao;
  }

  function mesaElegivel(mesa) {
    return equipamentos.estaAtivo(mesa) && ehEquipamentoMesa(equipamentos.consultarEquipamento(mesa));
  }

  return Object.freeze({
    consultar(mesa) {
      if (!mesaElegivel(mesa)) return undefined;
      return ler(mesa);
    },

    salvar(dados) {
      const { mesa, endereco, adapter, revisao } = validarParametrosConexaoMesa(dados);
      db.exec("BEGIN IMMEDIATE");
      try {
        if (!mesaElegivel(mesa)) throw new RangeError("mesa_nao_encontrada_ou_inativa");
        const atual = ler(mesa);
        if ((atual?.revisao ?? 0) !== revisao || revisao === Number.MAX_SAFE_INTEGER) {
          throw new RangeError("conflito_revisao");
        }
        if (!esquemaDisponivel()) migrar();
        const nova = revisao + 1;
        db.prepare(`INSERT INTO ${TABELA_CONEXAO_MESA} (mesa, endereco, adapter, revisao) VALUES (?, ?, ?, ?)
          ON CONFLICT (mesa) DO UPDATE SET endereco = excluded.endereco, adapter = excluded.adapter, revisao = excluded.revisao`)
          .run(mesa, endereco, adapter, nova);
        db.exec("COMMIT");
        return { mesa, endereco, adapter, revisao: nova };
      } catch (erro) {
        db.exec("ROLLBACK");
        throw erro;
      }
    },
  });
}
