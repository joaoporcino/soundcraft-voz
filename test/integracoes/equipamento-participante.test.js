import test from 'node:test';
import assert from 'node:assert/strict';
import { RepositorioEquipamentosMemoria } from '../../src/aplicacao/equipamentos-memoria.js';
import { RepositorioPessoasEquipesMemoria } from '../../src/aplicacao/pessoas-equipes-memoria.js';
import { criarParticipanteEvento } from '../../src/dominio/eventos/participante-evento.js';
import { criarUsoIndividualEquipamentoEvento } from '../../src/dominio/eventos/uso-equipamento-evento.js';
import { criarEquipamentoEntrada } from '../../src/dominio/equipamentos/equipamento-entrada.js';
import { criarPersistenciaEquipamentosSQLite } from '../../src/integracoes/persistencia-equipamentos-sqlite.js';
import { DatabaseSync } from 'node:sqlite';

test('cadastros e uso individual preservam referência sem conceder autorização', (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const persistencia = criarPersistenciaEquipamentosSQLite(db);
  const equipamentos = new RepositorioEquipamentosMemoria();
  const equipamento = criarEquipamentoEntrada({ nome: 'Microfone', tipo: 'entrada' });
  const cadastrado = equipamentos.cadastrarEquipamento({ id: 'mic1', ...equipamento });
  persistencia.cadastrarEquipamento(cadastrado);
  assert.deepEqual(persistencia.consultarEquipamento('mic1'), cadastrado);
  assert.equal(equipamentos.consultarEquipamento('mic1').portas[0].funcaoAudio, 'saida');
  const cadastros = new RepositorioPessoasEquipesMemoria({ equipamentos: ['mic1'] });
  const pessoa = cadastros.criarPessoa({ id: 'ana', nome: 'Ana', equipamentos: ['mic1'] });
  const participante = criarParticipanteEvento({ id: 'participante', evento: 'evento', pessoa: pessoa.id, papeis: [] });
  const uso = criarUsoIndividualEquipamentoEvento({ id: 'uso', evento: 'evento', equipamento: equipamentos.consultarEquipamento('mic1').id, participante });
  assert.deepEqual(uso, { id: 'uso', evento: 'evento', equipamento: 'mic1', participante: 'participante' });
  assert.deepEqual(participante.papeis, []);
});
