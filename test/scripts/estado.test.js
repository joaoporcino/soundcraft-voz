import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { diagnosticarPlanejamento, gerarEntregas, gerarPendencias, gerarPlano, listarCodigoFonte, validarEstado } from '../../scripts/estado.js';
import { checkDocumentation } from '../../scripts/check-docs.js';

const projeto = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const script = path.join(projeto, 'scripts/estado.js');

const CI_REF = 'https://github.com/org/repo/actions/runs/123';

function fixture() {
  return {
    formato: 'soundcraft.estado.v1',
    atualizado_em: '2026-11-30',
    limite_em_andamento: 2,
    marcos: [{ id: 'M1', titulo: 'Primeiro', objetivo: 'Entrega útil', criterio_saida: ['Tudo testado'], andamento: 'em_andamento', entregas: ['BASE', 'MESA-X'] }],
    entregas: [
      { id: 'BASE', titulo: 'Base | comum', area: 'infra', nivel: 'contrato', andamento: 'proximo', spec: ['docs/especificacoes/s.md'], proximo_passo: 'Implementar' },
      {
        id: 'MESA-X', titulo: 'Mesa X', area: 'mesa', nivel: 'simulado', andamento: 'em_andamento', depende_de: ['BASE'],
        spec: ['docs/especificacoes/s.md'], codigo: ['src/a.js'], testes: ['test/a.test.js'],
        evidencias: [{ tipo: 'teste_local', data: '2026-11-29', descricao: 'Passou', ref: CI_REF }],
        limitacoes: ['Só simulado'], criterio_promocao: 'CI verde nos dois sistemas', proximo_passo: 'Rodar CI', pendencias_usuario: ['PU-01'],
      },
    ],
    pendencias: [
      { id: 'PU-01', tipo: 'teste_fisico', titulo: 'Testar mesa', descricao: 'Ligar a mesa.', estado: 'aberta' },
      { id: 'PU-02', tipo: 'decisao', titulo: 'Decidir', descricao: 'Escolher.', estado: 'resolvida', resolucao: 'Escolhido em 2026-11-01' },
    ],
  };
}

const opcoes = { raiz: '/inexistente', existe: () => true, codigoFonte: ['src/a.js'] };
const validar = (mutar, extra = {}) => {
  const e = fixture();
  mutar?.(e);
  return validarEstado(e, { ...opcoes, ...extra });
};
const ent = (e, id) => e.entregas.find((x) => x.id === id);
const contem = (erros, trecho) => assert.ok(erros.some((x) => x.includes(trecho)), `esperava erro com "${trecho}", obtido: ${JSON.stringify(erros)}`);

test('fixture mínima válida passa', () => assert.deepEqual(validar(), []));

test('entrega nova exige marco ou justificativa de independência em qualquer andamento', () => {
  for (const andamento of ['proximo', 'pausado', 'concluido', 'descartado']) {
    const e = fixture();
    const nova = { id: 'NOVA', titulo: 'Nova', area: 'infra', nivel: 'proposto', andamento, proximo_passo: 'Revisar' };
    e.entregas.push(nova);
    contem(validarEstado(e, opcoes), 'entrega sem marco exige justificativa de independência');
    nova.justificativa_fora_marco = '  ';
    contem(validarEstado(e, opcoes), 'entrega sem marco exige justificativa de independência');
    nova.justificativa_fora_marco = 'Manutenção transversal ao projeto';
    assert.deepEqual(validarEstado(e, opcoes), []);
    delete nova.justificativa_fora_marco;
    e.marcos[0].entregas.push('NOVA');
    assert.deepEqual(validarEstado(e, opcoes), []);
  }
});

test('legado sem marco continua visível e dependência não substitui destinação', () => {
  const e = fixture();
  e.entregas.push({ id: 'INFRA-LINT', titulo: 'Legado', area: 'infra', nivel: 'proposto', andamento: 'proximo', proximo_passo: 'Revisar' });
  assert.deepEqual(validarEstado(e, opcoes), []);
  assert.match(diagnosticarPlanejamento(e), /legadas sem marco e sem justificativa \(1\).*INFRA-LINT/);
  e.entregas.push({ id: 'NOVA', titulo: 'Nova', area: 'infra', nivel: 'proposto', andamento: 'proximo', proximo_passo: 'Revisar' });
  ent(e, 'BASE').depende_de = ['NOVA'];
  contem(validarEstado(e, opcoes), 'entrega sem marco exige justificativa de independência');
});

