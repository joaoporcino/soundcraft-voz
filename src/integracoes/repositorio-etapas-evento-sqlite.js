import {
  efeitoDaEtapa, etapaComAcesso, etapasDoEvento, ID_ETAPA_PASSAGEM, pedidoDeEtapaValido, recusaNaPassagem,
} from '../dominio/eventos/etapa.js';
import { ID_EVENTO_PADRAO } from '../dominio/eventos/evento-padrao.js';
import { T_EVENTO, T_REVISAO, emSnapshot, lerRevisao, transacionar } from './persistencia-eventos-sqlite.js';

export const TABELA_ETAPAS_EVENTO = 'evento_etapa_local';
const SQL = `CREATE TABLE ${TABELA_ETAPAS_EVENTO} (
  evento TEXT NOT NULL REFERENCES ${T_EVENTO}(id) ON DELETE RESTRICT,
  id TEXT NOT NULL,
  nome TEXT NOT NULL CHECK (trim(nome) <> ''),
  PRIMARY KEY (evento, id)
)`;

export function criarTabelaEtapasEvento(db) { db.exec(SQL); }

export function verificarTabelaEtapasEvento(db) { verificar(db, TABELA_ETAPAS_EVENTO, SQL); }

export const TABELA_ETAPA_ACESSO = 'evento_etapa_acesso_local';
export const TABELA_ETAPA_ATUAL = 'evento_etapa_atual_local';
// Tabelas à parte: a etapa gravada antes não muda, e sem linha de acesso ela vale como restrita.
const SQL_ACESSO = `CREATE TABLE ${TABELA_ETAPA_ACESSO} (
  evento TEXT NOT NULL,
  id TEXT NOT NULL,
  acesso TEXT NOT NULL CHECK (acesso IN ('liberado', 'restrito')),
  PRIMARY KEY (evento, id),
  FOREIGN KEY (evento, id) REFERENCES ${TABELA_ETAPAS_EVENTO}(evento, id) ON DELETE CASCADE
)`;
const SQL_ATUAL = `CREATE TABLE ${TABELA_ETAPA_ATUAL} (
  chave INTEGER PRIMARY KEY CHECK (chave = 1),
  evento TEXT NOT NULL REFERENCES ${T_EVENTO}(id) ON DELETE CASCADE,
  etapa TEXT NOT NULL
)`;

export function criarTabelasAcessoEtapa(db) { db.exec(SQL_ACESSO); db.exec(SQL_ATUAL); }

export function verificarTabelasAcessoEtapa(db) {
  verificar(db, TABELA_ETAPA_ACESSO, SQL_ACESSO);
  verificar(db, TABELA_ETAPA_ATUAL, SQL_ATUAL);
}

function verificar(db, nome, sql) {
  const tabela = db.prepare("SELECT sql FROM sqlite_schema WHERE type = 'table' AND name = ?").get(nome);
  if (tabela?.sql !== sql) throw new Error("schema da etapa do evento incompatível");
}

const recusar = (motivo) => ({ estado: "recusado", motivo });
const comEfeito = (etapa) => ({ etapa, efeito: efeitoDaEtapa(etapa) });

/**
 * `esquemaDisponivel` e `migrar` são do cadastro de etapas; `acessoDisponivel` e `migrarAcesso`, do acesso e
 * da etapa atual. `eventoAtual()` é a seleção registrada: o SQLite experimental não tem calendário.
 */
