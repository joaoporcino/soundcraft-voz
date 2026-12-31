/** Texto da conferência do patch, comum ao início do terminal e à escuta. Sem React, para a CLI poder usar. */
const MOTIVOS = {
  conexao_nao_cadastrada: "conexão não cadastrada", mesa_indisponivel: "mesa sem conexão",
  conexao_alterada: "a conexão mudou", falha_consulta: "a leitura falhou",
};
const contar = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

export function situacaoConferenciaPatch({ estado, motivo, mudancas, naoReconhecidas, naoRecebidas }) {
  const aviso = (texto) => ({ funcao: "aviso", texto: `AVISO: ${texto}` });
  switch (estado) {
    case "conferindo": return { texto: "conferindo…" };
    case "conferido": return { funcao: "sucesso", texto: "OK: conferido" };
    case "divergente": return aviso(`diferente da mesa (${contar(mudancas.length, "rota", "rotas")})`);
    case "parcial": return aviso(`conferido em parte (${contar(naoReconhecidas.length + naoRecebidas.length, "destino", "destinos")})`);
    case "sem_patch_salvo": return aviso("nenhum patch salvo");
    default: return aviso(`não conferido (${MOTIVOS[motivo] ?? "motivo desconhecido"})`);
  }
}

const rota = ({ tipo, destino }) => `${tipo} ${destino}`;
const origem = (item) => (item ? item.origem ?? "desconectado" : "sem cadastro");

/** Uma linha para a escuta, com as rotas do aviso. */
export function linhaConferenciaPatch(evento) {
  const { mudancas = [], naoReconhecidas = [], naoRecebidas = [] } = evento;
  const rotas = [
    ...mudancas.map(({ anterior, nova }) => `${rota(nova)}: ${origem(anterior)} → ${origem(nova)}`),
    ...naoReconhecidas.map((item) => `${rota(item)}: origem não reconhecida`),
    ...naoRecebidas.map((item) => `${rota(item)}: não informado pela mesa`),
  ];
  const continua = ["conferindo", "conferido"].includes(evento.estado) ? "" : " A escuta continua com o patch salvo.";
  return `Patch da mesa: ${situacaoConferenciaPatch(evento).texto}${rotas.length ? ` · ${rotas.join("; ")}` : ""}.${continua}`;
}
