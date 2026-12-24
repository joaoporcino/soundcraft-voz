import { iniciaisPendentes } from '../dominio/acesso/acl-inicial.js';
import { TODOS_OS_EVENTOS } from '../dominio/acesso/alcances.js';
import { validarFiltro, validarRegra } from '../dominio/acesso/regras-acl.js';

const TABELA = 'acl_regra_acesso';
const TABELA_ESTADO = 'acl_estado';

function verificarSchema(db) {
  const colunas = db.prepare(`PRAGMA table_info(${TABELA})`).all();
  const forma = colunas.map(c => ({ nome: c.name, tipo: c.type, obrigatorio: c.notnull === 1, chave: c.pk }));
  const esperado = [
    { nome: 'papel', tipo: 'TEXT', obrigatorio: true, chave: 1 },
    { nome: 'permissao', tipo: 'TEXT', obrigatorio: true, chave: 2 },
    { nome: 'contexto', tipo: 'TEXT', obrigatorio: true, chave: 3 },
    { nome: 'escopo_json', tipo: 'TEXT', obrigatorio: true, chave: 4 },
  ];
  if (JSON.stringify(forma) !== JSON.stringify(esperado)) {
    throw new Error(`schema incompatível para ${TABELA}`);
  }
}

function verificarSchemaEstado(db) {
  const colunas = db.prepare(`PRAGMA table_info(${TABELA_ESTADO})`).all();
  const forma = colunas.map(c => ({ nome: c.name, tipo: c.type, obrigatorio: c.notnull === 1, chave: c.pk }));
  const esperado = [
    { nome: 'recurso', tipo: 'TEXT', obrigatorio: true, chave: 1 },
    { nome: 'revisao', tipo: 'INTEGER', obrigatorio: true, chave: 0 },
  ];
  if (JSON.stringify(forma) !== JSON.stringify(esperado)) {
    throw new Error(`schema incompatível para ${TABELA_ESTADO}`);
  }
}

function transacao(db, inicio, executar) {
  let iniciada = false;
  try {
    db.exec(inicio);
    iniciada = true;
    const resultado = executar();
    db.exec('COMMIT');
    iniciada = false;
    return resultado;
  } catch (erro) {
    if (iniciada) {
      try { db.exec('ROLLBACK'); } catch { /* preserva o erro original */ }
    }
    throw erro;
  }
}

