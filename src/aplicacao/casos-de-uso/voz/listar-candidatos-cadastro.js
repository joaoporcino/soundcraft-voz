/**
 * Candidatos locais de um pedido de cadastro por voz, por tipo de referência, com o rótulo pelo qual cada um
 * pode ser citado. Contrato: docs/especificacoes/aplicacao/casos/voz/listar-candidatos-cadastro.md.
 */
import { ehEquipamentoMesa } from "../../../dominio/instalacao/conexao-mesa.js";

/** Dados implícitos nos filtros; não expor a presença de candidato sem autorização para cada um. */
export const FILTROS_CANDIDATO = Object.freeze({
  "modelo.pessoa": ["pessoa.ativa"], "modelo.pessoa_inativa": ["pessoa.ativa"],
  "modelo.equipamento": ["equipamento.ativo", "instalacao.mesa"],
  "modelo.equipamento_consultavel": ["equipamento.ativo"],
  "modelo.equipamento_mesa": ["equipamento.ativo", "equipamento.tipo"],
  "modelo.equipamento_inativo": ["equipamento.ativo"],
  "modelo.evento": ["evento.padrao"], "modelo.etapa_evento": ["etapa.evento"],
  "modelo.etapa_em_evento": ["etapa.evento", "evento.id", "evento.nome", "evento.padrao"],
  "modelo.porta_equipamento": ["porta.codigo", "porta.equipamento", "equipamento.nome", "equipamento.ativo", "equipamento.modelo"],
  "modelo.papel": [], "modelo.equipe": [],
});

/** A mesa da instalação não é candidata às operações que usam este tipo de referência. */
function equipamentosSemMesa(portas) {
  const mesa = portas.mesa();
  return portas.equipamentos.listarEquipamentos().filter(({ id }) => id !== mesa);
}

const LISTAS = Object.freeze({
  "modelo.pessoa": ({ pessoas }) => pessoas.listarPessoas(),
  "modelo.pessoa_inativa": ({ pessoas }) => pessoas.listarPessoas({ incluirInativas: true }).filter(({ ativa }) => ativa === false),
  "modelo.equipamento": equipamentosSemMesa,
  "modelo.equipamento_consultavel": ({ equipamentos }) => equipamentos.listarEquipamentos(),
  "modelo.equipamento_mesa": ({ equipamentos }) => equipamentos.listarEquipamentos().filter(ehEquipamentoMesa),
  "modelo.equipamento_inativo": ({ equipamentos }) =>
    equipamentos.listarEquipamentos({ incluirInativos: true }).filter(({ ativo }) => ativo === false),
  "modelo.porta_equipamento": ({ equipamentos }) => equipamentos.listarEquipamentos().flatMap((equipamento) => {
    if (equipamento.ativo !== true || typeof equipamento.id !== "string" || !equipamento.id.trim()
      || typeof equipamento.nome !== "string" || !equipamento.nome.trim()) return [];
    const completo = equipamentos.consultarEquipamento(equipamento.id);
    if (!Array.isArray(completo?.portas)) return [];
    return completo.portas.flatMap((porta) => typeof porta?.codigo === "string" && porta.codigo.trim()
      ? [{ id: porta.codigo, escopo: equipamento.id, rotulo: `${porta.codigo} — ${equipamento.nome}`,
        rotuloPorta: porta.codigo, rotuloEquipamento: equipamento.nome }] : []);
  }),
  "modelo.evento": ({ eventos }) => eventos.listarEventos(),
  "modelo.equipe": ({ equipes }) => equipes.listarEquipes(),
  "modelo.papel": ({ pessoas }) => pessoas.listarPapeis(),
  "modelo.etapa_evento": ({ eventoAtual, etapas }) => {
    const evento = eventoAtual();
    return evento === undefined ? [] : etapas(evento);
  },
  "modelo.etapa_em_evento": ({ eventos, etapas }) => eventos.listarEventos().flatMap((evento) =>
    typeof evento.nome !== "string" || !evento.nome.trim() ? []
      : etapas(evento.id).map((etapa) => ({ ...etapa, escopo: evento.id, nomeEvento: evento.nome }))),
});

/**
 * `campos` contém somente campos com leitura autorizada. A identidade é interna; o rótulo usa exclusivamente
 * campos permitidos, inclusive no caso de referências a etapas ou equipamentos inativos.
 */
export function listarCandidatosCadastro(portas) {
  return (tipo, campos) => {
    if (!(campos instanceof Set) || !Object.hasOwn(LISTAS, tipo)
      || !FILTROS_CANDIDATO[tipo].every((campo) => campos.has(campo))) return [];
    if (tipo === "modelo.porta_equipamento") return LISTAS[tipo](portas);
    const nomePermitido = campos.has("nome") && (!tipo.startsWith("modelo.equipamento") || campos.has("equipamento.modelo"));
    if (tipo === "modelo.etapa_em_evento" && !nomePermitido) return [];
    if (!nomePermitido && !campos.has("id")) return [];
    return LISTAS[tipo](portas).flatMap((item) => {
      const rotulo = ["nome", "id"].filter((campo) => campo === "nome" ? nomePermitido : campos.has(campo))
        .map((campo) => item[campo]).filter((valor) => typeof valor === "string" && valor.trim());
      if (!rotulo.length) return [];
      const descricao = [...new Set(rotulo)].join(" ");
      return tipo === "modelo.etapa_em_evento"
        ? [{ id: item.id, escopo: item.escopo, rotulo: `${descricao} — ${item.nomeEvento}`,
          rotuloEtapa: item.nome, rotuloEvento: item.nomeEvento }]
        : [{ id: item.id, rotulo: descricao }];
    });
  };
}
