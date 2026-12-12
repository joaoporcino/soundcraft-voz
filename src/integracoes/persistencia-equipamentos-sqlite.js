import { criarPortaEmbutida, localizarPorta } from '../dominio/equipamentos/porta-embutida.js';
import { verificarIndicesUnicos } from './sqlite-indices-unicos.js';
import { conexaoAprovada } from './conexoes-sqlite-aprovadas.js';

export const TABELA_EQUIPAMENTO = 'equipamento_local_experimental';
const TABELA_PORTA = 'porta_local_embutida_experimental';

function texto(valor, nome) {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new TypeError(`${nome} deve ser texto não vazio`);
  }
  return valor;
}

function objeto(valor, nome) {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) {
    throw new TypeError(`${nome} deve ser objeto`);
  }
  return valor;
}

function validarChaves(valor, esperadas, nome) {
  objeto(valor, nome);
  if (Object.keys(valor).length !== esperadas.length || esperadas.some(chave => !Object.hasOwn(valor, chave))) {
    throw new TypeError(`${nome} deve conter somente ${esperadas.join(', ')}`);
  }
}

function validarEquipamento(dados) {
  validarChaves(dados, ['id', 'tipo', 'nome', 'portas'], 'equipamento');
  const equipamento = {
    id: texto(dados.id, 'id'),
    tipo: texto(dados.tipo, 'tipo'),
    nome: texto(dados.nome, 'nome'),
  };
  if (!Array.isArray(dados.portas)) throw new TypeError('portas deve ser lista');
  const portas = dados.portas.map(criarPortaEmbutida);
  if (portas.length === 0) throw new RangeError('equipamento deve possuir ao menos uma porta');
  localizarPorta({ portas }, portas[0].codigo);
  return { ...equipamento, portas };
}

function garantirBancoEmMemoria(db) {
  const bancos = db.prepare('PRAGMA database_list').all();
  if (!Array.isArray(bancos) || bancos.length === 0 || bancos.some(banco => banco.name !== 'main' && banco.file !== '')
      || (bancos.some(banco => banco.name === 'main' && banco.file !== '') && !conexaoAprovada(db))) {
    throw new TypeError('a conexão deve usar exclusivamente bancos SQLite em memória');
  }
}

function garantirSemTransacaoAtiva(db) {
  try {
    db.exec('BEGIN IMMEDIATE');
  } catch (erro) {
    // Não emitir ROLLBACK: o BEGIN pode ter falhado por uma transação do chamador.
    throw new TypeError('a conexão deve estar fora de uma transação', { cause: erro });
  }
  try {
    db.exec('ROLLBACK');
  } catch (erro) {
    throw new Error('não foi possível encerrar a transação de verificação', { cause: erro });
  }
}

function verificarColunas(db, tabela, esperadas) {
  const colunas = db.prepare(`PRAGMA table_info(${tabela})`).all();
  const forma = colunas.map(coluna => ({
    nome: coluna.name,
    tipo: coluna.type,
    obrigatorio: coluna.notnull === 1,
    chave: coluna.pk,
  }));
  if (JSON.stringify(forma) !== JSON.stringify(esperadas)) {
    throw new Error(`schema experimental incompatível para ${tabela}`);
  }
}

export function verificarFksSQLite(db, tabela, esperadas) {
  const linhas = db.prepare(`PRAGMA foreign_key_list(${tabela})`).all();
  const grupos = new Map();
  for (const linha of linhas) {
    if (!Number.isInteger(linha.id) || !Number.isInteger(linha.seq)) {
      throw new Error(`agrupamento de chave estrangeira experimental inválido para ${tabela}`);
    }
    let grupo = grupos.get(linha.id);
    if (grupo === undefined) {
      grupo = {
        tabela: linha.table,
        atualizacao: linha.on_update,
        exclusao: linha.on_delete,
        correspondencia: linha.match,
        colunas: [],
      };
      grupos.set(linha.id, grupo);
    }
    if (grupo.tabela !== linha.table || grupo.atualizacao !== linha.on_update
        || grupo.exclusao !== linha.on_delete || grupo.correspondencia !== linha.match
        || grupo.colunas[linha.seq] !== undefined) {
      throw new Error(`agrupamento de chave estrangeira experimental inválido para ${tabela}`);
    }
    grupo.colunas[linha.seq] = [linha.from, linha.to];
  }
  const normalizar = lista => lista.map(grupo => ({
    tabela: grupo.tabela,
    atualizacao: grupo.atualizacao ?? 'NO ACTION',
    exclusao: grupo.exclusao ?? 'NO ACTION',
    correspondencia: grupo.correspondencia ?? 'NONE',
    colunas: grupo.colunas,
  })).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  const atuais = [...grupos.values()];
  if (atuais.some(grupo => grupo.colunas.length === 0
      || grupo.colunas.some(coluna => !Array.isArray(coluna) || coluna.length !== 2))) {
    throw new Error(`agrupamento de chave estrangeira experimental inválido para ${tabela}`);
  }
  if (JSON.stringify(normalizar(atuais)) !== JSON.stringify(normalizar(esperadas))) {
    throw new Error(`chaves estrangeiras experimentais incompatíveis para ${tabela}`);
  }
}

