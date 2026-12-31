/**
 * Tabela única dos vínculos entre cadastros (docs/especificacoes/aplicacao/vinculos-cadastro.md). Declara dono,
 * campos que guardam os IDs e os dois lados de cada relação; as consultas de ficha leem daqui nos dois sentidos.
 * Cada relação é `referencia` ou `embutida` (só existe dentro do pai, o lado com `dono`); as coleções embutidas
 * que não ligam dois cadastros ficam em `EMBUTIDAS`. O nome de cada link sai dos campos de `IDENTIDADE`.
 * Funções puras sobre o retrato `{ mesa, equipamentos, conexoesPortas, fontesNoMixer,
 * retornosNoMixer, cadastros }`. A tabela não
 * decide permissão nem regra de negócio: a gravação continua nos casos de uso de cada relação.
 */

import { etapasDoEvento } from "../eventos/etapa.js";

const lado = (tipo, chave, rotulo, edicao, operacao, extras) => Object.freeze({
  tipo, chave, rotulo, edicao, dono: false, multipla: true, ...(operacao ? { operacao } : {}), ...extras,
});
const DONO = Object.freeze({ dono: true });
const relacao = (dados) => Object.freeze({ tipo: "referencia", colunas: [], ...dados });
/** Coluna da linha; `referencia` diz o tipo de cadastro quando o valor é link. */
const coluna = (chave, rotulo, referencia) => Object.freeze({ chave, rotulo, ...(referencia ? { referencia } : {}) });

/** Campos que formam o nome do link; `desempate` só entra quando há homônimo, e o ID, quando ainda não distingue. */
export const IDENTIDADE = Object.freeze({
  pessoa: { campos: ["nome"] }, papel: { campos: ["nome"] }, equipe: { campos: ["nome"] },
  evento: { campos: ["nome"] }, etapa: { campos: ["nome"] },
  equipamento: { campos: ["nome"], desempate: ["cor", "modelo"] },
  canal: { campos: ["numero", "fonte"] }, entrada_computador: { campos: ["nome"] },
});
const par = (a, b, dados = {}) => ({ a, b, ...dados });
const eventos = ({ cadastros }) => cadastros.eventos;
const participantes = (retrato) => eventos(retrato).flatMap((evento) =>
  evento.participantes.map((participante) => ({ evento, participante })));

const vinculosDasEtapas = (retrato, campo, montar) => eventos(retrato).flatMap(({ id, etapas }) =>
  etapasDoEvento(id, etapas ?? []).flatMap((etapa) =>
    (etapa[campo] ?? []).map((item) => montar(item, id, etapa.nome))));

