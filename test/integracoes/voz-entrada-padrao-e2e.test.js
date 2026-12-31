import assert from "node:assert/strict";
import test from "node:test";
import { criarLacoCadastroVoz, limitesDeVozDoAmbiente } from "../../src/composicao/voz-cadastro.js";
import { criarLacoVozMesa } from "../../src/composicao/voz-mesa.js";
import { escutarMicrofones } from "../../src/composicao/voz-residente.js";
import { escutarPalavraDeAviso } from "../../src/aplicacao/casos-de-uso/voz/escutar-palavra-de-aviso.js";
import { criarDetectorDeFala } from "../../src/dominio/voz/detector-de-fala.js";
import { criarCapturadorAudio } from "../../src/integracoes/captura-porta.js";
import { LIMITES, preparar, responder } from "../fixtures/voz-cadastro-cli.js";
import { acao, FIM, LIMITES as LIMITES_MESA, preparar as prepararMesa } from "../fixtures/voz-laco-cli.js";
import { fala, pcm } from "../fixtures/audio-sintetico.js";

function selecionar(banco, via = 3) {
  const revisao = banco.acesso.revisaoAtual();
  assert.equal(banco.acesso.definirEntradaAdministrativa({ dispositivo: "Interface", api: "ASIO", via,
    papel: "administrador", revisao }).estado, "alterada");
}

test("VOZ-ENTRADA-PADRAO: via sem pessoa usa ACL configurada e perde acesso ao mudar evento", async (t) => {
  const { banco } = await preparar(t);
  banco.calendario.encerrar({});
  const politica = banco.acesso.consultarPoliticaEntradaPadrao();
  banco.acesso.definirPoliticaEntradaPadrao({ papel: "administrador", revisao: politica.revisao });
  selecionar(banco);
  const ator = Object.freeze({ tipo: "entrada", dispositivo: "Interface", api: "ASIO", via: 3, microfone: "mic" });
  const vinculo = { via: 3, ator, canalMesa: 3 };
  const historico = [];
  const laco = criarLacoCadastroVoz({ banco, limites: limitesDeVozDoAmbiente(LIMITES), limiteBytes: 65536,
    abrirRegistro: async () => async (dados) => historico.push(dados) });
  const interpretar = async (nome) => {
    const roteiro = ["pessoa_cadastrar", { nome }, "fim"];
    return laco.interpretar({ pessoa: undefined, vinculo, texto: `cadastra ${nome}`, autorizarJev: true,
      prazoMs: 5000, pedidoId: `cadastro-${nome}`, conferirOrigem: () => true,
      conferirEntrada: (origem) => origem === ator ? { situacao: "sem_pessoa", revisao: "via-1" } : undefined }, {
      obterCredencial: () => "credencial-de-teste",
      fetchImpl: async (_url, { body }) => Response.json(responder(JSON.parse(body), roteiro.shift())),
    });
  };
  const primeiro = await interpretar("Maria Souza");
  assert.ok(primeiro.comando, JSON.stringify(primeiro));
  assert.equal((await laco.executar(primeiro.comando)).estado, "concluido");
  assert.equal(banco.pessoas.consultarPessoa("maria-souza").nome, "Maria Souza");
  assert.equal(historico[0].pessoa_id, undefined);
  const pendente = await interpretar("Maria Oliveira");
  banco.calendario.selecionar("ev-voz");
  const recusada = await laco.executar(pendente.comando);
  assert.notEqual(recusada.estado, "concluido");
  assert.equal(banco.pessoas.consultarPessoa("maria-oliveira"), undefined);
  const noEvento = await interpretar("Maria Soares");
  assert.ok(noEvento.comando, JSON.stringify(noEvento));
  assert.equal((await laco.executar(noEvento.comando)).estado, "concluido");
  assert.equal(banco.pessoas.consultarPessoa("maria-soares").nome, "Maria Soares");
  banco.calendario.encerrar({});
  const antiga = await interpretar("Maria Lima");
  banco.calendario.selecionar("ev-voz");
  banco.calendario.encerrar({});
  assert.notEqual((await laco.executar(antiga.comando)).estado, "concluido");
  assert.equal(banco.pessoas.consultarPessoa("maria-lima"), undefined);
});