/** Repositório técnico de teste. Não autentica nem autoriza operações administrativas. */
export function criarPersistenciaAcessoSQLite(db) {
  if (!db || typeof db.exec !== 'function' || typeof db.prepare !== 'function') {
    throw new TypeError('conexão SQLite aberta deve ser fornecida');
  }
  db.exec(`CREATE TABLE IF NOT EXISTS ${TABELA} (
    papel TEXT NOT NULL,
    permissao TEXT NOT NULL,
    contexto TEXT NOT NULL,
    escopo_json TEXT NOT NULL,
    PRIMARY KEY (papel, permissao, contexto, escopo_json)
  )`);
  verificarSchema(db);
  db.exec(`CREATE TABLE IF NOT EXISTS ${TABELA_ESTADO} (
    recurso TEXT NOT NULL PRIMARY KEY CHECK (recurso = 'acl'),
    revisao INTEGER NOT NULL CHECK (revisao >= 0)
  )`);
  verificarSchemaEstado(db);
  db.prepare(`INSERT OR IGNORE INTO ${TABELA_ESTADO} (recurso, revisao) VALUES ('acl', 0)`).run();

  const inserir = db.prepare(`INSERT INTO ${TABELA} (papel, permissao, contexto, escopo_json)
    VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING`);
  const remover = db.prepare(`DELETE FROM ${TABELA}
    WHERE papel = ? AND permissao = ? AND contexto = ? AND escopo_json = ?`);
  const selecionarRevisao = db.prepare(`SELECT revisao FROM ${TABELA_ESTADO} WHERE recurso = 'acl'`);
  const atualizarRevisao = db.prepare(`UPDATE ${TABELA_ESTADO} SET revisao = ? WHERE recurso = 'acl' AND revisao = ?`);

  function lerRevisao() {
    const registro = selecionarRevisao.get();
    if (!registro || !Number.isSafeInteger(registro.revisao) || registro.revisao < 0) {
      throw new Error('revisão ACL ausente ou inválida');
    }
    return registro.revisao;
  }

  function avancarRevisao() {
    const atual = lerRevisao();
    if (atual >= Number.MAX_SAFE_INTEGER) throw new RangeError('limite da revisão ACL atingido');
    if (atualizarRevisao.run(atual + 1, atual).changes !== 1) {
      throw new Error('revisão ACL alterada concorrentemente');
    }
  }

  // Contexto vazio é reservado à marca de inicialização. Nenhuma regra válida pode usá-lo.
  const marca = ['', 'inicializada', '', '{}'];
  const estadoInicial = db.prepare(`SELECT contexto FROM ${TABELA} WHERE contexto IN ('', ?) LIMIT 1`);

  function pendentes() {
    return iniciaisPendentes([], Boolean(estadoInicial.get(TODOS_OS_EVENTOS)));
  }

  function listarLinhas(filtro, todos = false) {
    const { papeis, contexto } = validarFiltro(todos ? { ...filtro, contexto: TODOS_OS_EVENTOS } : filtro);
    if (papeis.length === 0) return [];
    const placeholders = papeis.map(() => '?').join(', ');
    const condicao = todos ? "contexto <> ''" : 'contexto IN (?, ?)';
    const contextos = todos ? [] : [contexto, TODOS_OS_EVENTOS];
    const linhas = db.prepare(`SELECT papel, permissao, contexto, escopo_json FROM ${TABELA}
      WHERE ${condicao} AND papel IN (${placeholders})
      ORDER BY papel, permissao, contexto, escopo_json`).all(...contextos, ...papeis);
    const regras = linhas.map(({ papel, permissao, contexto, escopo_json }) =>
      validarRegra({ papel, permissao, contexto, escopo: JSON.parse(escopo_json) }));
    return [...regras, ...pendentes().filter(regra => papeis.includes(regra.papel))];
  }

  function aplicar(comando, { papel, permissao, contexto, escopo }) {
    return comando.run(papel, permissao, contexto, JSON.stringify(escopo)).changes;
  }

  function alterar(acao, regras) {
    const iniciais = pendentes();
    const chaves = new Set(iniciais.map(regra => JSON.stringify(regra)));
    let mudancas = 0;
    for (const regra of regras) {
      const inicial = chaves.has(JSON.stringify(regra));
      if (acao === 'conceder' && !inicial) mudancas += aplicar(inserir, regra);
      if (acao === 'revogar') {
        if (inicial) mudancas += 1;
        else mudancas += aplicar(remover, regra);
      }
    }
    if (mudancas) {
      inserir.run(...marca);
      for (const regra of iniciais) {
        if (acao === 'conceder' || JSON.stringify(regra) !== JSON.stringify(regras[0])) aplicar(inserir, regra);
      }
      avancarRevisao();
    }
    return mudancas;
  }

  return Object.freeze({
    administrar(acao, resolverPedido) {
      if (!["consultar", "conceder", "revogar"].includes(acao)) throw new TypeError("ação inválida");
      return transacao(db, acao === "consultar" ? "BEGIN" : "BEGIN IMMEDIATE", () => {
        const pedido = resolverPedido();
        if (pedido.estado) return pedido;
        const revisao = lerRevisao();
        if (acao === "consultar") return { estado: "consultado", revisao, regras: listarLinhas(pedido.filtro, true) };
        if (pedido.revisao !== revisao) return { estado: "recusado", motivo: "conflito_revisao" };
        const mudou = alterar(acao, [validarRegra(pedido.regra)]);
        return { estado: mudou ? "alterada" : "inalterada", revisao: lerRevisao() };
      });
    },
    conceder(regra) {
      return transacao(db, 'BEGIN IMMEDIATE', () => alterar('conceder', [validarRegra(regra)]) === 1);
    },

    concederLote(regras) {
      if (!Array.isArray(regras)) throw new TypeError('regras deve ser lista');
      const validadas = regras.map(validarRegra);
      return transacao(db, 'BEGIN IMMEDIATE', () => alterar('conceder', validadas));
    },

    revogar(regra) {
      return transacao(db, 'BEGIN IMMEDIATE', () => alterar('revogar', [validarRegra(regra)]) === 1);
    },

    listar(filtro) {
      return transacao(db, 'BEGIN', () => listarLinhas(filtro));
    },

    listarComRevisao(filtro) {
      return transacao(db, 'BEGIN', () => {
        const revisao = lerRevisao();
        const regras = listarLinhas(filtro);
        return { revisao, regras };
      });
    },

    revisaoAtual() {
      return lerRevisao();
    },

    estaAtualizada(revisao) {
      if (!Number.isSafeInteger(revisao) || revisao < 0) return false;
      return lerRevisao() === revisao;
    },
  });
}