export const RELACOES = Object.freeze([
  relacao({
    id: "pessoa-evento", dono: "evento.participantes", tipo: "embutida",
    colunas: [coluna("papeis", "Papéis", "papel"), coluna("retornoDigital", "Retorno digital")],
    campos: ["cadastros.eventos[].participantes[].pessoa"],
    lados: [lado("pessoa", "eventos", "Eventos de que participa", "seletor", "pessoa_vincular_eventos"),
      lado("evento", "participantes", "Pessoas", "seletor", "evento_vincular_pessoas", DONO)],
    pares: (retrato) => participantes(retrato).map(({ evento, participante: { pessoa, papeis, retornoDigital } }) =>
      par(pessoa, evento.id, { papeis, retornoDigital })),
  }),
  relacao({
    id: "pessoa-equipamento", dono: "pessoa.equipamentos",
    campos: ["cadastros.pessoas[].equipamentos[]"],
    lados: [lado("pessoa", "equipamentos", "Equipamentos que pode usar", "seletor", "pessoa_vincular_equipamentos", DONO),
      lado("equipamento", "pessoas", "Pessoas que podem usar", "seletor", "equipamento_vincular_pessoas")],
    pares: ({ cadastros }) => cadastros.pessoas.flatMap(({ id, equipamentos }) =>
      equipamentos.map((equipamento) => par(id, equipamento))),
  }),
  relacao({
    id: "pessoa-papel", dono: "pessoa.papeis",
    campos: ["cadastros.pessoas[].papeis[]"],
    lados: [lado("pessoa", "papeis", "Papéis habituais", "seletor", "pessoa_vincular_papeis", DONO),
      lado("papel", "pessoas", "Pessoas com este papel habitual", "seletor", "papel_vincular_pessoas")],
    pares: ({ cadastros }) => cadastros.pessoas.flatMap(({ id, papeis }) => papeis.map((papel) => par(id, papel))),
  }),
  relacao({
    id: "pessoa-equipe", dono: "equipe.integrantes", tipo: "embutida",
    colunas: [coluna("papeis", "Papel habitual", "papel")],
    campos: ["cadastros.equipes[].integrantes[].pessoa", "cadastros.equipes[].integrantes[].papeis[]"],
    lados: [lado("pessoa", "equipes", "Equipes", "seletor", "pessoa_vincular_equipes"),
      lado("equipe", "pessoas", "Integrantes", "seletor", "equipe_vincular_pessoas", DONO)],
    pares: ({ cadastros }) => cadastros.equipes.flatMap(({ id, integrantes }) =>
      integrantes.map(({ pessoa, papeis }) => par(pessoa, id, { papeis }))),
  }),
  relacao({
    id: "equipamento-evento", dono: "evento.usosEquipamento", tipo: "embutida",
    colunas: [coluna("pessoa", "Participante", "pessoa"), coluna("canal", "Canal")],
    campos: ["cadastros.eventos[].usosEquipamento[].equipamento", "cadastros.eventos[].usosEquipamento[].participante"],
    lados: [lado("equipamento", "eventos", "Eventos em que é usado", "leitura"),
      lado("evento", "usos", "Equipamentos em uso", "formulario", "evento_adicionar_equipamento", DONO)],
    pares: (retrato) => eventos(retrato).flatMap((evento) => evento.usosEquipamento.map((uso) => par(
      uso.equipamento, evento.id, { uso: uso.id, canal: uso.canal,
        pessoa: evento.participantes.find(({ id }) => id === uso.participante)?.pessoa }))),
  }),
  relacao({
    id: "papel-evento", dono: "evento.participantes[].papeis", colunas: [coluna("pessoa", "Pessoa", "pessoa")],
    campos: ["cadastros.eventos[].participantes[].papeis[]"],
    lados: [lado("papel", "eventos", "Quem exerce em cada evento", "leitura"),
      lado("evento", "papeis", "Papéis no evento", "formulario", "evento_definir_papeis", DONO)],
    pares: (retrato) => participantes(retrato).flatMap(({ evento, participante: { pessoa, papeis } }) =>
      papeis.map((papel) => par(papel, evento.id, { pessoa }))),
  }),
  relacao({
    id: "papel-etapa", dono: "evento.etapas[].perfis",
    colunas: [coluna("etapa", "Etapa"), coluna("perfil", "Perfil", "papel")],
    campos: ["cadastros.eventos[].etapas[].perfis[].papel"],
    lados: [lado("papel", "perfisPorEtapa", "Perfis por etapa", "leitura"),
      lado("evento", "perfisEtapa", "Perfis das etapas", "formulario", "evento_etapa_definir_perfil", DONO)],
    pares: (retrato) => vinculosDasEtapas(retrato, "perfis", ({ papel, perfil }, evento, etapa) =>
      papel === undefined ? undefined : par(papel, evento, { etapa, perfil })).filter(Boolean),
  }),
  relacao({
    id: "perfil-etapa", dono: "evento.etapas[].perfis",
    colunas: [coluna("etapa", "Etapa"), coluna("papel", "Papel", "papel"), coluna("pessoa", "Pessoa", "pessoa")],
    campos: ["cadastros.eventos[].etapas[].perfis[].perfil"],
    lados: [lado("papel", "papeisPorEtapa", "Papéis por etapa", "leitura"),
      lado("evento", "papeisEtapa", "Papéis das etapas", "formulario", "evento_etapa_definir_perfil", DONO)],
    pares: (retrato) => vinculosDasEtapas(retrato, "perfis", ({ papel, pessoa, perfil }, evento, etapa) =>
      par(perfil, evento, { etapa, papel, pessoa })),
  }),
  relacao({
    id: "pessoa-etapa", dono: "evento.etapas[].perfis",
    colunas: [coluna("etapa", "Etapa"), coluna("perfil", "Perfil", "papel")],
    campos: ["cadastros.eventos[].etapas[].perfis[].pessoa"],
    lados: [lado("pessoa", "perfisProprios", "Perfis próprios por etapa", "leitura"),
      lado("evento", "perfisDasPessoas", "Perfis próprios das pessoas", "formulario", "evento_etapa_definir_perfil", DONO)],
    pares: (retrato) => vinculosDasEtapas(retrato, "perfis", ({ pessoa, perfil }, evento, etapa) =>
      pessoa === undefined ? undefined : par(pessoa, evento, { etapa, perfil })).filter(Boolean),
  }),
  relacao({
    id: "mesa-etapa", dono: "evento.etapas[].configuracoes",
    colunas: [coluna("etapa", "Etapa"), coluna("posicao", "Posição"), coluna("tipo", "Tipo"),
      coluna("show", "Show"), coluna("nome", "Nome")],
    campos: ["cadastros.eventos[].etapas[].configuracoes[].mesa"],
    lados: [lado("equipamento", "configuracoesPorEtapa", "Configurações por etapa", "leitura"),
      lado("evento", "configuracoesEtapa", "Configurações das etapas", "formulario",
        "evento_etapa_vincular_configuracao", DONO)],
    pares: (retrato) => vinculosDasEtapas(retrato, "configuracoes", ({ mesa, ...dados }, evento, etapa) =>
      par(mesa, evento, { etapa, ...dados })),
  }),
  relacao({
    id: "equipamento-entrada-mesa", dono: "fontesNoMixer",
    colunas: [coluna("porta", "Porta"), coluna("entrada", "Entrada física"), coluna("canais", "Canais")],
    campos: ["fontesNoMixer[].equipamento"],
    lados: [lado("equipamento", "entradaMesa", "Entrada na mesa", "formulario", "vinculo_entrada_definir", DONO),
      lado("equipamento", "fontesDaMesa", "Equipamentos ligados à mesa", "leitura")],
    pares: ({ mesa, fontesNoMixer }) => fontesNoMixer.map(({ equipamento, porta, entradaFisica, canaisMesaInformados }) =>
      par(equipamento, mesa, { porta, entrada: entradaFisica, canais: canaisMesaInformados })),
  }),
  relacao({
    id: "equipamento-retorno-mesa", dono: "retornosNoMixer",
    colunas: [coluna("auxiliares", "Auxiliares")],
    campos: ["retornosNoMixer[].equipamento"],
    lados: [lado("equipamento", "retornoMesa", "Retorno na mesa", "formulario", "vinculo_retorno_definir", DONO),
      lado("equipamento", "retornosDaMesa", "Retornos alimentados pela mesa", "leitura")],
    pares: ({ mesa, retornosNoMixer = [] }) => retornosNoMixer.map(({ equipamento, auxiliares }) =>
      par(equipamento, mesa, { auxiliares })),
  }),
  relacao({
    id: "pessoa-entrada-computador", dono: "cadastros.vinculosEntradaComputador",
    colunas: [coluna("api", "API"), coluna("via", "Via"), coluna("canal", "Canal")],
    campos: ["cadastros.vinculosEntradaComputador[].pessoa"],
    lados: [lado("pessoa", "entradaComputador", "Entrada de áudio do computador", "formulario", "entrada_computador_definir",
      { dono: true, multipla: false }),
      lado("entrada_computador", "pessoas", "Pessoas nesta entrada", "leitura")],
    pares: ({ cadastros }) => (cadastros.vinculosEntradaComputador ?? [])
      .map(({ pessoa, dispositivo, api, via, canalMesa }) => par(pessoa, dispositivo, { api, via, canal: canalMesa })),
  }),
  relacao({
    id: "equipamento-equipamento", dono: "conexoesPortas",
    colunas: [coluna("porta", "Porta"), coluna("portaDestino", "Porta de destino")],
    campos: ["conexoesPortas[].extremidadeA.equipamento", "conexoesPortas[].extremidadeB.equipamento"],
    lados: [lado("equipamento", "conexoes", "Conexões entre portas", "formulario", "conexao_portas_conectar"),
      lado("equipamento", "conexoes", "Conexões entre portas", "formulario", "conexao_portas_conectar")],
    pares: ({ conexoesPortas }) => conexoesPortas.map(({ extremidadeA: a, extremidadeB: b }) =>
      par(a.equipamento, b.equipamento, { portaA: a.porta, portaB: b.porta })),
  }),
]);