test("VOZ-ENTRADA-PADRAO: via sem pessoa controla a mesa simulada pela ACL", async (t) => {
  const c = await prepararMesa(t, { semEvento: true, sobrescritas: { mgmask: 0 } });
  c.banco.conexaoMesa.salvar({ mesa: "mesa-topologia", endereco: `127.0.0.1:${c.porta}`, adapter: "fork-fixado", revisao: 0 });
  const politica = c.banco.acesso.consultarPoliticaEntradaPadrao();
  c.banco.acesso.definirPoliticaEntradaPadrao({ papel: "administrador", revisao: politica.revisao });
  selecionar(c.banco);
  const { laco, falha, encerrar } = await criarLacoVozMesa({ banco: c.banco, mesa: "mesa-topologia", ambiente: LIMITES_MESA });
  assert.equal(falha, undefined);
  t.after(encerrar);
  const ator = Object.freeze({ tipo: "entrada", dispositivo: "Interface", api: "ASIO", via: 3, microfone: "mic" });
  const roteiro = [...acao("grupo_mute_mesa", { grupo: "2", mute: "k1" }), ...FIM];
  const escolha = await laco.interpretar({ pessoa: undefined, vinculo: { via: 3, ator }, texto: "liga o grupo de mute 2",
    autorizarJev: true, prazoMs: 5000, pedidoId: "grupo-sem-pessoa", conferirOrigem: () => true,
    conferirEntrada: (origem) => origem === ator ? { situacao: "sem_pessoa", revisao: "via-1" } : undefined }, {
    obterCredencial: () => "credencial-de-teste", fetchImpl: async () => Response.json(roteiro.shift()),
  });
  assert.ok(escolha.comando, JSON.stringify(escolha));
  const resultado = await laco.executar(escolha.comando);
  assert.equal(resultado.estado, "aplicado_simulado", JSON.stringify(resultado));
  assert.deepEqual(await c.escritas(), ["3:::SETD^mgmask^2"]);
});

test("VOZ-ENTRADA-PADRAO: ator de entrada ajusta mute e nível no envio simulado", async (t) => {
  const c = await prepararMesa(t, { semEvento: true, sobrescritas: { "i.0.aux.8.mute": 0, "i.0.aux.8.value": 0.5 } });
  c.banco.conexaoMesa.salvar({ mesa: "mesa-topologia", endereco: `127.0.0.1:${c.porta}`, adapter: "fork-fixado", revisao: 0 });
  c.banco.equipamentos.cadastrarEquipamento({ id: "violao", nome: "Violão", tipo: "instrumento",
    portas: [{ codigo: "saida", nome: "Saída", funcaoAudio: "saida" }] });
  c.banco.equipamentos.cadastrarEquipamento({ id: "fone", nome: "Fone verde", tipo: "fone",
    portas: [{ codigo: "entrada", nome: "Entrada", funcaoAudio: "entrada" }] });
  c.banco.vinculosEntrada.definir({ mesa: "mesa-topologia", equipamento: "violao", porta: "saida", entrada: 1, canal: 1, revisao: 0 });
  c.banco.vinculosRetorno.definir({ mesa: "mesa-topologia", equipamento: "fone", auxiliares: [9], revisao: 1 });
  const politica = c.banco.acesso.consultarPoliticaEntradaPadrao();
  c.banco.acesso.definirPoliticaEntradaPadrao({ papel: "administrador", revisao: politica.revisao });
  selecionar(c.banco);
  const { laco, falha, encerrar } = await criarLacoVozMesa({ banco: c.banco, mesa: "mesa-topologia", ambiente: LIMITES_MESA });
  assert.equal(falha, undefined);
  t.after(encerrar);
  const ator = Object.freeze({ tipo: "entrada", dispositivo: "Interface", api: "ASIO", via: 3, microfone: "mic" });
  const pedir = async (texto, roteiro) => {
    const escolha = await laco.interpretar({ pessoa: undefined, vinculo: { via: 3, ator }, texto,
      autorizarJev: true, prazoMs: 5000, pedidoId: texto, conferirOrigem: () => true,
      conferirEntrada: (origem) => origem === ator ? { situacao: "sem_pessoa", revisao: "via-1" } : undefined }, {
      obterCredencial: () => "credencial-de-teste", fetchImpl: async () => Response.json(roteiro.shift()),
    });
    assert.ok(escolha.comando, JSON.stringify(escolha));
    return laco.executar(escolha.comando);
  };
  assert.equal((await pedir("silencia o Violão no Fone verde",
    [...acao("definir_mute", { canal: "c1", destino: "d1", estado: "silenciar" }), ...FIM])).estado, "aplicado_simulado");
  assert.equal((await pedir("aumenta cinco no Violão no Fone verde",
    [...acao("ajustar_nivel", { canal: "c1", destino: "d1", direcao: "aumentar", quantidade: "5" }), ...FIM])).estado,
  "aplicado_simulado");
  const escritas = await c.escritas();
  assert.equal(escritas[0], "3:::SETD^i.0.aux.8.mute^1");
  assert.match(escritas[1], /^3:::SETD\^i\.0\.aux\.8\.value\^/);
});

