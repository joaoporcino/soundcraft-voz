import { T_EVENTO, T_REVISAO, emSnapshot, lerRevisao, transacionar } from './persistencia-eventos-sqlite.js';

export const TABELA_ETAPAS_EVENTO = 'evento_etapa_local';
const SQL = `CREATE TABLE ${TABELA_ETAPAS_EVENTO} (
  evento TEXT NOT NULL REFERENCES ${T_EVENTO}(id) ON DELETE RESTRICT,
  id TEXT NOT NULL,
  nome TEXT NOT NULL CHECK (trim(nome) <> ''),
  PRIMARY KEY (evento, id)
)`;

export function criarTabelaEtapasEvento(db) { db.exec(SQL); }

export function verificarTabelaEtapasEvento(db) {
  const tabela = db.prepare("SELECT sql FROM sqlite_schema WHERE type = 'table' AND name = ?").get(TABELA_ETAPAS_EVENTO);
  if (tabela?.sql !== SQL) throw new Error("schema da etapa do evento incompatível");
}

const texto = (valor) => typeof valor === "string" && valor.trim() !== "" && valor.trim() === valor;
const recusar = (motivo) => ({ estado: "recusado", motivo });

export function criarRepositorioEtapasEvento({ db, esquemaDisponivel, migrar }) {
  return Object.freeze({
    executar(acao, { evento, id, nome, encarnacao, revisao: contador }, autorizar) {
      const leitura = acao === "listar" || acao === "consultar";
      const temId = acao !== "listar";
      const requerNome = acao === "criar" || acao === "renomear";
      if (!texto(evento) || (temId && !texto(id)) || (requerNome && !texto(nome))) return recusar("dados_invalidos");
      const executar = leitura ? emSnapshot : transacionar;
      return executar(db, () => {
        if (!autorizar()) return recusar("acesso_negado");
        if (!db.prepare(`SELECT 1 FROM ${T_EVENTO} WHERE id = ?`).get(evento)) return recusar("evento_nao_encontrado");
        const revisao = lerRevisao(db, evento);
        if (leitura) {
          const etapas = esquemaDisponivel() ? db.prepare(
            `SELECT id, evento, nome FROM ${TABELA_ETAPAS_EVENTO} WHERE evento = ? ORDER BY id`,
          ).all(evento) : [];
          if (!temId) return { estado: "lido", revisao, etapas };
          const etapa = etapas.find((item) => item.id === id);
          return etapa ? { estado: "lido", revisao, etapa } : recusar("etapa_nao_encontrada");
        }
        if (encarnacao !== revisao.encarnacao || contador !== revisao.contador) return recusar("conflito_revisao");
        const atual = esquemaDisponivel() ? db.prepare(
          `SELECT id, evento, nome FROM ${TABELA_ETAPAS_EVENTO} WHERE evento = ? AND id = ?`,
        ).get(evento, id) : undefined;
        if (acao === "criar" && atual) return recusar("etapa_ja_existe");
        if (acao !== "criar" && !atual) return recusar("etapa_nao_encontrada");
        if (acao === "renomear" && atual.nome === nome) return { estado: "inalterada", etapa: atual, revisao };
        if (revisao.contador >= Number.MAX_SAFE_INTEGER) return recusar("limite_revisao");
        if (!esquemaDisponivel()) migrar();
        if (acao === "criar") {
          db.prepare(`INSERT INTO ${TABELA_ETAPAS_EVENTO} (evento, id, nome) VALUES (?, ?, ?)`).run(evento, id, nome);
        } else if (acao === "renomear") {
          db.prepare(`UPDATE ${TABELA_ETAPAS_EVENTO} SET nome = ? WHERE evento = ? AND id = ?`).run(nome, evento, id);
        } else if (acao === "excluir") {
          db.prepare(`DELETE FROM ${TABELA_ETAPAS_EVENTO} WHERE evento = ? AND id = ?`).run(evento, id);
        } else {
          throw new TypeError("operação de etapa inválida");
        }
        const novaRevisao = { ...revisao, contador: contador + 1 };
        const incremento = db.prepare(`UPDATE ${T_REVISAO} SET contador = ?
          WHERE evento_id = ? AND encarnacao = ? AND contador = ?`).run(novaRevisao.contador, evento, encarnacao, contador);
        if (incremento.changes !== 1) throw new Error("revisão do evento não avançou");
        return { estado: "alterada", etapa: acao === "excluir" ? atual : { evento, id, nome }, revisao: novaRevisao };
      });
    },
  });
}