test('planejamento exige próxima ação e justificativa para frente fora do menor marco aberto', () => {
  const e = fixture();
  const ativa = ent(e, 'MESA-X');
  delete ativa.proximo_passo;
  contem(validarEstado(e, opcoes), 'proximo_passo');
  ativa.proximo_passo = 'Simular falha';
  e.marcos.unshift({ ...e.marcos[0], id: 'M10', andamento: 'proximo', entregas: ['MESA-X'] });
  e.marcos[1].entregas = ['BASE'];
  contem(validarEstado(e, opcoes), 'fora de M1');
  ativa.justificativa_fora_marco = 'Destravar a leitura de BASE em M1';
  assert.deepEqual(validarEstado(e, opcoes), []);
  e.marcos[0].entregas = [];
  delete ativa.justificativa_fora_marco;
  contem(validarEstado(e, opcoes), 'fora de M1');
});

test('pendências operacionais exigem vínculo, menções históricas não mudam o plano', () => {
  for (const campo of ['proximo_passo', 'criterio_promocao', 'bloqueio']) {
    contem(validar((e) => { ent(e, 'MESA-X')[campo] = 'Consultar PU-01 e PU-02.'; }), 'vincule PU-02');
  }
  assert.deepEqual(validar((e) => { ent(e, 'MESA-X').evidencias[0].descricao = 'Antiga PU-02'; }), []);
});

test('aceite exige evidência do próprio marco e distingue simulação, CI e equipamento', () => {
  const e = fixture();
  const m = e.marcos[0];
  const ev = ent(e, 'MESA-X').evidencias[0];
  ev.id = 'LEITURA';
  const item = { id: 'LER', descricao: 'Observar canal', exige: ['fisico'], aceite: ['LEITURA'] };
  m.criterio_saida = [item];
  contem(validarEstado(e, opcoes), 'aceite exige evidência fisico');
  ev.tipo = 'fisico';
  assert.deepEqual(validarEstado(e, opcoes), []);
  assert.match(gerarPlano(e), /\[x\] \*\*LER\*\*/);
  m.entregas = ['BASE'];
  contem(validarEstado(e, opcoes), 'evidência ausente no marco');
  m.entregas.push('MESA-X');
  ev.tipo = 'ci';
  item.exige = ['ci'];
  delete ev.ref;
  contem(validarEstado(e, opcoes), 'aceite de CI sem link');
  ev.ref = CI_REF;
  ent(e, 'MESA-X').evidencias.push({ ...ev });
  contem(validarEstado(e, opcoes), 'id de evidência inválido ou duplicado');
  ent(e, 'MESA-X').evidencias.pop();
  m.criterio_saida.push({ ...item });
  contem(validarEstado(e, opcoes), 'id de critério inválido ou duplicado');
});

test('marco com entregas encerradas ainda exige aceite de cada saída', () => {
  const e = fixture();
  e.marcos[0].andamento = 'concluido';
  for (const entrega of e.entregas) entrega.andamento = 'concluido';
  contem(validarEstado(e, opcoes), 'marco concluido exige aceite');
  e.marcos[0].criterio_saida = [{ id: 'LER', descricao: 'Leitura', aceite: ['PROVA'] }];
  contem(validarEstado(e, opcoes), 'evidência ausente no marco');
  ent(e, 'MESA-X').evidencias[0].id = 'PROVA';
  assert.deepEqual(validarEstado(e, opcoes), []);
  delete e.marcos[0].entregas;
  contem(validarEstado(e, opcoes), 'evidência ausente no marco');
});

test('indicadores separam implementação, conclusão, liberação e aceite sem contar descartes', () => {
  const e = fixture();
  ent(e, 'BASE').andamento = 'descartado';
  assert.ok(gerarPlano(e).includes('| M1 | 1 | 1 | 0 | 0 | 0 | 0 | 0/1 |'));
  ent(e, 'MESA-X').andamento = 'concluido';
  assert.ok(gerarPlano(e).includes('| M1 | 1 | 1 | 1 | 0 | 0 | 0 | 0/1 |'));
});