test("VOZ-ENTRADA-PADRAO: desativar política durante confirmação impede efeito", async (t) => {
  const { banco } = await preparar(t);
  banco.calendario.encerrar({});
  banco.pessoas.cadastrarPessoa({ id: "maria-souza", nome: "Maria Souza" });
  const politica = banco.acesso.consultarPoliticaEntradaPadrao();
  banco.acesso.definirPoliticaEntradaPadrao({ papel: "administrador", revisao: politica.revisao });
  selecionar(banco);
  const ator = Object.freeze({ tipo: "entrada", dispositivo: "Interface", api: "ASIO", via: 3, microfone: "mic" });
  const laco = criarLacoCadastroVoz({ banco, limites: limitesDeVozDoAmbiente(LIMITES), limiteBytes: 65536,
    abrirRegistro: async () => async () => {} });
  const roteiro = ["pessoa_inativar", { id: "Maria Souza" }, "fim"];
  const escolha = await laco.interpretar({ pessoa: undefined, vinculo: { via: 3, ator }, texto: "inativa Maria Souza",
    autorizarJev: true, prazoMs: 5000, pedidoId: "politica-revogada", conferirOrigem: () => true,
    conferirEntrada: (origem) => origem === ator ? { situacao: "sem_pessoa", revisao: "via-1" } : undefined }, {
    obterCredencial: () => "credencial-de-teste", fetchImpl: async (_url, { body }) => Response.json(responder(JSON.parse(body), roteiro.shift())),
  });
  const resultado = await laco.executar(escolha.comando, undefined, undefined, async () => {
    banco.acesso.definirPoliticaEntradaPadrao({ papel: null, revisao: banco.acesso.revisaoAtual() });
    return true;
  });
  assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "contexto_obsoleto"]);
  assert.equal(banco.pessoas.estaAtiva("maria-souza"), true);
});

