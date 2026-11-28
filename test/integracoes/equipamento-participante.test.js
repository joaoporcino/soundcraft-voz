import test from 'node:test';
import assert from 'node:assert/strict';
import { RepositorioEquipamentosMemoria } from '../../src/aplicacao/equipamentos-memoria.js';
import { RepositorioPessoasEquipesMemoria } from '../../src/aplicacao/pessoas-equipes-memoria.js';
import { criarParticipanteEvento } from '../../src/dominio/eventos/participante-evento.js';
import { criarUsoIndividualEquipamentoEvento } from '../../src/dominio/eventos/uso-equipamento-evento.js';

test('cadastros e uso individual preservam referência sem conceder autorização', () => {
  const equipamentos = new RepositorioEquipamentosMemoria();
  equipamentos.cadastrarEquipamento({ id: 'mic1', nome: 'Microfone', tipo: 'entrada', portas: [{ codigo: 'p1', nome: 'saída', funcaoAudio: 'saida' }] });
  const cadastros = new RepositorioPessoasEquipesMemoria({ equipamentos: ['mic1'] });
  const pessoa = cadastros.criarPessoa({ id: 'ana', nome: 'Ana', equipamentos: ['mic1'] });
  const participante = criarParticipanteEvento({ id: 'participante', evento: 'evento', pessoa: pessoa.id, papeis: [] });
  const uso = criarUsoIndividualEquipamentoEvento({ id: 'uso', evento: 'evento', equipamento: equipamentos.consultarEquipamento('mic1').id, participante });
  assert.deepEqual(uso, { id: 'uso', evento: 'evento', equipamento: 'mic1', participante: 'participante' });
  assert.deepEqual(participante.papeis, []);
});