test('formato diferente é erro', () => contem(validar((e) => { e.formato = 'x'; }), 'formato'));
test('id duplicado', () => contem(validar((e) => { e.entregas[1].id = 'BASE'; }), 'id duplicado'));
test('id fora do padrão', () => contem(validar((e) => { e.pendencias[0].id = 'PU-A'; }), 'id inválido'));
test('enum inválido', () => contem(validar((e) => { ent(e, 'BASE').nivel = 'otimo'; }), 'entregas[BASE].nivel'));
test('referência inexistente em depende_de', () => contem(validar((e) => { ent(e, 'MESA-X').depende_de = ['NADA']; }), 'entrega inexistente: NADA'));
test('referência inexistente em pendencias_usuario e marcos', () => {
  contem(validar((e) => { ent(e, 'MESA-X').pendencias_usuario = ['PU-99']; }), 'pendência inexistente');
  contem(validar((e) => { e.pendencias[0].bloqueia = ['MESA-X']; }), 'pendencias[PU-01].bloqueia: campo desconhecido');
  contem(validar((e) => { e.marcos[0].entregas.push('NADA'); }), 'marcos[M1].entregas');
});
test('dependência do mesmo marco deve preceder a entrega', () => {
  contem(validar((e) => e.marcos[0].entregas.reverse()), 'MESA-X deve vir depois de sua dependência BASE');
});
test('dependência entre marcos respeita a ordem numérica', () => {
  const e = fixture();
  const marco = e.marcos[0];
  marco.id = 'M2';
  ent(e, 'MESA-X').andamento = 'proximo';
  marco.entregas = ['MESA-X'];
  const base = { ...marco, id: 'M10', entregas: ['BASE'] };
  e.marcos.unshift(base);
  contem(validarEstado(e, opcoes), 'MESA-X depende de BASE, planejada no marco posterior M10');
  base.id = 'M1';
  assert.deepEqual(validarEstado(e, opcoes), []);
});
test('ciclo em depende_de', () => contem(validar((e) => { ent(e, 'BASE').depende_de = ['MESA-X']; }), 'ciclo'));
test('entrega em dois marcos', () => contem(validar((e) => { e.marcos.push({ ...e.marcos[0], id: 'M2' }); }), 'já pertence ao marco M1'));
test('marco sem critério de saída', () => contem(validar((e) => { e.marcos[0].criterio_saida = []; }), 'marcos[M1].criterio_saida'));
test('limite em andamento excedido', () => contem(validar((e) => {
  e.limite_em_andamento = 1;
  ent(e, 'BASE').andamento = 'em_andamento';
}), 'excedem o limite'));
test('limite inválido', () => contem(validar((e) => { e.limite_em_andamento = 0; }), 'limite_em_andamento'));
test('caminho fora da raiz ou com barra invertida', () => {
  for (const p of ['../x.js', '/x.js', 'C:/x.js', 'src\\a.js', 'src/./a.js']) contem(validar((e) => { ent(e, 'BASE').spec = [p]; }), 'caminho deve ser relativo');
});
test('marco concluido com entrega pendente', () => contem(validar((e) => { e.marcos[0].andamento = 'concluido'; }), 'marco concluido com entrega'));
test('caminho inexistente', () => contem(validar(null, { existe: (p) => p !== 'test/a.test.js' }), 'caminho inexistente: test/a.test.js'));
test('código órfão', () => contem(validar(null, { codigoFonte: ['src/a.js', 'src/b.js'] }), 'código órfão: src/b.js'));
test('mesmo código em duas entregas', () => contem(validar((e) => { ent(e, 'BASE').codigo = ['src/a.js']; }), 'já pertence à entrega'));
test('rastreabilidade valida referências da entrega e aparece na vista gerada', () => {
  const e = fixture();
  const criterio = {
    id: 'DESPACHO-COMUM', secao: 'docs/especificacoes/s.md#critérios', codigo: ['src/a.js'],
    testes: [{ arquivo: 'test/a.test.js', cenario: 'a fronteira é compartilhada' }],
  };
  ent(e, 'MESA-X').rastreabilidade = [criterio];
  assert.deepEqual(validarEstado(e, opcoes), []);
  assert.ok(gerarEntregas(e).includes('[DESPACHO-COMUM](../especificacoes/s.md#crit%C3%A9rios)'));

  ent(e, 'MESA-X').rastreabilidade.push({
    ...criterio, secao: '../outra.md#teste', codigo: ['src/b.js'], testes: [{ arquivo: 'test/a.test.js', cenario: '' }],
  });
  const erros = validarEstado(e, opcoes);
  for (const campo of ['id', 'secao', 'codigo', 'testes']) contem(erros, `rastreabilidade[1].${campo}`);
});
test('rastreabilidade exige âncora existente na especificação', () => {
  const e = fixture();
  ent(e, 'MESA-X').rastreabilidade = [{
    id: 'DESPACHO-COMUM', secao: 'docs/especificacoes/s.md#critérios', codigo: ['src/a.js'],
    testes: [{ arquivo: 'test/a.test.js', cenario: 'a fronteira é compartilhada' }],
  }];
  assert.deepEqual(validarEstado(e, { ...opcoes, ler: () => '# Spec\n## Critérios\n' }), []);
  assert.deepEqual(validarEstado(e, { ...opcoes, ler: () => '# Spec\n## Outra\n' }),
    ['entregas[MESA-X].rastreabilidade[0].secao: âncora inexistente em docs/especificacoes/s.md: critérios']);
});
test('rastreabilidade ausente ou vazia mantém a exigência de arquivos existentes', () => {
  for (const rastreabilidade of [undefined, []]) {
    const e = fixture();
    const entrega = ent(e, 'MESA-X');
    if (rastreabilidade === undefined) delete entrega.rastreabilidade;
    else entrega.rastreabilidade = rastreabilidade;
    assert.deepEqual(validarEstado(e, opcoes), []);
    const erros = validarEstado(e, { ...opcoes, existe: (arquivo) => arquivo !== 'src/a.js' });
    contem(erros, 'entregas[MESA-X].codigo: caminho inexistente: src/a.js');
  }
});
test('rastreabilidade valida executor pytest e o identificador exato sem duplicar a mesma referência', () => {
  const estado = fixture();
  const entrega = ent(estado, 'MESA-X');
  const python = { arquivo: 'test/integracoes/test_worker.py', cenario: 'Classe::test_captura[ASIO]', executor: 'pytest' };
  const node = { arquivo: 'test/a.test.js', cenario: 'autorização e efeito' };
  const criterio = {
    id: 'PROVA-POR-LINGUAGEM', secao: 'docs/especificacoes/s.md#critérios', codigo: ['src/a.js'],
    testes: [node, python],
  };
  entrega.testes.push(python.arquivo);
  entrega.rastreabilidade = [criterio, { ...criterio, id: 'OUTRA-PROVA' }];
  assert.deepEqual(validarEstado(estado, opcoes), []);

  for (const alterado of [
    { ...python, executor: undefined }, { ...python, executor: 'shell' },
    { ...python, cenario: '::test_captura' }, { ...python, cenario: 'test_a\ntest_b' },
    { ...node, executor: 'pytest' },
  ]) {
    criterio.testes = [alterado];
    contem(validarEstado(estado, opcoes), 'executor compatível');
  }
  criterio.testes = [node, python, { ...python }];
  contem(validarEstado(estado, opcoes), 'referência de cenário duplicada');
});
test('nível ci sem ref de actions', () => {
  const erros = validar((e) => { Object.assign(ent(e, 'MESA-X'), { nivel: 'ci', evidencias: [{ tipo: 'ci', data: '2026-11-29', descricao: 'x', ref: 'https://exemplo.com/run' }] }); });
  contem(erros, 'exige evidência ci');
});
test('nível ci com ref de actions passa', () => {
  assert.deepEqual(validar((e) => { Object.assign(ent(e, 'MESA-X'), { nivel: 'ci', evidencias: [{ tipo: 'ci', data: '2026-11-29', descricao: 'x', ref: CI_REF }] }); }), []);
});
test('nível fisico sem evidência fisico', () => {
  contem(validar((e) => { Object.assign(ent(e, 'MESA-X'), { nivel: 'fisico', evidencias: [{ tipo: 'ci', data: '2026-11-29', descricao: 'x', ref: CI_REF }] }); }), 'exige evidência fisico');
});
test('liberado exige concluido', () => {
  const evid = [{ tipo: 'ci', data: '2026-11-29', descricao: 'x', ref: CI_REF }, { tipo: 'fisico', data: '2026-11-29', descricao: 'y' }];
  contem(validar((e) => { Object.assign(ent(e, 'MESA-X'), { nivel: 'liberado', evidencias: evid, revisao_aderencia: 'Contrato e testes revisados' }); }), 'liberado exige andamento concluido');
  assert.deepEqual(validar((e) => { Object.assign(ent(e, 'MESA-X'), { nivel: 'liberado', andamento: 'concluido', evidencias: evid, revisao_aderencia: 'Contrato e testes revisados' }); }), []);
});
test('liberação exige revisão e evidência real por padrão', () => {
  const ci = [{ tipo: 'ci', data: '2026-11-29', descricao: 'x', ref: CI_REF }];
  const erros = validar((e) => { Object.assign(ent(e, 'MESA-X'), { nivel: 'liberado', andamento: 'concluido', evidencias: ci }); });
  contem(erros, 'exige evidência fisico');
  contem(erros, 'exige revisão de aderência');
});
test('dispensa explícita justificada permite liberar componente sem validação real', () => {
  const ci = [{ tipo: 'ci', data: '2026-11-29', descricao: 'x', ref: CI_REF }];
  assert.deepEqual(validar((e) => { Object.assign(ent(e, 'MESA-X'), { nivel: 'liberado', andamento: 'concluido', evidencias: ci, dispensa_validacao_real: 'Componente local sem equipamento ou serviço externo', revisao_aderencia: 'Contrato e testes conferidos' }); }), []);
  contem(validar((e) => { Object.assign(ent(e, 'MESA-X'), { nivel: 'liberado', andamento: 'concluido', evidencias: ci, dispensa_validacao_real: ' ', revisao_aderencia: 'Revisado' }); }), 'exige evidência fisico');
  contem(validar((e) => { Object.assign(ent(e, 'MESA-X'), { nivel: 'fisico', evidencias: ci, dispensa_validacao_real: 'Sem equipamento' }); }), 'exige evidência fisico');
});
test('visão de entregas apresenta a dispensa e a revisão de aderência', () => {
  const e = fixture();
  Object.assign(ent(e, 'MESA-X'), { dispensa_validacao_real: 'Componente local', revisao_aderencia: 'Teste revisado' });
  const visao = gerarEntregas(e);
  assert.match(visao, /Dispensa de validação real.*Componente local/);
  assert.match(visao, /Revisão de aderência.*Teste revisado/);
});
test('níveis exigem spec, codigo e testes', () => {
  contem(validar((e) => { delete ent(e, 'BASE').spec; }), 'exige spec');
  contem(validar((e) => { delete ent(e, 'MESA-X').testes; }), 'exige testes');
  contem(validar((e) => { ent(e, 'MESA-X').codigo = []; }, { codigoFonte: [] }), 'exige codigo');
});
test('bloqueado sem bloqueio', () => contem(validar((e) => { ent(e, 'MESA-X').andamento = 'bloqueado'; }), 'exige bloqueio'));
test('criterio_promocao ausente', () => {
  contem(validar((e) => { delete ent(e, 'MESA-X').criterio_promocao; }), 'criterio_promocao');
  assert.deepEqual(validar((e) => { delete ent(e, 'MESA-X').criterio_promocao; ent(e, 'MESA-X').andamento = 'concluido'; }), []);
});
test('campo desconhecido', () => {
  contem(validar((e) => { ent(e, 'BASE').limitacao = ['x']; }), 'entregas[BASE].limitacao: campo desconhecido');
  contem(validar((e) => { e.extra = 1; }), 'estado.extra');
});
test('pendência resolvida sem resolucao', () => contem(validar((e) => { delete e.pendencias[1].resolucao; }), 'exige resolucao'));
test('datas inválidas', () => {
  contem(validar((e) => { e.atualizado_em = '2026-02-30'; }), 'atualizado_em');
  contem(validar((e) => { ent(e, 'MESA-X').evidencias[0].data = '30/11/2026'; }), 'evidencias[0].data');
});
test('texto obrigatório vazio', () => contem(validar((e) => { ent(e, 'BASE').titulo = ' '; }), 'entregas[BASE].titulo'));
test('estado não objeto', () => assert.deepEqual(validarEstado(null), ['estado: deve ser um objeto']));