test("VOZ-ENTRADA-PADRAO: escuta sem pessoa chega ao efeito autorizado na mesa simulada", async (t) => {
  const c = await prepararMesa(t, { semEvento: true, sobrescritas: { mgmask: 0 } });
  c.banco.conexaoMesa.salvar({ mesa: "mesa-topologia", endereco: `127.0.0.1:${c.porta}`, adapter: "fork-fixado", revisao: 0 });
  const politica = c.banco.acesso.consultarPoliticaEntradaPadrao();
  c.banco.acesso.definirPoliticaEntradaPadrao({ papel: "administrador", revisao: politica.revisao });
  selecionar(c.banco, 1);
  const { laco, falha, encerrar } = await criarLacoVozMesa({ banco: c.banco, mesa: "mesa-topologia", ambiente: LIMITES_MESA });
  assert.equal(falha, undefined);
  t.after(encerrar);
  const entradaUsbMesa = { mesa: "mesa-topologia", dispositivo: "Interface", api: "ASIO" };
  const entradas = [{ identificador: "simulada", nome: "Interface", api: "ASIO", canais: 1 }];
  let entregar;
  const backend = {
    async listar() { return entradas; },
    async abrir({ canais, formato }, { aoQuadros }) {
      entregar = aoQuadros;
      return { formato: { ...formato, canais: canais.length }, iniciar() {}, async fechar() {} };
    },
  };
  const roteiro = [...acao("grupo_mute_mesa", { grupo: "2", mute: "k1" }), ...FIM];
  const eventos = [];
  const residente = escutarPalavraDeAviso({ autorizarLocal: true, autorizarJev: true, maximoNaFila: 8,
    esperaMaximaMs: 1000, origem: "simulacao" }, {
    vinculos: { consultar: () => ({ vinculos: [], entradaUsbMesa, evento: "evento-padrao", revisoes: [1],
      origens: [{ microfone: "mic", via: 1, situacao: "sem_pessoa" }] }) },
    descoberta: { listar: () => criarCapturadorAudio({ backend }).listarEntradas() },
    criarCapturador: () => criarCapturadorAudio({ backend }), criarDetector: criarDetectorDeFala,
    declarado: () => undefined, palavra: () => "mesa de som", eventoAtual: () => "evento-padrao",
    autorizarEntradaPadrao: () => ({ habilitada: true, revisao: "politica-1",
      entradas: [{ dispositivo: "Interface", api: "ASIO", via: 1 }] }),
    transcrever: async () => ({ estado: "transcrito", texto: "mesa de som, liga o grupo de mute 2" }),
    interpretar: (pedido) => laco.interpretar({ ...pedido, autorizarJev: true, prazoMs: 5000 }, {
      obterCredencial: () => "credencial-de-teste", fetchImpl: async () => Response.json(roteiro.shift()),
    }),
    executar: (comando, sinal) => laco.executar(comando, sinal),
    abrirHistorico: async () => async () => {}, novoId: () => "entrada-sem-pessoa", agora: () => 0,
    aoEvento: (evento) => { eventos.push(evento); return true; },
  });
  t.after(() => residente.encerrar());
  assert.equal((await residente.iniciar()).estado, "escutando");
  const audio = Buffer.concat([fala(1000), pcm(900)]);
  let sequencia = 0;
  for (let inicio = 0; inicio < audio.length; inicio += 3200) {
    entregar({ sequencia: ++sequencia, perda: false, dados: audio.subarray(inicio, inicio + 3200) });
  }
  await residente.ocioso();
  assert.deepEqual(await c.escritas(), ["3:::SETD^mgmask^2"]);
  assert.ok(eventos.some(({ tipo, estado }) => tipo === "pedido" && estado === "aplicado_simulado"));
});

test("VOZ-ENTRADA-PADRAO: início não cria nem reativa a política de entrada", async (t) => {
  const c = await prepararMesa(t, { semEvento: true });
  c.banco.servicoVoz.definir({ revisao: 0, passo: 5 });
  const ambiente = { ...LIMITES_MESA, SOUNDCRAFT_PYTHON: "python-falso", SOUNDCRAFT_PARAKEET_MODELO: "modelo-falso",
    TYPESAFE_API_KEY: "credencial-de-teste" };
  const iniciar = () => escutarMicrofones({ mesa: c.mesa, cadastro: false }, {
    banco: c.banco, ambiente, segredos: { presente: () => false, ler: () => null },
    criarSessao: () => ({ iniciar: async () => ({ estado: "pronto" }), encerrar: async () => {} }),
    criarBackend: () => ({ listar: async () => [] }),
  });
  assert.equal(c.banco.acesso.consultarPoliticaEntradaPadrao().configurada, false);
  await iniciar();
  const inicial = c.banco.acesso.consultarPoliticaEntradaPadrao();
  assert.deepEqual([inicial.configurada, inicial.papel, inicial.entradas], [false, null, []]);
  c.banco.acesso.definirPoliticaEntradaPadrao({ papel: null, revisao: inicial.revisao });
  const desativada = c.banco.acesso.consultarPoliticaEntradaPadrao();
  await iniciar();
  assert.deepEqual(c.banco.acesso.consultarPoliticaEntradaPadrao(), desativada);
});
