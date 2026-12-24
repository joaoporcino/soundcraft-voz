/**
 * Tabela única dos vínculos entre cadastros (docs/especificacoes/aplicacao/vinculos-cadastro.md). Declara dono,
 * campos que guardam os IDs e os dois lados de cada relação; as consultas de ficha leem daqui nos dois sentidos.
 * Funções puras sobre o retrato `{ mesa, equipamentos, conexoesPortas, fontesNoMixer, cadastros }`. A tabela não
 * decide permissão nem regra de negócio: a gravação continua nos casos de uso de cada relação.
 */

const lado = (tipo, chave, rotulo, edicao, operacao) => Object.freeze({
  tipo, chave, rotulo, edicao, ...(operacao ? { operacao } : {}),
});
const relacao = (dados) => Object.freeze(dados);
const par = (a, b, dados = {}) => ({ a, b, ...dados });
const eventos = ({ cadastros }) => cadastros.eventos;
const participantes = (retrato) => eventos(retrato).flatMap((evento) =>
  evento.participantes.map((participante) => ({ evento, participante })));

export const RELACOES = Object.freeze([
  relacao({
    id: "pessoa-evento", dono: "evento.participantes",
    campos: ["cadastros.eventos[].participantes[].pessoa"],
    lados: [lado("pessoa", "eventos", "Eventos de que participa", "seletor", "pessoa_vincular_eventos"),
      lado("evento", "participantes", "Pessoas", "seletor", "evento_vincular_pessoas")],
    pares: (retrato) => participantes(retrato).map(({ evento, participante: { pessoa, papeis, retornoDigital } }) =>
      par(pessoa, evento.id, { papeis, retornoDigital })),
  }),
  relacao({
    id: "pessoa-equipamento", dono: "pessoa.equipamentos",
    campos: ["cadastros.pessoas[].equipamentos[]"],
    lados: [lado("pessoa", "equipamentos", "Equipamentos que pode usar", "seletor", "pessoa_vincular_equipamentos"),
      lado("equipamento", "pessoas", "Pessoas que podem usar", "seletor", "equipamento_vincular_pessoas")],
    pares: ({ cadastros }) => cadastros.pessoas.flatMap(({ id, equipamentos }) =>
      equipamentos.map((equipamento) => par(id, equipamento))),
  }),
  relacao({
    id: "pessoa-papel", dono: "pessoa.papeis",
    campos: ["cadastros.pessoas[].papeis[]"],
    lados: [lado("pessoa", "papeis", "Papéis habituais", "seletor", "pessoa_vincular_papeis"),
      lado("papel", "pessoas", "Pessoas com este papel habitual", "seletor", "papel_vincular_pessoas")],
    pares: ({ cadastros }) => cadastros.pessoas.flatMap(({ id, papeis }) => papeis.map((papel) => par(id, papel))),
  }),
  relacao({
    id: "pessoa-equipe", dono: "equipe.integrantes",
    campos: ["cadastros.equipes[].integrantes[].pessoa", "cadastros.equipes[].integrantes[].papeis[]"],
    lados: [lado("pessoa", "equipes", "Equipes", "seletor", "pessoa_vincular_equipes"),
      lado("equipe", "pessoas", "Integrantes", "seletor", "equipe_vincular_pessoas")],
    pares: ({ cadastros }) => cadastros.equipes.flatMap(({ id, integrantes }) =>
      integrantes.map(({ pessoa, papeis }) => par(pessoa, id, { papeis }))),
  }),
  relacao({
    id: "equipamento-evento", dono: "evento.usosEquipamento",
    campos: ["cadastros.eventos[].usosEquipamento[].equipamento", "cadastros.eventos[].usosEquipamento[].participante"],
    lados: [lado("equipamento", "eventos", "Eventos em que é usado", "leitura"),
      lado("evento", "usos", "Equipamentos em uso", "formulario", "evento_adicionar_equipamento")],
    pares: (retrato) => eventos(retrato).flatMap((evento) => evento.usosEquipamento.map((uso) => par(
      uso.equipamento, evento.id, { uso: uso.id, canal: uso.canal,
        pessoa: evento.participantes.find(({ id }) => id === uso.participante)?.pessoa }))),
  }),
  relacao({
    id: "papel-evento", dono: "evento.participantes[].papeis",
    campos: ["cadastros.eventos[].participantes[].papeis[]"],
    lados: [lado("papel", "eventos", "Quem exerce em cada evento", "leitura"),
      lado("evento", "papeis", "Papéis no evento", "formulario", "evento_definir_papeis")],
    pares: (retrato) => participantes(retrato).flatMap(({ evento, participante: { pessoa, papeis } }) =>
      papeis.map((papel) => par(papel, evento.id, { pessoa }))),
  }),
  relacao({
    id: "equipamento-entrada-mesa", dono: "fontesNoMixer",
    campos: ["fontesNoMixer[].equipamento"],
    lados: [lado("equipamento", "entradaMesa", "Entrada na mesa", "formulario", "vinculo_entrada_definir"),
      lado("equipamento", "fontesDaMesa", "Equipamentos ligados à mesa", "leitura")],
    pares: ({ mesa, fontesNoMixer }) => fontesNoMixer.map(({ equipamento, porta, entradaFisica, canaisMesaInformados }) =>
      par(equipamento, mesa, { porta, entrada: entradaFisica, canais: canaisMesaInformados })),
  }),
  relacao({
    id: "pessoa-entrada-computador", dono: "cadastros.vinculosEntradaComputador",
    campos: ["cadastros.vinculosEntradaComputador[].pessoa"],
    lados: [lado("pessoa", "entradaComputador", "Entrada de áudio do computador", "formulario", "entrada_computador_definir"),
      lado("entrada_computador", "pessoas", "Pessoas nesta entrada", "leitura")],
    pares: ({ cadastros }) => (cadastros.vinculosEntradaComputador ?? [])
      .map(({ pessoa, dispositivo, api, via, canalMesa }) => par(pessoa, dispositivo, { api, via, canal: canalMesa })),
  }),
  relacao({
    id: "equipamento-equipamento", dono: "conexoesPortas",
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
  "cadastros.eventos[].etapas[].evento": "repete o evento dono da etapa; etapa-perfil e etapa-configuração entram com a frente das etapas",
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
  "cadastros.acl.regras[].escopo.mesa": "concessão de acesso, gerida na área de acessos",
  "cadastros.conexoesMesa[].mesa": "configuração de rede da própria mesa",
  "cadastros.patchesMesa[].mesa": "patch da própria mesa",
  "escolhasRetorno[].equipamento": "escolha de retorno do levantamento, feita por músico local e não por pessoa",
  "escolhasRetorno[].medusa": "escolha de retorno do levantamento, feita por músico local e não por pessoa",
  "retornosDeOuvido[].medusa": "topologia do retorno no levantamento, sem cadastro do outro lado",
});

/** Cadastro de um lado, pelo ID: nome legível e, quando há, a situação. */
export function registroDoCadastro({ equipamentos, cadastros }, tipo, id) {
  if (tipo === "entrada_computador") return { id, nome: id };
  const listas = { pessoa: cadastros.pessoas, equipamento: equipamentos, evento: cadastros.eventos,
    papel: cadastros.papeis, equipe: cadastros.equipes };
  const item = listas[tipo]?.find((candidato) => candidato.id === id);
  if (!item) return undefined;
  const inativos = { pessoa: cadastros.pessoasInativas, equipamento: cadastros.equipamentosInativos }[tipo];
  return { id, nome: item.nome ?? item.modelo ?? id, ...(item.tipo === undefined ? {} : { tipo: item.tipo }),
    ...(inativos ? { ativo: !inativos.includes(id) } : {}) };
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
      const secao = secoes.get(partida.chave)
        ?? { relacao: definicao.id, lado: partida, outro: definicao.lados[1 - indice].tipo, vinculos: [] };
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
