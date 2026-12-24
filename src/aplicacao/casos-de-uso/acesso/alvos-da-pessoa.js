/**
 * Canais e retornos próprios da pessoa no evento, pelos cadastros. Só lê; falha de leitura lança.
 * Contrato: docs/especificacoes/aplicacao/casos/acesso/alvos-da-pessoa.md.
 */
import { canalMesaValido } from "../../../dominio/instalacao/vinculo-entrada.js";

/** Equipamentos ativos dos usos individuais da pessoa no evento. */
function equipamentosDaPessoa({ pessoas, eventos, equipamentos }, { evento, pessoa }) {
  if (!pessoas.estaAtiva(pessoa)) return new Set();
  const { participantes = [], usosEquipamento = [] } = eventos.consultarEvento(evento) ?? {};
  const proprios = new Set(participantes.filter((item) => item.pessoa === pessoa).map(({ id }) => id));
  return new Set(usosEquipamento.filter(({ participante }) => proprios.has(participante))
    .map(({ equipamento }) => equipamento).filter((equipamento) => equipamentos.estaAtivo(equipamento)));
}

/** O canal do patch confirmado; sem patch, os informados. Divergência entre os dois não resolve o canal. */
export function canaisDoVinculo({ situacao, canaisPatch, canaisMesaInformados = [] }) {
  if (situacao === "divergente") return [];
  return (canaisPatch ?? canaisMesaInformados).filter(canalMesaValido);
}

/** IDs no formato das concessões, sem repetição e em ordem numérica. */
const alvos = (numeros, montar) => [...new Set(numeros)].sort((a, b) => a - b).map(montar);

function resolver(banco, pedido) {
  const usados = equipamentosDaPessoa(banco, pedido);
  if (!usados.size) return { canais: [], saidas: [] };
  const mesa = banco.vinculosEntrada.mesa();
  // Mesa inativa devolve recusa sem vínculos: nada dela é próprio de alguém.
  const dos = (porta) => (porta.consultar(mesa).vinculos ?? []).filter(({ equipamento }) => usados.has(equipamento));
  return {
    canais: alvos(dos(banco.vinculosEntrada).flatMap(canaisDoVinculo),
      (canal) => ({ mesa, canal: `canal-${canal}` })),
    saidas: alvos(dos(banco.vinculosRetorno).flatMap(({ auxiliares }) => auxiliares),
      (aux) => ({ mesa, saida: `aux-${aux}` })),
  };
}

/** `banco` são as portas dos cadastros; todas as leituras saem do mesmo retrato quando ele o oferece. */
export function alvosDaPessoa(banco, { evento, pessoa }) {
  const ler = () => resolver(banco, { evento, pessoa });
  return banco.relacoesCadastro ? banco.relacoesCadastro.ler(ler) : ler();
}
