import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { atualizarEapDocumentacao } from './eap-documentacao.js';
import { ancoras } from './markdown.js';
import { referenciaExecucaoCI, revisaoCompletaCI } from './verificar-evidencia-ci.js';

export const FORMATO = 'soundcraft.estado.v1';
export const AREAS = ['mesa', 'acesso', 'cadastros', 'persistencia', 'harness', 'voz', 'interfaces', 'instalacao', 'infra'];
export const NIVEIS = ['proposto', 'contrato', 'simulado', 'ci', 'fisico', 'liberado'];
export const ANDAMENTOS = ['proximo', 'em_andamento', 'bloqueado', 'pausado', 'concluido', 'descartado'];
export const ANDAMENTOS_MARCO = ['proximo', 'em_andamento', 'concluido'];
export const TIPOS_EVIDENCIA = ['ci', 'teste_local', 'fisico', 'documental'];
export const TIPOS_PENDENCIA = ['decisao', 'teste_fisico', 'acesso', 'informacao'];
export const ESTADOS_PENDENCIA = ['aberta', 'resolvida'];

const ROTULO_TIPO = { decisao: 'Decisões', teste_fisico: 'Testes físicos', acesso: 'Acesso', informacao: 'Informações' };
const ID_ENTREGA = /^[A-Z][A-Z0-9]*(-[A-Z0-9]+)*$/;
const ID_MARCO = /^M\d+$/;
const ID_PENDENCIA = /^PU-\d+$/;

// Recorte histórico anterior à regra de destinação. Reduzir ao classificar; não ampliar.
const ENTREGAS_SEM_MARCO_LEGADAS = new Set([
  'SOUNDCRAFT-CONEXAO', 'SOUNDCRAFT-PONTOS-ENVIO', 'SOUNDCRAFT-MUTE-ENVIO-ADAPTER',
  'SOUNDCRAFT-PAN', 'SOUNDCRAFT-PROCESSAMENTOS', 'SOUNDCRAFT-FX-PATCH-MATRIZ',
  'MESA-SIMULADA', 'MESA-FADER-ENVIO-SIMULADO', 'MESA-PREPOS-SIMULADO', 'ACL-CAMPOS',
  'PERSIST-PESSOAS', 'PERSIST-EQUIPES', 'PERSIST-EQUIPAMENTOS', 'CADASTRO-PESSOAS-EQUIPES',
  'CADASTRO-EQUIPAMENTOS', 'CADASTRO-EVENTOS', 'DOMINIO-PESSOAS', 'DOMINIO-EQUIPAMENTOS',
  'DOMINIO-EVENTOS', 'INTERFACE-WEB', 'HARNESS-PROPOSTA-MUTE', 'JEV-RETORNO-EXPERIMENTAL',
  'INSTALADOR', 'INFRA-GOVERNANCA', 'INFRA-GOVERNANCA-P0', 'INFRA-GOVERNANCA-P1-SKILLS',
  'INFRA-GOVERNANCA-P1-VALIDACAO', 'INFRA-GOVERNANCA-P2', 'INFRA-GOVERNANCA-P3', 'INFRA-CI',
  'INFRA-DOCS-CHECK', 'INFRA-HOOK-METAS', 'INFRA-ESTADO', 'INFRA-EAP-DOCS', 'INFRA-ADERENCIA',
  'INFRA-FRONTEIRAS', 'INFRA-ANCORAS', 'INFRA-SEGURANCA', 'INFRA-LINT', 'PILOTO-DIAG-PEDAL',
  'PILOTO-CAPTURA-PEDAL', 'PILOTO-MUTE-FALA', 'ORGANIZACAO-APLICACAO', 'SOUNDCRAFT-CONTROLES',
  'SOUNDCRAFT-CONTROLES-MESA', 'API-LOCAL', 'HOLYRICS-MODULO',
]);

const CAMPOS_RAIZ = ['formato', 'atualizado_em', 'limite_em_andamento', 'marcos', 'entregas', 'pendencias'];
const CAMPOS_MARCO = ['id', 'titulo', 'objetivo', 'criterio_saida', 'andamento', 'entregas'];
const CAMPOS_ENTREGA = ['id', 'titulo', 'area', 'nivel', 'andamento', 'depende_de', 'spec', 'codigo', 'testes', 'rastreabilidade', 'evidencias', 'limitacoes', 'bloqueio', 'criterio_promocao', 'proximo_passo', 'pendencias_usuario', 'dispensa_validacao_real', 'revisao_aderencia', 'justificativa_fora_marco'];
const CAMPOS_EVIDENCIA = ['id', 'tipo', 'data', 'descricao', 'ref', 'revisao'];
const CAMPOS_PENDENCIA = ['id', 'tipo', 'titulo', 'descricao', 'estado', 'resolucao'];

const texto = (v) => typeof v === 'string' && v.trim() !== '';
const objeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const marcoAtual = (marcos) => marcos.filter((m) => objeto(m) && m.andamento !== 'concluido')
  .sort((a, b) => Number(String(a.id).slice(1)) - Number(String(b.id).slice(1)))[0];
const aceito = (criterio) => Boolean(criterio?.aceite?.length);
/** Caminho relativo à raiz do repositório, com barras normais e sem sair dela. */
export const caminhoRelativo = (p) => !/^\/|^[a-z]:|\\/i.test(p) && !p.split('/').some((parte) => parte === '..' || parte === '.' || parte === '');