test('geração é determinística e escapa pipes', () => {
  const e = fixture();
  assert.equal(gerarPlano(e), gerarPlano(structuredClone(e)));
  assert.equal(gerarPendencias(e), gerarPendencias(structuredClone(e)));
  const plano = gerarPlano(e);
  assert.ok(!plano.includes('\r'));
  assert.ok(plano.includes('Base \\| comum'));
  assert.ok(plano.includes('### M1 — Primeiro (em_andamento)'));
  assert.ok(plano.includes('[BASE](estado/entregas.md#base)'));
  const entregas = gerarEntregas(e);
  assert.equal(entregas, gerarEntregas(structuredClone(e)));
  assert.ok(entregas.includes('[src/a.js](../../src/a.js)'));
  assert.ok(entregas.includes('[docs/especificacoes/s.md](../especificacoes/s.md)'));
  assert.ok(entregas.includes('### BASE'));
  assert.ok(entregas.includes(`[${CI_REF}](${CI_REF})`));
  const pend = gerarPendencias(e);
  assert.ok(pend.includes('- [ ] **PU-01 — Testar mesa.** Ligar a mesa. _Bloqueia:_ MESA-X'));
  assert.ok(pend.includes('### Testes físicos'));
  assert.ok(pend.includes('- [x] **PU-02 — Decidir.** Escolhido em 2026-11-01'));
});