function verificarChavePorta(db) {
  verificarFksSQLite(db, TABELA_PORTA, [{
    tabela: TABELA_EQUIPAMENTO,
    colunas: [['equipamento_id', 'id']],
  }]);
}

function verificarIntegridadeReferencial(db) {
  const violacoes = db.prepare('PRAGMA foreign_key_check').all();
  if (violacoes.length > 0) {
    throw new Error('foram encontradas referências órfãs no SQLite em memória');
  }
}

function transacionar(db, executar) {
  let iniciou = false;
  try {
    db.exec('BEGIN IMMEDIATE');
    iniciou = true;
    const resultado = executar();
    db.exec('COMMIT');
    iniciou = false;
    return resultado;
  } catch (erro) {
    if (iniciou) {
      try { db.exec('ROLLBACK'); } catch { /* mantém o erro original */ }
    }
    throw erro;
  }
}

/** Persistência experimental para uso exclusivo com conexão SQLite em memória injetada. */
import { garantirInativos, estaInativo, listarInativos, definirInativo } from './inativos-sqlite.js';

export function criarPersistenciaEquipamentosSQLite(db) {
  if (!db || typeof db.exec !== 'function' || typeof db.prepare !== 'function') {
    throw new TypeError('conexão SQLite aberta deve ser fornecida');
  }
  garantirBancoEmMemoria(db);
  garantirSemTransacaoAtiva(db);
  db.exec('PRAGMA foreign_keys = ON');
  if (db.prepare('PRAGMA foreign_keys').get()?.foreign_keys !== 1) {
    throw new Error('não foi possível ativar chaves estrangeiras SQLite');
  }
  db.exec(`CREATE TABLE IF NOT EXISTS ${TABELA_EQUIPAMENTO} (
    id TEXT NOT NULL PRIMARY KEY,
    tipo TEXT NOT NULL,
    nome TEXT NOT NULL
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS ${TABELA_PORTA} (
    equipamento_id TEXT NOT NULL,
    ordem INTEGER NOT NULL CHECK (ordem >= 0),
    codigo TEXT NOT NULL,
    nome TEXT NOT NULL,
    funcao_audio TEXT NOT NULL CHECK (funcao_audio IN ('entrada', 'saida', 'ambas')),
    PRIMARY KEY (equipamento_id, codigo),
    UNIQUE (equipamento_id, ordem),
    FOREIGN KEY (equipamento_id) REFERENCES ${TABELA_EQUIPAMENTO}(id)
  )`);
  verificarColunas(db, TABELA_EQUIPAMENTO, [
    { nome: 'id', tipo: 'TEXT', obrigatorio: true, chave: 1 },
    { nome: 'tipo', tipo: 'TEXT', obrigatorio: true, chave: 0 },
    { nome: 'nome', tipo: 'TEXT', obrigatorio: true, chave: 0 },
  ]);
  verificarColunas(db, TABELA_PORTA, [
    { nome: 'equipamento_id', tipo: 'TEXT', obrigatorio: true, chave: 1 },
    { nome: 'ordem', tipo: 'INTEGER', obrigatorio: true, chave: 0 },
    { nome: 'codigo', tipo: 'TEXT', obrigatorio: true, chave: 2 },
    { nome: 'nome', tipo: 'TEXT', obrigatorio: true, chave: 0 },
    { nome: 'funcao_audio', tipo: 'TEXT', obrigatorio: true, chave: 0 },
  ]);
  verificarChavePorta(db);
  verificarIndicesUnicos(db, TABELA_EQUIPAMENTO, [['id']]);
  verificarIndicesUnicos(db, TABELA_PORTA, [['equipamento_id', 'codigo'], ['equipamento_id', 'ordem']]);
  verificarIntegridadeReferencial(db);

  garantirInativos(db);
  const inserirEquipamento = db.prepare(`INSERT INTO ${TABELA_EQUIPAMENTO} (id, tipo, nome)
    VALUES (?, ?, ?)`);
  const inserirPorta = db.prepare(`INSERT INTO ${TABELA_PORTA}
    (equipamento_id, ordem, codigo, nome, funcao_audio) VALUES (?, ?, ?, ?, ?)`);
  const consultarEquipamento = db.prepare(`SELECT id, tipo, nome FROM ${TABELA_EQUIPAMENTO} WHERE id = ?`);
  const consultarPortas = db.prepare(`SELECT codigo, nome, funcao_audio AS funcaoAudio
    FROM ${TABELA_PORTA} WHERE equipamento_id = ? ORDER BY ordem`);

  function ler(id) {
    const registro = consultarEquipamento.get(id);
    if (registro === undefined) return undefined;
    const equipamento = {
      id: texto(registro.id, 'id persistido'),
      tipo: texto(registro.tipo, 'tipo persistido'),
      nome: texto(registro.nome, 'nome persistido'),
    };
    const portas = consultarPortas.all(id).map(criarPortaEmbutida);
    if (portas.length === 0) throw new Error('equipamento persistido sem porta embutida');
    localizarPorta({ portas }, portas[0].codigo);
    return { ...equipamento, portas };
  }

  function alterarAtividade(id, inativar) {
    const equipamentoId = texto(id, 'id');
    return transacionar(db, () => {
      if (ler(equipamentoId) === undefined) throw new RangeError('equipamento não encontrado');
      definirInativo(db, 'equipamento', equipamentoId, inativar);
      return { id: equipamentoId, ativo: !inativar };
    });
  }

  return Object.freeze({
    cadastrarEquipamento(dados) {
      const equipamento = validarEquipamento(dados);
      return transacionar(db, () => {
        if (consultarEquipamento.get(equipamento.id) !== undefined) {
          throw new RangeError('id de equipamento já cadastrado');
        }
        inserirEquipamento.run(equipamento.id, equipamento.tipo, equipamento.nome);
        for (const [ordem, porta] of equipamento.portas.entries()) {
          inserirPorta.run(equipamento.id, ordem, porta.codigo, porta.nome, porta.funcaoAudio);
        }
        return ler(equipamento.id);
      });
    },

    listarEquipamentos({ incluirInativos = false } = {}) {
      const inativos = listarInativos(db, 'equipamento');
      return db.prepare(`SELECT id, tipo, nome FROM ${TABELA_EQUIPAMENTO} ORDER BY id`).all()
        .map(({ id, tipo, nome }) => ({ id, tipo, nome, ativo: !inativos.has(id) }))
        .filter(({ ativo }) => incluirInativos || ativo);
    },

    estaAtivo(id) {
      const equipamentoId = texto(id, 'id');
      return ler(equipamentoId) !== undefined && !estaInativo(db, 'equipamento', equipamentoId);
    },

    inativarEquipamento(id) {
      return alterarAtividade(id, true);
    },

    reativarEquipamento(id) {
      return alterarAtividade(id, false);
    },

    atualizarEquipamento(id, dados) {
      const equipamentoId = texto(id, 'id');
      if (dados === null || typeof dados !== 'object' || Array.isArray(dados)
        || Reflect.ownKeys(dados).some(chave => !['nome', 'tipo'].includes(chave))) {
        throw new TypeError('dados do equipamento contêm campo não permitido');
      }
      return transacionar(db, () => {
        const atual = ler(equipamentoId);
        if (atual === undefined) throw new RangeError('equipamento não encontrado');
        const novo = validarEquipamento({ ...atual, nome: dados.nome ?? atual.nome, tipo: dados.tipo ?? atual.tipo });
        db.prepare(`UPDATE ${TABELA_EQUIPAMENTO} SET nome = ?, tipo = ? WHERE id = ?`).run(novo.nome, novo.tipo, equipamentoId);
        return ler(equipamentoId);
      });
    },

    atualizarPorta(id, codigoPorta, dados) {
      const equipamentoId = texto(id, 'id');
      const codigo = texto(codigoPorta, 'código da porta');
      if (dados === null || typeof dados !== 'object' || Array.isArray(dados)
        || Reflect.ownKeys(dados).some(chave => !['nome', 'funcaoAudio'].includes(chave))) {
        throw new TypeError('dados da porta contêm campo não permitido');
      }
      return transacionar(db, () => {
        const atual = ler(equipamentoId);
        if (atual === undefined) throw new RangeError('equipamento não encontrado');
        if (!atual.portas.some(porta => porta.codigo === codigo)) throw new RangeError('porta não encontrada');
        const novo = validarEquipamento({
          ...atual,
          portas: atual.portas.map(porta => (porta.codigo === codigo
            ? { ...porta, nome: dados.nome ?? porta.nome, funcaoAudio: dados.funcaoAudio ?? porta.funcaoAudio }
            : porta)),
        });
        const porta = novo.portas.find(item => item.codigo === codigo);
        db.prepare(`UPDATE ${TABELA_PORTA} SET nome = ?, funcao_audio = ? WHERE equipamento_id = ? AND codigo = ?`)
          .run(porta.nome, porta.funcaoAudio, equipamentoId, codigo);
        return ler(equipamentoId);
      });
    },

    consultarEquipamento(id) {
      const equipamentoId = texto(id, 'id');
      verificarIntegridadeReferencial(db);
      return ler(equipamentoId);
    },
  });
}