/** Campos que guardam ID de outro cadastro e não são vínculo entre fichas, cada um com o motivo. */
export const EXCECOES_RELACAO = Object.freeze({
  "cadastros.pessoasInativas[]": "situação do próprio registro, não vínculo",
  "cadastros.equipamentosInativos[]": "situação do próprio registro, não vínculo",
  "cadastros.eventos[].participantes[].evento": "repete o evento dono do participante",
  "cadastros.eventos[].usosEquipamento[].evento": "repete o evento dono do uso",
  "cadastros.eventos[].etapas[].evento": "repete o evento dono da etapa",
  "cadastros.ultimoEvento": "seleção do evento atual, estado da aplicação",
  "cadastros.selecaoEvento.evento": "seleção do evento atual, estado da aplicação",
  "cadastros.etapaAtual.evento": "etapa atual, estado da aplicação",
  "cadastros.etapaAtual.etapa": "etapa atual, estado da aplicação",
  "cadastros.ocorrencias[].evento": "datas do evento, geridas pelas telas do calendário",
  "cadastros.trocasEvento.observado.evento": "histórico de trocas do evento atual",
  "cadastros.trocasEvento.pendentes[].anterior.evento": "histórico de trocas do evento atual",
  "cadastros.trocasEvento.pendentes[].novo.evento": "histórico de trocas do evento atual",
  "cadastros.acl.regras[].contexto": "concessão de acesso, gerida na área de acessos",
  "cadastros.acl.regras[].papel": "concessão de acesso, gerida na área de acessos",
  "cadastros.acl.politicaEntradaPadrao": "perfil da entrada administrativa, gerido na área de acessos",
  "cadastros.acl.regras[].escopo.mesa": "concessão de acesso, gerida na área de acessos",
  "cadastros.conexoesMesa[].mesa": "configuração de rede da própria mesa",
  "cadastros.patchesMesa[].mesa": "patch da própria mesa",
  "cadastros.entradaUsbMesa.mesa": "dispositivo USB da própria mesa neste computador",
  "cadastros.registroVoz.consentimentos[].pessoa": "consentimento de gravação da própria pessoa, gerido em Dados da voz",
  "musicos[].papeis[]": "músico local do levantamento, separado do cadastro de pessoas",
  "musicos[].equipamentos[]": "músico local do levantamento, separado do cadastro de pessoas",
  "escolhasRetorno[].equipamento": "escolha de retorno do levantamento, feita por músico local e não por pessoa",
  "escolhasRetorno[].medusa": "escolha de retorno do levantamento, feita por músico local e não por pessoa",
  "retornosDeOuvido[].medusa": "topologia do retorno no levantamento, sem cadastro do outro lado",
});