export function criarRepositorioEtapasEvento({
  db, esquemaDisponivel, migrar, acessoDisponivel, migrarAcesso, eventoAtual,
}) {
  const eventoExiste = (evento) => Boolean(db.prepare(`SELECT 1 FROM ${T_EVENTO} WHERE id = ?`).get(evento));

  function gravadas(evento) {
    if (!esquemaDisponivel()) return [];
    const acessos = acessoDisponivel() ? new Map(db.prepare(
      `SELECT id, acesso FROM ${TABELA_ETAPA_ACESSO} WHERE evento = ?`,
    ).all(evento).map(({ id, acesso }) => [id, acesso])) : new Map();
    return db.prepare(`SELECT id, evento, nome FROM ${TABELA_ETAPAS_EVENTO} WHERE evento = ? ORDER BY id`)
      .all(evento).map((etapa) => ({ ...etapa, acesso: acessos.get(etapa.id) }));
  }

  function idDaAtual(evento) {
    if (!acessoDisponivel()) return ID_ETAPA_PASSAGEM;
    return db.prepare(`SELECT etapa FROM ${TABELA_ETAPA_ATUAL} WHERE evento = ?`).get(evento)?.etapa
      ?? ID_ETAPA_PASSAGEM;
  }

  function consultar(acao, pedido, atualDoEvento) {
    const evento = pedido.evento ?? atualDoEvento;
    if (evento === undefined || evento === ID_EVENTO_PADRAO) return recusar("armazenamento_sem_suporte");
    if (!eventoExiste(evento)) return recusar("evento_nao_encontrado");
    const revisao = lerRevisao(db, evento);
    const todas = etapasDoEvento(evento, gravadas(evento));
    const etapaAtual = evento === atualDoEvento ? idDaAtual(evento) : undefined;
    if (acao === "listar") {
      return { estado: "lido", revisao, etapas: todas, ...(etapaAtual === undefined ? {} : { etapaAtual }) };
    }
    if (acao === "atual" && etapaAtual === undefined) return recusar("evento_nao_e_o_atual");
    const alvo = acao === "atual" ? etapaAtual : pedido.id;
    const etapa = todas.find((item) => item.id === alvo);
    if (!etapa) return recusar("etapa_nao_encontrada");
    return { estado: "lido", ...comEfeito(etapa), evento, revisao, atual: etapa.id === etapaAtual };
  }

  function trocar({ evento: informado, id }, atual) {
    if (atual === undefined || informado === ID_EVENTO_PADRAO) return recusar("armazenamento_sem_suporte");
    if (informado !== undefined && informado !== atual) return recusar("evento_nao_e_o_atual");
    if (!eventoExiste(atual)) return recusar("evento_nao_encontrado");
    const etapa = etapasDoEvento(atual, gravadas(atual)).find((item) => item.id === id);
    if (!etapa) return recusar("etapa_nao_encontrada");
    if (idDaAtual(atual) === id) return { estado: "inalterada", ...comEfeito(etapa) };
    if (!acessoDisponivel()) migrarAcesso();
    db.prepare(`DELETE FROM ${TABELA_ETAPA_ATUAL}`).run();
    if (id !== ID_ETAPA_PASSAGEM) {
      db.prepare(`INSERT INTO ${TABELA_ETAPA_ATUAL} (chave, evento, etapa) VALUES (1, ?, ?)`).run(atual, id);
    }
    return { estado: "etapa_trocada", ...comEfeito(etapa) };
  }

  function gravarAcesso(evento, id, acesso) {
    db.prepare(`INSERT INTO ${TABELA_ETAPA_ACESSO} (evento, id, acesso) VALUES (?, ?, ?)
      ON CONFLICT (evento, id) DO UPDATE SET acesso = excluded.acesso`).run(evento, id, acesso);
  }

  function alterar(acao, { evento, id, nome, acesso, encarnacao, revisao: contador }, atualDoEvento) {
    if (evento === ID_EVENTO_PADRAO) return recusar("armazenamento_sem_suporte");
    if (!eventoExiste(evento)) return recusar("evento_nao_encontrado");
    const revisao = lerRevisao(db, evento);
    if (encarnacao !== revisao.encarnacao || contador !== revisao.contador) return recusar("conflito_revisao");
    const fixa = recusaNaPassagem(acao, { id, acesso });
    if (fixa) return recusar(fixa);
    const atual = gravadas(evento).find((item) => item.id === id);
    const publica = (item) => etapaComAcesso(evento, item);
    if (acao === "definir_acesso" && id === ID_ETAPA_PASSAGEM) {
      return { estado: "inalterada", etapa: publica(atual ?? etapasDoEvento(evento, [])[0]), revisao };
    }
    if (acao === "criar" && atual) return recusar("etapa_ja_existe");
    if (acao !== "criar" && !atual) return recusar("etapa_nao_encontrada");
    if ((acao === "renomear" && atual.nome === nome) || (acao === "definir_acesso" && atual.acesso === acesso)) {
      return { estado: "inalterada", etapa: publica(atual), revisao };
    }
    if (acao === "excluir" && atualDoEvento === evento && idDaAtual(evento) === id) {
      return recusar("etapa_atual_em_uso");
    }
    if (revisao.contador >= Number.MAX_SAFE_INTEGER) return recusar("limite_revisao");
    if (!esquemaDisponivel()) migrar();
    if (["criar", "definir_acesso"].includes(acao) && !acessoDisponivel()) migrarAcesso();
    if (acao === "criar") {
      db.prepare(`INSERT INTO ${TABELA_ETAPAS_EVENTO} (evento, id, nome) VALUES (?, ?, ?)`).run(evento, id, nome);
      gravarAcesso(evento, id, acesso);
    } else if (acao === "renomear") {
      db.prepare(`UPDATE ${TABELA_ETAPAS_EVENTO} SET nome = ? WHERE evento = ? AND id = ?`).run(nome, evento, id);
    } else if (acao === "definir_acesso") {
      gravarAcesso(evento, id, acesso);
    } else if (acao === "excluir") {
      db.prepare(`DELETE FROM ${TABELA_ETAPAS_EVENTO} WHERE evento = ? AND id = ?`).run(evento, id);
    } else {
      throw new TypeError("operação de etapa inválida");
    }
    const novaRevisao = { ...revisao, contador: contador + 1 };
    const incremento = db.prepare(`UPDATE ${T_REVISAO} SET contador = ?
      WHERE evento_id = ? AND encarnacao = ? AND contador = ?`).run(novaRevisao.contador, evento, encarnacao, contador);
    if (incremento.changes !== 1) throw new Error("revisão do evento não avançou");
    const etapa = publica({ ...atual, id, nome: nome ?? atual?.nome, acesso: acesso ?? atual?.acesso });
    return { estado: "alterada", etapa, revisao: novaRevisao };
  }

  return Object.freeze({
    listar(evento) {
      return emSnapshot(db, () => {
        if (evento === ID_EVENTO_PADRAO) throw new RangeError("armazenamento_sem_suporte");
        if (!eventoExiste(evento)) throw new ReferenceError("evento_nao_encontrado");
        return etapasDoEvento(evento, gravadas(evento));
      });
    },
    /** Lida pela ACL a cada efeito: lança quando não dá para afirmar qual é, e o pedido é recusado. */
    atual(evento) {
      const registrado = eventoAtual();
      return emSnapshot(db, () => {
        const resposta = consultar("atual", { evento }, registrado);
        if (resposta.estado !== "lido") throw new Error(resposta.motivo);
        return resposta.etapa;
      });
    },
    executar(acao, pedido, autorizar) {
      if (!pedidoDeEtapaValido(acao, pedido)) return recusar("dados_invalidos");
      // O SQLite experimental não grava perfis nem configurações por etapa; entram na migração.
      if (/_(perfil|configuracao)$/.test(acao)) return recusar("armazenamento_sem_suporte");
      const leitura = ["listar", "consultar", "atual"].includes(acao);
      // Fora da transação: a consulta da seleção usa a própria conferência do adapter de eventos.
      const registrado = eventoAtual();
      return (leitura ? emSnapshot : transacionar)(db, () => {
        if (!autorizar()) return recusar("acesso_negado");
        if (leitura) return consultar(acao, pedido, registrado);
        return acao === "trocar" ? trocar(pedido, registrado) : alterar(acao, pedido, registrado);
      });
    },
  });
}
