/**
 * Candidatos locais de um pedido de cadastro por voz, por tipo de referência, com o rótulo pelo qual cada um
 * pode ser citado. Contrato: docs/especificacoes/aplicacao/casos/voz/listar-candidatos-cadastro.md.
 */
import { ehEquipamentoMesa } from "../../../dominio/instalacao/conexao-mesa.js";

const CONEXOES = Object.freeze({ sem_fio: "sem fio", com_fio: "com fio" });

/** Nomes de quem tem o equipamento como opção ou o usa no evento atual. */
function quemUsa(equipamento, { pessoas, eventos, eventoAtual }) {
  const evento = eventoAtual();
  const { participantes = [], usosEquipamento = [] } = (evento && eventos.consultarEvento(evento)) || {};
  const noEvento = new Set(usosEquipamento.filter((uso) => uso.equipamento === equipamento)
    .map((uso) => participantes.find(({ id }) => id === uso.participante)?.pessoa));
  return pessoas.listarPessoas()
    .filter(({ id }) => noEvento.has(id) || pessoas.consultarPessoa(id).equipamentos?.includes(equipamento))
    .map(({ nome }) => nome);
}

/** Nome, atributos descritivos e quem usa; a mesa não é candidata. */
function equipamentos(portas) {
  const mesa = portas.mesa();
  return portas.equipamentos.listarEquipamentos().filter(({ id }) => id !== mesa)
    .map(({ id, nome }) => {
      // A listagem é resumida; a cor e a conexão ditas na frase estão no cadastro completo.
      const { cor, conexao, modelo, fabricante } = portas.equipamentos.consultarEquipamento(id);
      return { id, rotulo: [nome, cor, CONEXOES[conexao], modelo, fabricante, ...quemUsa(id, portas)]
        .filter(Boolean).join(" ") };
    });
}

const porNome = (itens) => itens.filter(({ nome }) => nome !== undefined).map(({ id, nome }) => ({ id, rotulo: nome }));

const LISTAS = Object.freeze({
  "modelo.pessoa": ({ pessoas }) => porNome(pessoas.listarPessoas()),
  "modelo.pessoa_inativa": ({ pessoas }) => porNome(pessoas.listarPessoas({ incluirInativas: true }).filter(({ ativa }) => ativa === false)),
  "modelo.equipamento": equipamentos,
  "modelo.equipamento_mesa": ({ equipamentos }) => porNome(equipamentos.listarEquipamentos().filter(ehEquipamentoMesa)),
  "modelo.equipamento_inativo": ({ equipamentos }) =>
    porNome(equipamentos.listarEquipamentos({ incluirInativos: true }).filter(({ ativo }) => ativo === false)),
  "modelo.evento": ({ eventos }) => porNome(eventos.listarEventos()),
  "modelo.equipe": ({ equipes }) => porNome(equipes.listarEquipes()),
  "modelo.papel": ({ pessoas }) => porNome(pessoas.listarPapeis()),
  "modelo.etapa_evento": ({ eventoAtual, etapas }) => {
    const evento = eventoAtual();
    return evento === undefined ? [] : porNome(etapas(evento));
  },
});

/**
 * Devolve `listar(tipo)`, só com cadastros ativos. Portas: `pessoas`, `equipes`, `equipamentos`, `eventos`, `mesa()` com o
 * ID da mesa da instalação, `eventoAtual()` e `etapas(evento)`.
 */
export function listarCandidatosCadastro(portas) {
  return (tipo) => (Object.hasOwn(LISTAS, tipo) ? LISTAS[tipo](portas) : []);
}