const embutida = (dados) => Object.freeze({ tipo: "embutida", multipla: true, edicao: "formulario", ...dados });
const equipamentoDe = ({ equipamentos }, id) => equipamentos.find((item) => item.id === id);

/**
 * Coleções que só existem dentro do pai e não ligam dois cadastros. `linhas(retrato, id)` devolve `undefined`
 * quando o registro não tem a coleção.
 */
export const EMBUTIDAS = Object.freeze([
  embutida({ id: "evento-etapa", pai: "evento", chave: "etapas", rotulo: "Etapas", registro: "etapa",
    operacao: "evento_etapa_criar", colunas: [coluna("atual", "Atual")],
    linhas: ({ cadastros }, id) => etapasDoEvento(id, cadastros.eventos.find((item) => item.id === id).etapas ?? [])
      .map(({ id: etapa, nome }) => ({ id: etapa, rotulo: nome })) }),
  embutida({ id: "evento-ocorrencia", pai: "evento", chave: "ocorrencias", rotulo: "Datas", registro: "ocorrencia",
    operacao: "evento_ocorrencia_criar", colunas: [coluna("inicio", "Início"), coluna("fim", "Fim")],
    linhas: ({ cadastros }, id) => (cadastros.ocorrencias ?? []).filter(({ evento }) => evento === id)
      .map(({ id: ocorrencia, inicio, fim }) => ({ id: ocorrencia, rotulo: inicio, inicio, fim })) }),
  embutida({ id: "equipamento-porta", pai: "equipamento", chave: "portas", rotulo: "Portas", registro: "porta",
    edicao: "leitura", colunas: [coluna("funcao", "Função"), coluna("ligada", "Porta ligada", "equipamento")],
    linhas: (retrato, id) => (equipamentoDe(retrato, id).portas ?? []).map((porta) => {
      const codigo = porta.codigo ?? porta.id;
      const ligada = retrato.conexoesPortas.flatMap(({ extremidadeA: a, extremidadeB: b }) => [[a, b], [b, a]])
        .filter(([minha]) => minha.equipamento === id && minha.porta === codigo).map(([, outra]) => outra.equipamento);
      return { id: codigo, rotulo: porta.nome ?? codigo, funcao: porta.funcaoAudio, ligada };
    }) }),
  embutida({ id: "mesa-conexao-rede", pai: "equipamento", chave: "conexaoRede", rotulo: "Conexão de rede",
    registro: "conexao_rede", multipla: false, operacao: "conexao_mesa_salvar",
    colunas: [coluna("endereco", "Endereço"), coluna("adapter", "Adapter")],
    linhas: ({ mesa, cadastros }, id) => (id === mesa ? (cadastros.conexoesMesa ?? []).filter((item) => item.mesa === id)
      .map(({ endereco, adapter }) => ({ id, rotulo: endereco, endereco, adapter })) : undefined) }),
]);