async function criarRaiz(t) {
  const raiz = await mkdtemp(path.join(os.tmpdir(), 'soundcraft-estado-'));
  t.after(() => rm(raiz, { recursive: true, force: true }));
  const md = (corpo = '# Doc\n') => `---\nnome: "Doc"\nresumo: "Fixture."\nstatus: "em_construcao"\nultima_alteracao: "2026-11-30"\nlinks_referencia: []\n---\n${corpo}`;
  const arquivos = {
    'src/a.js': 'export {};\n',
    'test/a.test.js': '\n',
    'README.md': md(),
    'AGENTS.md': md(),
    'docs/README.md': md('# Guia\n\nTexto do guia.\n\n<!-- inicio:eap-documentacao -->\n<!-- fim:eap-documentacao -->\n\nOutra seção.\n'),
    'docs/arquitetura.md': md(),
    'docs/historico/README.md': md(),
    'docs/estado/README.md': md('# Estado\n\n## EAP de implementação por documento\n'),
    'docs/especificacoes/s.md': md('## Situação atual\n\n- Estado: x\n- Integração: x\n- Validação: x\n'),
    'docs/estado/estado.json': `${JSON.stringify(fixture(), null, 2)}\n`,
  };
  for (const [rel, conteudo] of Object.entries(arquivos)) {
    await mkdir(path.dirname(path.join(raiz, rel)), { recursive: true });
    await writeFile(path.join(raiz, rel), conteudo, 'utf8');
  }
  return raiz;
}
const rodar = (raiz, ...args) => spawnSync(process.execPath, [script, '--raiz', raiz, ...args], { encoding: 'utf8' });

