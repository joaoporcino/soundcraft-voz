import { chaveRotaPatch, destinoPatchValido, indicePatch, LIMITES_PATCH, rotaPatchValida } from "../../../dominio/mesa/patch-mesa.js";

const campos = ["mute", "fader"];
const chaveControle = ({ campo, canal }) => campo + ":" + canal;

export function criarSessaoEstadoMesa({ mesa, publicar }) {
  const controles = new Map();
  const rotas = new Map();
  let ativa = null;
  let revisaoPatch = 0;

  function situar(registro, alvo) {
    if (!registro) return { ...alvo, situacao: "desconhecido" };
    return registro.geracao === ativa ? { ...registro } : { ...registro, situacao: "desatualizado" };
  }

  function receber(evento) {
    if (!evento || typeof evento.geracao !== "string" || !evento.geracao) return;
    const { tipo, geracao } = evento;
    if (tipo === "geracao_aberta" && geracao !== ativa) {
      ativa = geracao;
      revisaoPatch = 0;
      publicar({ estado: "conectada", mesa, geracao });
      return;
    }
    if (geracao !== ativa) return;
    if (tipo === "geracao_encerrada") {
      ativa = null;
      publicar({ estado: "desatualizado", mesa, geracao });
    } else if (tipo === "controle") {
      const { campo, canal, valor, recebidoEm } = evento;
      if (!campos.includes(campo) || !indicePatch(canal, 24) || !Number.isFinite(recebidoEm)
        || (campo === "mute" ? typeof valor !== "boolean" : !(Number.isFinite(valor) && valor >= 0 && valor <= 1))) return;
      const observacao = { campo, canal, valor, recebidoEm, geracao, situacao: "observado" };
      controles.set(chaveControle(observacao), observacao);
      publicar({ estado: "observado", mesa, controle: observacao });
    } else if (tipo === "rota") {
      const { destino, origem, recebidoEm } = evento;
      const classe = evento.classe;
      if (!destinoPatchValido(classe, destino) || !Number.isFinite(recebidoEm)) return;
      const rota = { tipo: classe, destino, origem };
      const chave = chaveRotaPatch(rota);
      const anterior = rotas.get(chave);
      const conhecida = rotaPatchValida(rota);
      const observacao = { tipo: classe, destino, ...(conhecida ? { origem } : {}),
        situacao: conhecida ? "observado" : "desconhecido", geracao, recebidoEm };
      if (anterior?.geracao !== ativa || anterior.origem !== observacao.origem || anterior.situacao !== observacao.situacao) {
        revisaoPatch += 1;
      }
      rotas.set(chave, observacao);
      publicar({ estado: observacao.situacao, mesa, rota: observacao });
    }
  }

  function consultarPatch() {
    const observacoes = Object.entries(LIMITES_PATCH).flatMap(([tipo, { destino: limite }]) =>
      Array.from({ length: limite }, (_, indice) => {
        const alvo = { tipo, destino: indice + 1 };
        return situar(rotas.get(chaveRotaPatch(alvo)), alvo);
      }));
    return { geracao: ativa, revisao: revisaoPatch, observacoes };
  }

  return Object.freeze({
    receber, consultarPatch,
    consultar() {
      return {
        estado: "estado_atual", mesa, geracao: ativa, patch: consultarPatch(),
        controles: Array.from({ length: 24 }, (_, indice) => campos.map((campo) => {
          const alvo = { canal: indice + 1, campo };
          return situar(controles.get(chaveControle(alvo)), alvo);
        })).flat(),
      };
    },
    invalidar() { if (ativa !== null) receber({ tipo: "geracao_encerrada", geracao: ativa }); },
  });
}