const listaDoTipo = ({ equipamentos, cadastros }, tipo) => ({ pessoa: cadastros.pessoas, equipamento: equipamentos,
  evento: cadastros.eventos, papel: cadastros.papeis, equipe: cadastros.equipes })[tipo];
const nomeDe = (item) => item.nome ?? item.modelo ?? item.id;
const mesmoTexto = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Nome do link pelos campos de identidade, comparado com os demais cadastros do mesmo tipo. */
function rotuloDe(lista, tipo, item) {
  const homonimos = lista.filter((outro) => outro !== item && mesmoTexto(nomeDe(outro), nomeDe(item)));
  if (!homonimos.length) return nomeDe(item);
  const detalhado = (alvo) => {
    const detalhes = (IDENTIDADE[tipo].desempate ?? []).map((campo) => alvo[campo]).filter(Boolean);
    return detalhes.length ? `${nomeDe(alvo)} (${detalhes.join(", ")})` : nomeDe(alvo);
  };
  const rotulo = detalhado(item);
  return homonimos.some((outro) => mesmoTexto(detalhado(outro), rotulo)) ? `${rotulo} · ${item.id}` : rotulo;
}

/** Cadastro pelo ID: `id`, `rotulo` (identidade), `ativo`, `nome` e, no equipamento, `tipo`. */
export function registroDoCadastro(retrato, tipo, id) {
  if (tipo === "entrada_computador") return { id, rotulo: id, ativo: true, nome: id };
  const lista = listaDoTipo(retrato, tipo);
  const item = lista?.find((candidato) => candidato.id === id);
  if (!item) return undefined;
  const { pessoasInativas, equipamentosInativos } = retrato.cadastros;
  const inativos = { pessoa: pessoasInativas, equipamento: equipamentosInativos }[tipo];
  return { id, rotulo: rotuloDe(lista, tipo, item), ativo: !inativos?.includes(id), nome: nomeDe(item),
    ...(item.tipo === undefined ? {} : { tipo: item.tipo }) };
}

/** O link que seletor, campo de referência e tabela mostram. */
export function linkDoCadastro(retrato, tipo, id) {
  const { rotulo = id, ativo = false } = registroDoCadastro(retrato, tipo, id) ?? {};
  return { id, rotulo, ativo };
}

/** As mesmas referências da etapa na consulta e na ficha do evento. */
export function vinculosDaEtapa(retrato, etapa) {
  return {
    perfis: (etapa.perfis ?? []).map(({ papel, pessoa, perfil }) => ({
      ...(pessoa === undefined ? { papel: linkDoCadastro(retrato, "papel", papel) }
        : { pessoa: linkDoCadastro(retrato, "pessoa", pessoa) }),
      perfil: linkDoCadastro(retrato, "papel", perfil),
    })),
    configuracoes: (etapa.configuracoes ?? []).map((item) => ({
      ...item, mesa: linkDoCadastro(retrato, "equipamento", item.mesa),
    })),
  };
}

/** Canal pelo número e, quando há uma fonte ligada a ele, o nome dela. */
export function rotuloDoCanal(retrato, numero) {
  const fontes = retrato.fontesNoMixer.filter(({ canaisMesaInformados }) => canaisMesaInformados?.includes(numero))
    .map(({ equipamento }) => linkDoCadastro(retrato, "equipamento", equipamento).rotulo);
  return fontes.length ? `${numero} · ${[...new Set(fontes)].join(", ")}` : String(numero);
}

/**
 * Relações do tipo, cada uma com os vínculos do registro. A mesma função lê o sentido direto e o inverso:
 * muda só o lado de partida.
 */
export function vinculosDoRegistro(retrato, tipo, id) {
  return RELACOES.flatMap((definicao) => {
    const secoes = new Map();
    definicao.lados.forEach((partida, indice) => {
      if (partida.tipo !== tipo) return;
      const secao = secoes.get(partida.chave) ?? { relacao: definicao.id, tipo: definicao.tipo,
        colunas: definicao.colunas, lado: partida, outro: definicao.lados[1 - indice].tipo, vinculos: [] };
      secoes.set(partida.chave, secao);
      for (const { a, b, ...atributos } of definicao.pares(retrato)) {
        const [origem, destino] = indice === 0 ? [a, b] : [b, a];
        if (origem !== id) continue;
        const meus = atributos.portaA === undefined ? atributos : { ...atributos,
          porta: indice === 0 ? atributos.portaA : atributos.portaB,
          portaDestino: indice === 0 ? atributos.portaB : atributos.portaA };
        delete meus.portaA;
        delete meus.portaB;
        secao.vinculos.push({ id: destino, ...meus });
      }
    });
    return [...secoes.values()];
  });
}