test('diagnóstico de planejamento não grava as vistas', async (t) => {
  const raiz = await criarRaiz(t);
  const resultado = rodar(raiz, '--planejamento');
  assert.equal(resultado.status, 0, resultado.stderr);
  assert.match(resultado.stdout, /M1 em foco.*PU-01/);
  await assert.rejects(readFile(path.join(raiz, 'docs/plano-de-execucao.md')), { code: 'ENOENT' });
});

test('listarCodigoFonte lista src/**/*.js com barras', async (t) => {
  const raiz = await criarRaiz(t);
  await mkdir(path.join(raiz, 'src/sub'), { recursive: true });
  await writeFile(path.join(raiz, 'src/sub/b.js'), '', 'utf8');
  await writeFile(path.join(raiz, 'src/sub/c.txt'), '', 'utf8');
  assert.deepEqual(listarCodigoFonte(raiz), ['src/a.js', 'src/sub/b.js']);
});

test('CLI gera arquivos, --check os aceita, aceita CRLF e detecta divergência', async (t) => {
  const raiz = await criarRaiz(t);
  const checarAntes = rodar(raiz, '--check');
  assert.equal(checarAntes.status, 1);
  assert.match(checarAntes.stderr, /docs\/plano-de-execucao\.md desatualizado: execute npm run estado/);

  const gerar = rodar(raiz);
  assert.equal(gerar.status, 0, gerar.stderr);
  assert.equal(rodar(raiz, '--check').status, 0);

  const plano = path.join(raiz, 'docs/plano-de-execucao.md');
  const gerado = await readFile(plano, 'utf8');
  await writeFile(plano, gerado.replaceAll('\n', '\r\n'), 'utf8');
  assert.equal(rodar(raiz, '--check').status, 0);

  await writeFile(plano, `${gerado}divergente\n`, 'utf8');
  const divergente = rodar(raiz, '--check');
  assert.equal(divergente.status, 1);
  assert.match(divergente.stderr, /plano-de-execucao\.md desatualizado/);
});