function referenciaDeTesteValida(teste, testes) {
  if (!objeto(teste) || Object.keys(teste).some((chave) => !['arquivo', 'cenario', 'executor'].includes(chave))
    || !texto(teste.arquivo) || !caminhoRelativo(teste.arquivo) || !testes.has(teste.arquivo)
    || !texto(teste.cenario) || /[\r\n]/.test(teste.cenario)) return false;
  if (teste.executor === undefined) return !teste.arquivo.endsWith('.py');
  return teste.executor === 'pytest' && teste.arquivo.startsWith('test/') && teste.arquivo.endsWith('.py')
    && !teste.arquivo.includes(':') && teste.cenario === teste.cenario.trim() && !teste.cenario.startsWith('::');
}

export function validarRastreabilidade(entrega) {
  if (entrega.rastreabilidade === undefined) return [];
  if (!Array.isArray(entrega.rastreabilidade)) return ['rastreabilidade: deve ser uma lista'];

  const erros = [];
  const ids = new Set();
  const spec = new Set(Array.isArray(entrega.spec) ? entrega.spec : []);
  const codigo = new Set(Array.isArray(entrega.codigo) ? entrega.codigo : []);
  const testes = new Set(Array.isArray(entrega.testes) ? entrega.testes : []);
  for (const [indice, criterio] of entrega.rastreabilidade.entries()) {
    const campo = `rastreabilidade[${indice}]`;
    if (!objeto(criterio) || Object.keys(criterio).some((chave) => !['id', 'secao', 'codigo', 'testes'].includes(chave))) {
      erros.push(`${campo}: deve conter id, secao, codigo e testes`);
      continue;
    }
    if (!texto(criterio.id) || !ID_ENTREGA.test(criterio.id) || ids.has(criterio.id)) erros.push(`${campo}.id: inválido ou duplicado`);
    ids.add(criterio.id);
    const secao = texto(criterio.secao) && /^(?<arquivo>[^#\r\n]+\.md)#[\p{L}\p{N}_-]+$/u.exec(criterio.secao);
    if (!secao || !caminhoRelativo(secao.groups.arquivo) || !spec.has(secao.groups.arquivo)) {
      erros.push(`${campo}.secao: deve apontar para uma âncora de spec da entrega`);
    }
    if (!Array.isArray(criterio.codigo) || !criterio.codigo.length || new Set(criterio.codigo).size !== criterio.codigo.length
      || criterio.codigo.some((arquivo) => !texto(arquivo) || !caminhoRelativo(arquivo) || !codigo.has(arquivo))) {
      erros.push(`${campo}.codigo: deve listar caminhos distintos de codigo da entrega`);
    }
    if (!Array.isArray(criterio.testes) || !criterio.testes.length
      || criterio.testes.some((teste) => !referenciaDeTesteValida(teste, testes))) {
      erros.push(`${campo}.testes: deve listar arquivo da entrega e nome do cenário com executor compatível`);
    } else if (new Set(criterio.testes.map(({ arquivo, cenario }) => JSON.stringify([arquivo, cenario]))).size !== criterio.testes.length) {
      erros.push(`${campo}.testes: referência de cenário duplicada`);
    }
  }
  return erros;
}

export function dataValida(valor) {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const d = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(d.valueOf()) && d.toISOString().slice(0, 10) === valor;
}

/** Lista todo arquivo src/**.js, com barras "/", em ordem determinística. */
export function listarCodigoFonte(raiz) {
  const resultado = [];
  const percorrer = (dir, prefixo) => {
    if (!existsSync(dir)) return;
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const rel = `${prefixo}/${e.name}`;
      if (e.isDirectory()) percorrer(path.join(dir, e.name), rel);
      else if (e.isFile() && e.name.endsWith('.js')) resultado.push(rel);
    }
  };
  percorrer(path.join(raiz, 'src'), 'src');
  return resultado.sort();
}

/** Valida o estado e devolve a lista de erros (vazia se válido). */
export function validarEstado(estado, { raiz = process.cwd(), existe, codigoFonte, ler } = {}) {
  const erros = [];
  const checaExiste = existe ?? ((p) => existsSync(path.join(raiz, p)));
  const lerTexto = ler ?? ((p) => readFileSync(path.join(raiz, p), 'utf8'));
  const ancorasPorArquivo = new Map();
  /** Âncoras de um Markdown do repositório; null quando ilegível (a existência é conferida à parte). */
  const ancorasDe = (p) => {
    if (!ancorasPorArquivo.has(p)) {
      let lidas = null;
      try { lidas = ancoras(lerTexto(p)); } catch { /* ilegível */ }
      ancorasPorArquivo.set(p, lidas);
    }
    return ancorasPorArquivo.get(p);
  };
  const erro = (caminho, msg) => erros.push(`${caminho}: ${msg}`);

  if (!objeto(estado)) return ['estado: deve ser um objeto'];

  const desconhecidos = (obj, permitidos, caminho) => {
    for (const k of Object.keys(obj)) if (!permitidos.includes(k)) erro(`${caminho}.${k}`, 'campo desconhecido');
  };
  const textoObrig = (obj, campo, caminho) => {
    if (!texto(obj[campo])) erro(`${caminho}.${campo}`, 'texto obrigatório não vazio');
  };
  const listaTextos = (obj, campo, caminho, { naoVazia = false } = {}) => {
    const v = obj[campo];
    if (v === undefined) {
      if (naoVazia) erro(`${caminho}.${campo}`, 'lista obrigatória não vazia');
      return [];
    }
    if (!Array.isArray(v) || v.some((x) => !texto(x))) { erro(`${caminho}.${campo}`, 'deve ser lista de textos não vazios'); return []; }
    if (naoVazia && v.length === 0) erro(`${caminho}.${campo}`, 'lista obrigatória não vazia');
    return v;
  };
  const enumeracao = (obj, campo, valores, caminho) => {
    if (!valores.includes(obj[campo])) erro(`${caminho}.${campo}`, `valor inválido (${JSON.stringify(obj[campo])}); permitidos: ${valores.join(', ')}`);
  };

  desconhecidos(estado, CAMPOS_RAIZ, 'estado');
  if (estado.formato !== FORMATO) erro('formato', `deve ser ${FORMATO}`);
  if (!dataValida(estado.atualizado_em)) erro('atualizado_em', 'data inválida (esperado AAAA-MM-DD)');
  const limite = estado.limite_em_andamento;
  const limiteOk = Number.isInteger(limite) && limite >= 1;
  if (!limiteOk) erro('limite_em_andamento', 'deve ser inteiro >= 1');
  for (const campo of ['marcos', 'entregas']) {
    if (!Array.isArray(estado[campo])) erro(campo, 'deve ser uma lista');
  }
  if (estado.pendencias !== undefined && !Array.isArray(estado.pendencias)) erro('pendencias', 'deve ser uma lista');

  const marcos = Array.isArray(estado.marcos) ? estado.marcos : [];
  const entregas = Array.isArray(estado.entregas) ? estado.entregas : [];
  const pendencias = Array.isArray(estado.pendencias) ? estado.pendencias : [];

  const idsEntrega = new Set();
  const idsMarco = new Set();
  const idsPend = new Set();
  const nome = (item, i) => (objeto(item) && texto(item.id) ? item.id : `#${i}`);

  const registra = (itens, padrao, conjunto, colecao) => itens.forEach((item, i) => {
    if (!objeto(item)) { erro(`${colecao}[#${i}]`, 'deve ser um objeto'); return; }
    if (!texto(item.id) || !padrao.test(item.id)) { erro(`${colecao}[${nome(item, i)}].id`, `id inválido (padrão ${padrao})`); return; }
    if (conjunto.has(item.id)) erro(`${colecao}[${item.id}].id`, 'id duplicado');
    conjunto.add(item.id);
  });
  registra(entregas, ID_ENTREGA, idsEntrega, 'entregas');
  registra(marcos, ID_MARCO, idsMarco, 'marcos');
  registra(pendencias, ID_PENDENCIA, idsPend, 'pendencias');

  // Marcos.
  const marcoDaEntrega = new Map();
  marcos.forEach((m, i) => {
    if (!objeto(m)) return;
    const c = `marcos[${nome(m, i)}]`;
    desconhecidos(m, CAMPOS_MARCO, c);
    textoObrig(m, 'titulo', c);
    textoObrig(m, 'objetivo', c);
    if (!Array.isArray(m.criterio_saida) || !m.criterio_saida.length) erro(`${c}.criterio_saida`, 'lista obrigatória não vazia');
    enumeracao(m, 'andamento', ANDAMENTOS_MARCO, c);
    for (const id of listaTextos(m, 'entregas', c)) {
      if (!idsEntrega.has(id)) erro(`${c}.entregas`, `entrega inexistente: ${id}`);
      else if (marcoDaEntrega.has(id)) erro(`${c}.entregas`, `entrega ${id} já pertence ao marco ${marcoDaEntrega.get(id)}`);
      else marcoDaEntrega.set(id, m.id);
    }
  });

  // Entregas.
  const donoCodigo = new Map();
  const codigoListado = new Set();
  let emAndamento = 0;
  const grafo = new Map();
  const evidenciasPorId = new Map();
  const atual = marcoAtual(marcos);
  entregas.forEach((e, i) => {
    if (!objeto(e)) return;
    const c = `entregas[${nome(e, i)}]`;
    desconhecidos(e, CAMPOS_ENTREGA, c);
    textoObrig(e, 'titulo', c);
    enumeracao(e, 'area', AREAS, c);
    enumeracao(e, 'nivel', NIVEIS, c);
    enumeracao(e, 'andamento', ANDAMENTOS, c);
    if (!marcoDaEntrega.has(e.id) && !texto(e.justificativa_fora_marco) && !ENTREGAS_SEM_MARCO_LEGADAS.has(e.id)) {
      erro(`${c}.justificativa_fora_marco`, 'entrega sem marco exige justificativa de independência');
    }
    if (e.andamento === 'em_andamento') {
      emAndamento++;
      textoObrig(e, 'proximo_passo', c);
      if (atual && marcoDaEntrega.get(e.id) !== atual.id && !texto(e.justificativa_fora_marco)) {
        erro(`${c}.justificativa_fora_marco`, `trabalho fora de ${atual.id} exige pedido ou impedimento documentado`);
      }
    }
    if (e.justificativa_fora_marco !== undefined && !texto(e.justificativa_fora_marco)) erro(c, 'justificativa_fora_marco deve ser texto não vazio');

    const deps = listaTextos(e, 'depende_de', c);
    if (texto(e.id)) grafo.set(e.id, deps);
    for (const d of deps) {
      if (!idsEntrega.has(d)) erro(`${c}.depende_de`, `entrega inexistente: ${d}`);
      else if (d === e.id) erro(`${c}.depende_de`, 'entrega depende de si mesma');
    }

    const caminhos = {};
    for (const campo of ['spec', 'codigo', 'testes']) {
      caminhos[campo] = listaTextos(e, campo, c);
      for (const p of caminhos[campo]) {
        if (!caminhoRelativo(p)) erro(`${c}.${campo}`, `caminho deve ser relativo à raiz, com "/" e sem "..": ${p}`);
        else if (!checaExiste(p)) erro(`${c}.${campo}`, `caminho inexistente: ${p}`);
      }
    }
    for (const p of caminhos.codigo) {
      codigoListado.add(p);
      if (donoCodigo.has(p) && donoCodigo.get(p) !== e.id) erro(`${c}.codigo`, `${p} já pertence à entrega ${donoCodigo.get(p)}`);
      else donoCodigo.set(p, e.id);
    }
    const errosRastro = validarRastreabilidade(e);
    for (const mensagem of errosRastro) erros.push(`${c}.${mensagem}`);
    if (!errosRastro.length) (e.rastreabilidade ?? []).forEach((criterio, j) => {
      const [arquivo, ancora] = criterio.secao.split('#');
      const lidas = checaExiste(arquivo) ? ancorasDe(arquivo) : null;
      if (lidas && !lidas.has(ancora)) erro(`${c}.rastreabilidade[${j}].secao`, `âncora inexistente em ${arquivo}: ${ancora}`);
    });

    listaTextos(e, 'limitacoes', c);
    for (const campo of ['bloqueio', 'criterio_promocao', 'proximo_passo', 'dispensa_validacao_real', 'revisao_aderencia']) {
      if (e[campo] !== undefined && !texto(e[campo])) erro(`${c}.${campo}`, 'deve ser texto não vazio quando informado');
    }

    let evidencias = [];
    if (e.evidencias !== undefined && !Array.isArray(e.evidencias)) erro(`${c}.evidencias`, 'deve ser uma lista');
    else evidencias = e.evidencias ?? [];
    evidencias.forEach((ev, j) => {
      const ce = `${c}.evidencias[${j}]`;
      if (!objeto(ev)) { erro(ce, 'deve ser um objeto'); return; }
      desconhecidos(ev, CAMPOS_EVIDENCIA, ce);
      if (ev.id !== undefined) {
        if (!texto(ev.id) || !ID_ENTREGA.test(ev.id) || evidenciasPorId.has(ev.id)) erro(ce, 'id de evidência inválido ou duplicado');
        else evidenciasPorId.set(ev.id, { entrega: e.id, evidencia: ev });
      }
      enumeracao(ev, 'tipo', TIPOS_EVIDENCIA, ce);
      if (!dataValida(ev.data)) erro(`${ce}.data`, 'data inválida (esperado AAAA-MM-DD)');
      textoObrig(ev, 'descricao', ce);
      if (ev.ref !== undefined && !texto(ev.ref)) erro(`${ce}.ref`, 'deve ser texto não vazio quando informado');
      if (ev.tipo === 'ci' && (ev.ref !== undefined || ev.revisao !== undefined) && !referenciaExecucaoCI(ev.ref)) {
        erro(`${ce}.ref`, 'deve apontar para uma execução do GitHub Actions');
      }
      if (ev.revisao !== undefined && (ev.tipo !== 'ci' || !revisaoCompletaCI(ev.revisao))) {
        erro(`${ce}.revisao`, 'deve ser um SHA Git completo e só se aplica à evidência de CI');
      }
    });
    const evObjetos = evidencias.filter(objeto);

    const nivel = NIVEIS.indexOf(e.nivel);
    if (nivel >= NIVEIS.indexOf('contrato') && caminhos.spec.length === 0) erro(`${c}.spec`, `nível ${e.nivel} exige spec não vazio`);
    if (nivel >= NIVEIS.indexOf('simulado')) {
      if (caminhos.codigo.length === 0) erro(`${c}.codigo`, `nível ${e.nivel} exige codigo não vazio`);
      if (caminhos.testes.length === 0) erro(`${c}.testes`, `nível ${e.nivel} exige testes não vazio`);
    }
    if (nivel >= NIVEIS.indexOf('ci')) {
      const ok = evObjetos.some((ev) => ev.tipo === 'ci' && referenciaExecucaoCI(ev.ref));
      if (!ok) erro(`${c}.evidencias`, `nível ${e.nivel} exige evidência ci com ref de execução do GitHub Actions (https://github.com/.../actions/runs/...)`);
    }
    if ((e.nivel === 'fisico' || (e.nivel === 'liberado' && !texto(e.dispensa_validacao_real)))
      && !evObjetos.some((ev) => ev.tipo === 'fisico')) erro(`${c}.evidencias`, `nível ${e.nivel} exige evidência fisico ou dispensa aplicável`);
    if (e.nivel === 'liberado' && e.andamento !== 'concluido') erro(`${c}.andamento`, 'nível liberado exige andamento concluido');
    if (e.nivel === 'liberado' && !texto(e.revisao_aderencia)) erro(`${c}.revisao_aderencia`, 'nível liberado exige revisão de aderência');

    if (e.andamento === 'bloqueado' && !texto(e.bloqueio)) erro(`${c}.bloqueio`, 'andamento bloqueado exige bloqueio não vazio');
    if (['simulado', 'ci', 'fisico'].includes(e.nivel) && !['concluido', 'descartado'].includes(e.andamento) && !texto(e.criterio_promocao)) {
      erro(`${c}.criterio_promocao`, `obrigatório em nível ${e.nivel} com andamento ${e.andamento}`);
    }

    const vinculadas = listaTextos(e, 'pendencias_usuario', c);
    for (const id of vinculadas) {
      if (!idsPend.has(id)) erro(`${c}.pendencias_usuario`, `pendência inexistente: ${id}`);
    }
    for (const campo of ['bloqueio', 'criterio_promocao', 'proximo_passo']) {
      if (!texto(e[campo])) continue;
      for (const id of new Set(e[campo].match(/\bPU-\d+\b/g))) {
        if (!vinculadas.includes(id)) erro(`${c}.${campo}`, `vincule ${id} em pendencias_usuario`);
      }
    }
  });

  marcos.forEach((m, i) => {
    if (!objeto(m)) return;
    const ids = Array.isArray(m.entregas) ? m.entregas : [];
    const c = `marcos[${nome(m, i)}]`;
    const criterios = new Set();
    if (Array.isArray(m.criterio_saida)) m.criterio_saida.forEach((item, j) => {
      const campo = `${c}.criterio_saida[${j}]`;
      if (m.andamento === 'concluido' && !aceito(item)) erro(campo, 'marco concluido exige aceite');
      if (texto(item)) return;
      if (!objeto(item)) { erro(campo, 'critério de saída inválido'); return; }
      desconhecidos(item, ['id', 'descricao', 'exige', 'aceite'], campo);
      textoObrig(item, 'descricao', campo);
      if (!texto(item.id) || !ID_ENTREGA.test(item.id) || criterios.has(item.id)) erro(campo, 'id de critério inválido ou duplicado');
      criterios.add(item.id);
      const exige = listaTextos(item, 'exige', campo);
      if (exige.some((tipo) => !TIPOS_EVIDENCIA.includes(tipo))) erro(campo, 'tipo de evidência inválido em exige');
      if (item.aceite === undefined) return;
      const refs = listaTextos(item, 'aceite', campo, { naoVazia: true });
      if (new Set(refs).size !== refs.length) erro(campo, 'aceite com evidência repetida');
      const tipos = new Set();
      for (const ref of refs) {
        const registro = evidenciasPorId.get(ref);
        if (!registro || !ids.includes(registro.entrega)) {
          erro(campo, `evidência ausente no marco: ${ref}`);
          continue;
        }
        const { tipo, ref: origem } = registro.evidencia;
        if (tipo === 'ci' && !referenciaExecucaoCI(origem)) erro(campo, `aceite de CI sem link de execução: ${ref}`);
        tipos.add(tipo);
      }
      for (const tipo of exige) if (!tipos.has(tipo)) erro(campo, `aceite exige evidência ${tipo}`);
    });
    const posteriores = new Set(ids);
    for (const id of ids) {
      posteriores.delete(id);
      for (const dep of grafo.get(id) ?? []) {
        if (posteriores.has(dep)) erro(`${c}.entregas`, `${id} deve vir depois de sua dependência ${dep}`);
        const marcoDependencia = marcoDaEntrega.get(dep);
        if (idsMarco.has(m.id) && idsMarco.has(marcoDependencia)
          && Number(marcoDependencia.slice(1)) > Number(m.id.slice(1))) {
          erro(`${c}.entregas`, `${id} depende de ${dep}, planejada no marco posterior ${marcoDependencia}`);
        }
      }

      if (m.andamento !== 'concluido') continue;
      const e = entregas.find((x) => objeto(x) && x.id === id);
      if (e && !['concluido', 'descartado'].includes(e.andamento)) erro(`${c}.andamento`, `marco concluido com entrega ${id} em ${e.andamento}`);
    }
  });

  if (limiteOk && emAndamento > limite) erro('limite_em_andamento', `${emAndamento} entregas em_andamento excedem o limite de ${limite}`);

  // Ciclos em depende_de.
  const marca = new Map();
  const pilha = [];
  const visita = (id) => {
    marca.set(id, 1);
    pilha.push(id);
    for (const d of grafo.get(id) ?? []) {
      if (d === id || !grafo.has(d)) continue;
      if (marca.get(d) === 1) erro(`entregas[${d}].depende_de`, `ciclo: ${[...pilha.slice(pilha.indexOf(d)), d].join(' -> ')}`);
      else if (!marca.has(d)) visita(d);
    }
    pilha.pop();
    marca.set(id, 2);
  };
  for (const id of [...grafo.keys()].sort()) if (!marca.has(id)) visita(id);

  // Pendências.
  pendencias.forEach((p, i) => {
    if (!objeto(p)) return;
    const c = `pendencias[${nome(p, i)}]`;
    desconhecidos(p, CAMPOS_PENDENCIA, c);
    enumeracao(p, 'tipo', TIPOS_PENDENCIA, c);
    textoObrig(p, 'titulo', c);
    textoObrig(p, 'descricao', c);
    enumeracao(p, 'estado', ESTADOS_PENDENCIA, c);
    if (p.resolucao !== undefined && !texto(p.resolucao)) erro(`${c}.resolucao`, 'deve ser texto não vazio quando informado');
    if (p.estado === 'resolvida' && !texto(p.resolucao)) erro(`${c}.resolucao`, 'pendência resolvida exige resolucao');
  });

  // Código órfão.
  const fonte = codigoFonte ?? (raiz ? listarCodigoFonte(raiz) : []);
  for (const f of fonte) if (!codigoListado.has(f)) erro('codigo', `código órfão: ${f}`);

  return erros;
}

// ---------- Geração ----------

const celula = (v) => String(v ?? '').replaceAll('|', '\\|').replace(/\r?\n/g, ' ').trim();
const tabela = (cab, linhas) => [`| ${cab.join(' | ')} |`, `| ${cab.map(() => '---').join(' | ')} |`, ...linhas.map((l) => `| ${l.map(celula).join(' | ')} |`)].join('\n');
/** Célula com link markdown já montado (não escapa os colchetes). */
const linkCelula = (id) => ({ toString: () => idNoPlano(id) });
const porId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
/** Caminho relativo à raiz convertido em link relativo a docs/estado/, onde fica entregas.md. */
const aoEstado = (p) => (p.startsWith('docs/estado/') ? p.slice(12) : p.startsWith('docs/') ? `../${p.slice(5)}` : `../../${p}`);
const link = (p) => `[${p}](${encodeURI(aoEstado(p))})`;
const links = (ps) => ps.map(link).join(', ');
const ehUrl = (v) => /^https?:\/\//i.test(v);
/** Âncora gerada pelo GitHub para um título contendo apenas o ID. */
const ancora = (id) => id.toLowerCase();
const idNoPlano = (id) => `[${id}](estado/entregas.md#${ancora(id)})`;

function cabecalho(nome, resumo, data, refs) {
  return ['---', `nome: ${JSON.stringify(nome)}`, `resumo: ${JSON.stringify(resumo)}`, 'status: "em_construcao"', `ultima_alteracao: ${JSON.stringify(data)}`, `links_referencia: ${JSON.stringify(refs)}`, '---'].join('\n');
}

export function diagnosticarPlanejamento(estado) {
  const mapa = new Map(estado.entregas.map((e) => [e.id, e]));
  const atual = marcoAtual(estado.marcos);
  const linhas = estado.marcos.map((m) => {
    const escopo = (m.entregas ?? []).map((id) => mapa.get(id)).filter((e) => e.andamento !== 'descartado');
    const contar = (predicado) => escopo.filter(predicado).length;
    return [m.id, escopo.length, contar((e) => NIVEIS.indexOf(e.nivel) >= NIVEIS.indexOf('simulado')),
      contar((e) => e.andamento === 'concluido'), contar((e) => e.nivel === 'liberado'),
      contar((e) => e.rastreabilidade?.length), contar((e) => e.andamento === 'bloqueado'),
      `${m.criterio_saida.filter(aceito).length}/${m.criterio_saida.length}`];
  });
  const resumo = tabela(['Marco', 'Entregas', 'Implementadas', 'Concluídas', 'Liberadas', 'Com rastreabilidade', 'Bloqueadas', 'Critérios aceitos'], linhas);
  const itens = [resumo, 'Implementada indica nível simulado ou superior. As colunas se sobrepõem. O aceite exige revisão das evidências de cada critério.'];
  const emMarco = new Set(estado.marcos.flatMap((m) => m.entregas ?? []));
  const legado = estado.entregas.filter((e) => ENTREGAS_SEM_MARCO_LEGADAS.has(e.id)
    && !emMarco.has(e.id) && !texto(e.justificativa_fora_marco));
  if (legado.length) itens.push(`Entregas legadas sem marco e sem justificativa (${legado.length}) — ${legado.map((e) => e.id).join(', ')}.`);
  if (atual) {
    const abertas = new Set((estado.pendencias ?? []).filter((p) => p.estado === 'aberta').map((p) => p.id));
    const escopo = (atual.entregas ?? []).map((id) => mapa.get(id)).filter((e) => !['descartado', 'concluido'].includes(e.andamento));
    const pus = new Set(escopo.flatMap((e) => e.pendencias_usuario ?? []).filter((id) => abertas.has(id)));
    const semRastro = escopo.filter((e) => e.codigo?.length && !e.rastreabilidade?.length);
    itens.push(`**${atual.id} em foco** · Pendências abertas vinculadas ao trabalho restante — ${[...pus].sort().join(', ') || 'nenhuma'}.`);
    if (semRastro.length) itens.push(`Entregas com código ainda sem critérios rastreados em ${atual.id} — ${semRastro.map((e) => e.id).join(', ')}.`);
  }
  return itens.join('\n\n');
}

function linhaCriterio(criterio) {
  if (texto(criterio)) return `- [ ] ${criterio}`;
  const detalhe = aceito(criterio) ? `Aceite em ${criterio.aceite.join(', ')}`
    : criterio.exige?.length ? `Evidência exigida — ${criterio.exige.join(', ')}` : '';
  return `- [${aceito(criterio) ? 'x' : ' '}] **${criterio.id}** — ${criterio.descricao}${detalhe ? ` (${detalhe})` : ''}`;
}

export function gerarPlano(estado) {
  const entregas = estado.entregas ?? [];
  const mapa = new Map(entregas.map((e) => [e.id, e]));
  const out = [];
  out.push(cabecalho('Plano de execução', 'Marcos, frentes em andamento, bloqueios e próximos passos da reconstrução, gerados a partir de docs/estado/estado.json.', estado.atualizado_em,
    ['estado/estado.json', 'estado/README.md', 'estado/entregas.md', 'suas-pendencias.md', 'arquitetura.md', 'historico/README.md']));
  out.push('# Plano de execução');
  out.push('Arquivo gerado por `npm run estado` a partir de [estado.json](estado/estado.json); não editar à mão. Formato em [estado/README.md](estado/README.md). Detalhes, evidências e limitações de cada entrega em [estado/entregas.md](estado/entregas.md); o que depende de você em [suas-pendencias.md](suas-pendencias.md).');

  out.push('## Indicadores por marco', diagnosticarPlanejamento(estado));
  const andamento = entregas.filter((e) => e.andamento === 'em_andamento').sort(porId);
  out.push(`## Em andamento\n\nLimite: ${estado.limite_em_andamento} simultâneas (${andamento.length} em andamento).`);
  out.push(andamento.length ? tabela(['ID', 'Título', 'Nível', 'Próximo passo'], andamento.map((e) => [linkCelula(e.id), e.titulo, e.nivel, e.proximo_passo ?? ''])) : 'Nenhuma.');

  const bloqueados = entregas.filter((e) => e.andamento === 'bloqueado').sort(porId);
  out.push('## Bloqueados');
  out.push(bloqueados.length ? tabela(['ID', 'Título', 'Bloqueio', 'Pendências do usuário'], bloqueados.map((e) => [linkCelula(e.id), e.titulo, e.bloqueio ?? '', (e.pendencias_usuario ?? []).join(', ')])) : 'Nenhuma.');

  const atual = marcoAtual(estado.marcos ?? []);
  const abertas = new Set((estado.pendencias ?? []).filter((p) => p.estado === 'aberta').map((p) => p.id));
  out.push('## Marcos');
  for (const m of estado.marcos ?? []) {
    const bloco = [`### ${m.id} — ${m.titulo} (${m.andamento})`, m.objetivo, '**Critérios de saída:**', m.criterio_saida.map(linhaCriterio).join('\n')];
    const ids = m.entregas ?? [];
    const colunas = ['ID', 'Título', 'Nível', 'Andamento'];
    const detalhar = m === atual;
    if (detalhar) colunas.push('Próximo passo', 'Pendências abertas');
    if (ids.length) bloco.push(tabela(colunas, ids.map((id) => {
      const entrega = mapa.get(id);
      const linha = [linkCelula(id), entrega?.titulo, entrega?.nivel, entrega?.andamento];
      if (detalhar) linha.push(entrega?.proximo_passo ?? entrega?.bloqueio ?? '',
        (entrega?.pendencias_usuario ?? []).filter((pu) => abertas.has(pu)).join(', '));
      return linha;
    })));
    out.push(bloco.join('\n\n'));
  }

  const emMarco = new Set((estado.marcos ?? []).flatMap((m) => m.entregas ?? []));
  const proximos = entregas.filter((e) => e.andamento === 'proximo' && !emMarco.has(e.id)).sort(porId);
  out.push('## Próximos fora de marcos');
  out.push(proximos.length ? tabela(['ID', 'Título', 'Nível', 'Depende de'], proximos.map((e) => [linkCelula(e.id), e.titulo, e.nivel, (e.depende_de ?? []).join(', ')])) : 'Nenhuma.');
  return `${out.join('\n\n')}\n`;
}

export function gerarEntregas(estado) {
  const entregas = estado.entregas ?? [];
  const out = [];
  out.push(cabecalho('Entregas', 'Todas as entregas com nível, evidências, limitações e próximos passos, geradas a partir de docs/estado/estado.json.', estado.atualizado_em,
    ['estado.json', 'README.md', '../plano-de-execucao.md']));
  out.push('# Entregas');
  out.push('Arquivo gerado por `npm run estado` a partir de [estado.json](estado.json); não editar à mão. Visão resumida no [plano de execução](../plano-de-execucao.md).');

  const ordenadas = [...entregas].sort((a, b) => AREAS.indexOf(a.area) - AREAS.indexOf(b.area) || porId(a, b));
  out.push('## Resumo por área');
  for (const area of AREAS) {
    const doArea = ordenadas.filter((e) => e.area === area);
    if (!doArea.length) continue;
    out.push(`### Área ${area}\n\n${tabela(['ID', 'Título', 'Nível', 'Andamento'], doArea.map((e) => [{ toString: () => `[${e.id}](#${ancora(e.id)})` }, e.titulo, e.nivel, e.andamento]))}`);
  }

  out.push('## Detalhes');
  for (const e of ordenadas) {
    const l = [`### ${e.id}`, ''];
    const item = (rotulo, valor) => { if (valor !== undefined && valor !== '') l.push(`- **${rotulo}:** ${valor}`); };
    item('Título', e.titulo);
    item('Nível/andamento', `${e.nivel} / ${e.andamento}`);
    item('Depende de', (e.depende_de ?? []).join(', '));
    item('Trabalho fora do marco', e.justificativa_fora_marco);
    item('Especificação', links(e.spec ?? []));
    item('Código', links(e.codigo ?? []));
    item('Testes', links(e.testes ?? []));
    if (e.rastreabilidade?.length) {
      item('Critérios rastreados', e.rastreabilidade.map(({ id, secao }) => `[${id}](${encodeURI(aoEstado(secao))})`).join(', '));
    }
    if ((e.evidencias ?? []).length) {
      l.push('- **Evidências:**');
      for (const ev of e.evidencias) {
        const ref = ev.ref ? ` (${ehUrl(ev.ref) ? `[${ev.ref}](${ev.ref})` : `\`${ev.ref}\``})` : '';
        const revisao = ev.revisao ? ` · revisão \`${ev.revisao}\`` : '';
        l.push(`  - ${ev.id ? `**${ev.id}** · ` : ''}${ev.data} — ${ev.tipo}: ${ev.descricao}${ref}${revisao}`);
      }
    }
    if ((e.limitacoes ?? []).length) {
      l.push('- **Limitações:**');
      for (const x of e.limitacoes) l.push(`  - ${x}`);
    }
    item('Critério de promoção', e.criterio_promocao);
    item('Dispensa de validação real', e.dispensa_validacao_real);
    item('Revisão de aderência', e.revisao_aderencia);
    item('Próximo passo', e.proximo_passo);
    item('Bloqueio', e.bloqueio);
    out.push(l.join('\n'));
  }
  return `${out.join('\n\n')}\n`;
}

export function gerarPendencias(estado) {
  const pend = estado.pendencias ?? [];
  // Derivado de entregas[].pendencias_usuario, a única fonte da relação.
  const bloqueiaPor = (id) => (estado.entregas ?? []).filter((e) => (e.pendencias_usuario ?? []).includes(id)).map((e) => e.id).sort();
  const out = [];
  out.push(cabecalho('Suas pendências', 'Ações e decisões que dependem do usuário, geradas a partir de docs/estado/estado.json.', estado.atualizado_em, ['estado/estado.json', 'plano-de-execucao.md']));
  out.push('# Suas pendências');
  out.push('Arquivo gerado por `npm run estado` a partir de [estado.json](estado/estado.json); não editar à mão. Entregas em [plano-de-execucao.md](plano-de-execucao.md).');
  out.push('## Abertas');
  const abertas = pend.filter((p) => p.estado === 'aberta');
  if (!abertas.length) out.push('Nenhuma.');
  for (const tipo of TIPOS_PENDENCIA) {
    const doTipo = abertas.filter((p) => p.tipo === tipo).sort(porId);
    if (!doTipo.length) continue;
    const linhas = doTipo.map((p) => {
      const bloqueia = bloqueiaPor(p.id);
      return `- [ ] **${p.id} — ${p.titulo}.** ${p.descricao}${bloqueia.length ? ` _Bloqueia:_ ${bloqueia.join(', ')}` : ''}`;
    });
    out.push(`### ${ROTULO_TIPO[tipo]}\n\n${linhas.join('\n')}`);
  }
  out.push('## Resolvidas');
  const resolvidas = pend.filter((p) => p.estado === 'resolvida').sort(porId);
  out.push(resolvidas.length ? resolvidas.map((p) => `- [x] **${p.id} — ${p.titulo}.** ${p.resolucao}`).join('\n') : 'Nenhuma.');
  return `${out.join('\n\n')}\n`;
}

// ---------- CLI ----------

export const ARQUIVOS_GERADOS = [
  { arquivo: 'docs/plano-de-execucao.md', gerar: gerarPlano },
  { arquivo: 'docs/estado/entregas.md', gerar: gerarEntregas },
  { arquivo: 'docs/suas-pendencias.md', gerar: gerarPendencias },
];

/** Recorte de uma entrega para consulta. Sem `completo`, evidências e cenários viram contagem. */
export function recortarEntrega(estado, id, { completo = false } = {}) {
  const entrega = estado.entregas.find((e) => e.id === id);
  if (!entrega) return null;
  const { rastreabilidade = [], evidencias = [], ...resto } = entrega;
  const marcos = estado.marcos.filter((m) => m.entregas?.includes(id)).map((m) => m.id);
  const pendencias = (estado.pendencias ?? []).filter((p) => p.estado === 'aberta' && entrega.pendencias_usuario?.includes(p.id));
  return {
    ...resto, marcos, pendencias_abertas: pendencias,
    rastreabilidade: completo ? rastreabilidade : rastreabilidade.map((c) => ({ id: c.id, secao: c.secao, cenarios: c.testes.length })),
    evidencias: completo ? evidencias : { total: evidencias.length, ultima: evidencias.at(-1)?.data },
  };
}

export function executar(argv, raiz) {
  const saida = [];
  const erros = [];
  let estado;
  try { estado = JSON.parse(readFileSync(path.join(raiz, 'docs/estado/estado.json'), 'utf8')); } catch (e) {
    return { codigo: 1, saida, erros: [`docs/estado/estado.json: ${e.code === 'ENOENT' ? 'arquivo ausente' : `JSON inválido: ${e.message}`}`] };
  }
  const invalidos = validarEstado(estado, { raiz });
  if (invalidos.length) return { codigo: 1, saida, erros: invalidos };
  const consulta = argv.indexOf('--entrega');
  if (consulta >= 0) {
    const id = argv[consulta + 1];
    if (!id || id.startsWith('--')) return { codigo: 1, saida, erros: ['Falta valor para --entrega'] };
    const recorte = recortarEntrega(estado, id, { completo: argv.includes('--completo') });
    if (recorte) return { codigo: 0, saida: [JSON.stringify(recorte, null, 1)], erros };
    const parecidas = estado.entregas.map((e) => e.id).filter((e) => e.includes(id.toUpperCase()));
    return { codigo: 1, saida, erros: [`Entrega não encontrada: ${id}.${parecidas.length ? ` Parecidas: ${parecidas.join(', ')}` : ''}`] };
  }
  if (argv.includes('--planejamento')) return { codigo: 0, saida: [diagnosticarPlanejamento(estado)], erros };

  const arquivoReadme = 'docs/README.md';
  let readme;
  try { readme = readFileSync(path.join(raiz, arquivoReadme), 'utf8'); } catch (e) {
    return { codigo: 1, saida, erros: [`${arquivoReadme}: ${e.code === 'ENOENT' ? 'arquivo ausente' : e.message}`] };
  }
  const readmeGerado = atualizarEapDocumentacao(readme, raiz, estado.entregas,
    NIVEIS.slice(NIVEIS.indexOf('simulado')), ARQUIVOS_GERADOS.map(({ arquivo }) => arquivo));
  if (readmeGerado === null) return { codigo: 1, saida, erros: [`${arquivoReadme}: marcadores da EAP ausentes ou inválidos`] };

  const check = argv.includes('--check');
  const lf = (s) => s.replace(/\r\n/g, '\n');
  const vistas = [...ARQUIVOS_GERADOS, { arquivo: arquivoReadme, gerar: () => readmeGerado }];
  for (const { arquivo, gerar } of vistas) {
    const esperado = gerar(estado);
    const destino = path.join(raiz, arquivo);
    if (check) {
      let atual = null;
      try { atual = readFileSync(destino, 'utf8'); } catch { /* ausente */ }
      if (atual === null || lf(atual) !== lf(esperado)) erros.push(`${arquivo} desatualizado: execute npm run estado`);
    } else writeFileSync(destino, esperado, 'utf8');
  }
  if (!erros.length) saida.push(check ? 'Estado: válido e vistas geradas atualizadas.' : 'Estado: vistas geradas.');
  return { codigo: erros.length ? 1 : 0, saida, erros };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const argv = process.argv.slice(2);
  const i = argv.indexOf('--raiz');
  if (i >= 0 && (!argv[i + 1] || argv[i + 1].startsWith('--'))) { console.error('Falta valor para --raiz'); process.exit(1); }
  const raiz = path.resolve(i >= 0 ? argv[i + 1] : path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
  const r = executar(argv, raiz);
  for (const l of r.saida) console.log(l);
  for (const l of r.erros) console.error(l);
  process.exitCode = r.codigo;
}