test('EAP gera nós por documento, agrega entregas únicas e confere somente o bloco gerado', async (t) => {
  const raiz = await criarRaiz(t);
  const readme = path.join(raiz, 'docs/README.md');
  const original = (await readFile(readme, 'utf8')).replaceAll('\n', '\r\n');
  const estado = fixture();
  const outro = 'docs/especificacoes/sub/nivel.md';
  const pendente = 'docs/especificacoes/sub/pendente.md';
  ent(estado, 'MESA-X').spec.push(outro);
  ent(estado, 'MESA-X').rastreabilidade = [{
    id: 'REPETIDO', secao: `${outro}#nível`, codigo: ['src/a.js'],
    testes: [{ arquivo: 'test/a.test.js', cenario: 'identifica o nível' }],
  }];
  ent(estado, 'BASE').spec.push(pendente);
  Object.assign(ent(estado, 'BASE'), {
    codigo: ['scripts/base.js'], testes: ['test/a.test.js'],
    rastreabilidade: [{
      id: 'REPETIDO', secao: `${pendente}#pendente`, codigo: ['scripts/base.js'],
      testes: [{ arquivo: 'test/a.test.js', cenario: 'encontra o pendente' }],
    }],
  });
  estado.entregas.push({ id: 'FORA', titulo: 'Descartada', area: 'infra', nivel: 'proposto', andamento: 'descartado', spec: [outro], justificativa_fora_marco: 'Caso independente para testar a EAP' });
  await mkdir(path.dirname(path.join(raiz, outro)), { recursive: true });
  await writeFile(path.join(raiz, outro), '# Nível\n', 'utf8');
  await writeFile(path.join(raiz, pendente), '# Pendente\r\n', 'utf8');
  await mkdir(path.join(raiz, 'scripts'), { recursive: true });
  await writeFile(path.join(raiz, 'scripts/base.js'), 'export {};\n', 'utf8');
  await writeFile(path.join(raiz, 'docs/Manual (mesa).pdf'), '', 'utf8');
  await writeFile(path.join(raiz, 'docs/imagem.png'), '', 'utf8');
  await writeFile(path.join(raiz, 'docs/estado/estado.json'), JSON.stringify(estado), 'utf8');
  await writeFile(readme, original, 'utf8');

  const gerar = rodar(raiz);
  assert.equal(gerar.status, 0, gerar.stderr);
  assert.equal(rodar(raiz, '--check').status, 0);
  const gerado = await readFile(readme, 'utf8');
  assert.ok(gerado.startsWith(original.split('<!-- inicio:')[0]));
  assert.ok(gerado.endsWith(`<!-- fim:${original.split('<!-- fim:')[1]}`));
  assert.match(gerado, /\*\*Total em docs\/\*\* — 50% \(1\/2\) · 2 critérios declarados/);
  assert.match(gerado, /<summary>especificacoes\/ — 50% \(1\/2\) · 2 critérios declarados<\/summary>/);
  assert.match(gerado, / {2}- \[nivel\.md\]\(especificacoes\/sub\/nivel\.md\) — 100% \(1\/1\) · 1 critério declarado/);
  assert.match(gerado, / {2}- \[pendente\.md\]\(especificacoes\/sub\/pendente\.md\) — 0% \(0\/1\) · 1 critério declarado/);
  assert.match(gerado, /\[Manual \(mesa\)\.pdf\]\(Manual%20%28mesa%29\.pdf\) — Sem entrega vinculada/);
  assert.match(gerado, /\[plano-de-execucao\.md\]\(plano-de-execucao\.md\)/);
  assert.doesNotMatch(gerado, /imagem\.png/);
  assert.equal(rodar(raiz).status, 0);
  assert.equal(await readFile(readme, 'utf8'), gerado);

  const editado = gerado.replace('Texto do guia.', 'Texto atualizado.');
  await writeFile(readme, editado, 'utf8');
  assert.equal(rodar(raiz, '--check').status, 0);
  await writeFile(readme, editado.replace('100% (1/1)', '0% (0/1)'), 'utf8');
  assert.match(rodar(raiz, '--check').stderr, /docs\/README\.md desatualizado/);
  assert.equal(rodar(raiz).status, 0);
  assert.equal(await readFile(readme, 'utf8'), editado);
});

test('EAP recusa marcadores ausentes sem sobrescrever o guia', async (t) => {
  const raiz = await criarRaiz(t);
  const readme = path.join(raiz, 'docs/README.md');
  const original = (await readFile(readme, 'utf8')).replace('<!-- fim:eap-documentacao -->', '');
  await writeFile(readme, original, 'utf8');
  const resultado = rodar(raiz);
  assert.equal(resultado.status, 1);
  assert.match(resultado.stderr, /docs\/README\.md: marcadores da EAP ausentes ou inválidos/);
  assert.equal(await readFile(readme, 'utf8'), original);
  await assert.rejects(readFile(path.join(raiz, 'docs/plano-de-execucao.md')));
});

test('CLI com estado inválido imprime erros e não gera', async (t) => {
  const raiz = await criarRaiz(t);
  const estado = fixture();
  estado.entregas[0].nivel = 'otimo';
  await writeFile(path.join(raiz, 'docs/estado/estado.json'), JSON.stringify(estado), 'utf8');
  const r = rodar(raiz);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /entregas\[BASE\]\.nivel: /);
  await assert.rejects(readFile(path.join(raiz, 'docs/plano-de-execucao.md')));
});

test('CLI com estado.json ausente falha com mensagem', async (t) => {
  const raiz = await criarRaiz(t);
  await rm(path.join(raiz, 'docs/estado/estado.json'));
  const r = rodar(raiz);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /estado\.json: arquivo ausente/);
});

test('os .md gerados passam em checkDocumentation', async (t) => {
  const raiz = await criarRaiz(t);
  assert.equal(rodar(raiz).status, 0);
  assert.deepEqual(await checkDocumentation(raiz), []);
});

test('plano detalha o marco atual em ordem com próximas ações e pendências abertas', () => {
  const e = fixture();
  const item = ent(e, 'MESA-X');
  item.proximo_passo = 'Conferir vínculo em simulação';
  item.pendencias_usuario = ['PU-01', 'PU-02'];
  const plano = gerarPlano(e);
  assert.match(plano, /\| Próximo passo \| Pendências abertas \|/);
  const linhas = plano.split('\n');
  const inicio = linhas.findIndex((l) => l.startsWith('### M1'));
  const m1 = linhas.slice(inicio, linhas.findIndex((l, i) => i > inicio && l.startsWith('### M2')));
  const mesa = m1.find((l) => l.startsWith('| [MESA-X]'));
  assert.match(mesa, /Conferir vínculo em simulação \| PU-01 \|$/);
  assert.ok(m1.findIndex((l) => l.startsWith('| [BASE]')) < m1.indexOf(mesa));
});
